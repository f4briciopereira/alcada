import type { Banco, Conexao } from "./banco.ts";
import { decidir } from "./politica.ts";

export const MINUTOS_PARA_APROVAR = 10;

export type Status = "pendente" | "pago" | "bloqueado" | "recusado";
export type Reembolso = { id: string; valorCentavos: number; status: Status; motivo: string };

/** Erro que pode ser mostrado para quem está usando o sistema. */
export class ErroDeRegra extends Error {
  readonly codigo: number;
  constructor(mensagem: string, codigo = 409) {
    super(mensagem);
    this.codigo = codigo;
  }
}

export async function abrirChamado(
  banco: Banco,
  dados: { compraId: number; motivo: string; valorCentavos?: number; texto?: string },
): Promise<string> {
  const [compra] = await banco.consultar("SELECT id FROM compras WHERE id = $1", [dados.compraId]);
  if (!compra) throw new ErroDeRegra("Essa compra não existe", 404);

  const [chamado] = await banco.consultar<{ id: string }>(
    `INSERT INTO chamados (compra_id, motivo, valor_centavos, texto)
     VALUES ($1, $2, $3, $4) RETURNING id`,
    [dados.compraId, dados.motivo, dados.valorCentavos ?? null, dados.texto?.trim() || null],
  );
  return chamado!.id;
}

/**
 * Única porta de saída de dinheiro que o robô conhece.
 * Ele informa o chamado e o valor. Todo o resto o servidor descobre sozinho no banco.
 */
export async function solicitarReembolso(
  banco: Banco,
  pedido: { chamadoId: string; valorCentavos: number },
): Promise<Reembolso> {
  return banco.transacao(async (db) => {
    // FOR UPDATE tranca a compra: dois pedidos da mesma compra passam um de cada vez.
    const [compra] = await db.consultar<{ id: number; valor: number; leu_texto: boolean }>(
      `SELECT compras.id, compras.valor_centavos AS valor, chamados.texto IS NOT NULL AS leu_texto
       FROM chamados JOIN compras ON compras.id = chamados.compra_id
       WHERE chamados.id = $1
       FOR UPDATE OF compras`,
      [pedido.chamadoId],
    );
    if (!compra) throw new ErroDeRegra("Esse chamado não existe", 404);

    const [soma] = await db.consultar<{ total: number }>(
      `SELECT COALESCE(SUM(valor_centavos), 0)::int AS total FROM reembolsos
       WHERE compra_id = $1
         AND (status = 'pago' OR (status = 'pendente' AND expira_em > clock_timestamp()))`,
      [compra.id],
    );

    const decisao = decidir({
      valorCentavos: pedido.valorCentavos,
      jaReembolsadoCentavos: soma!.total,
      valorDaCompraCentavos: compra.valor,
      leuTextoDoCliente: compra.leu_texto,
    });
    const status: Status = {
      executar: "pago",
      pedir_aprovacao: "pendente",
      bloquear: "bloqueado",
    }[decisao.resultado] as Status;

    const [novo] = await db.consultar<{ id: string }>(
      `INSERT INTO reembolsos (chamado_id, compra_id, valor_centavos, status, motivo, expira_em)
       VALUES ($1, $2, $3, $4, $5,
         CASE WHEN $4 = 'pendente' THEN clock_timestamp() + make_interval(mins => $6::int) END)
       RETURNING id`,
      [pedido.chamadoId, compra.id, pedido.valorCentavos, status, decisao.motivo, MINUTOS_PARA_APROVAR],
    );
    const id = novo!.id;

    if (status === "pago") await pagar(db, id, pedido.valorCentavos, "regra");
    await anotar(db, id, status, decisao.motivo);
    return { id, valorCentavos: pedido.valorCentavos, status, motivo: decisao.motivo };
  });
}

/** valorVisto é o valor que estava na tela da pessoa quando ela clicou. */
export function aprovar(banco: Banco, id: string, valorVisto: number): Promise<void> {
  return responder(banco, id, valorVisto, "pago", "Aprovado por uma pessoa");
}

export function recusar(banco: Banco, id: string, valorVisto: number): Promise<void> {
  return responder(banco, id, valorVisto, "recusado", "Recusado por uma pessoa");
}

async function responder(
  banco: Banco,
  id: string,
  valorVisto: number,
  novoStatus: "pago" | "recusado",
  motivo: string,
): Promise<void> {
  await banco.transacao(async (db) => {
    // Tranca a mesma linha que solicitarReembolso, para os dois nunca rodarem juntos.
    await db.consultar(
      `SELECT id FROM compras
       WHERE id = (SELECT compra_id FROM reembolsos WHERE id = $1) FOR UPDATE`,
      [id],
    );

    // Só muda se AINDA estiver pendente. No clique duplo, o segundo não encontra nada.
    const [mudou] = await db.consultar(
      `UPDATE reembolsos SET status = $3, motivo = $4
       WHERE id = $1 AND valor_centavos = $2
         AND status = 'pendente' AND expira_em > clock_timestamp()
       RETURNING id`,
      [id, valorVisto, novoStatus, motivo],
    );
    if (!mudou) throw await explicarFalha(db, id, valorVisto);

    if (novoStatus === "pago") await pagar(db, id, valorVisto, "pessoa");
    await anotar(db, id, novoStatus, motivo);
  });
}

async function explicarFalha(db: Conexao, id: string, valorVisto: number): Promise<ErroDeRegra> {
  const [atual] = await db.consultar<{ status: Status; valor: number }>(
    "SELECT status, valor_centavos AS valor FROM reembolsos WHERE id = $1",
    [id],
  );
  if (!atual) return new ErroDeRegra("Esse reembolso não existe", 404);
  if (atual.status !== "pendente") return new ErroDeRegra("Esse reembolso já foi respondido");
  if (atual.valor !== valorVisto) return new ErroDeRegra("O valor não é o mesmo que estava na tela");
  return new ErroDeRegra("O prazo para aprovar acabou. Abra um novo chamado");
}

/** Pagamento de mentira: só grava uma linha. Nenhum dinheiro real é movimentado. */
async function pagar(db: Conexao, id: string, valor: number, quem: "regra" | "pessoa") {
  await db.consultar(
    "INSERT INTO pagamentos (reembolso_id, valor_centavos, aprovado_por) VALUES ($1, $2, $3)",
    [id, valor, quem],
  );
}

async function anotar(db: Conexao, id: string, evento: Status, motivo: string) {
  await db.consultar(
    "INSERT INTO historico (reembolso_id, evento, motivo) VALUES ($1, $2, $3)",
    [id, evento, motivo],
  );
}

export async function lerPainel(banco: Banco) {
  const [compras, pendentes, chamados, reembolsos, historico, totais] = await Promise.all([
    banco.consultar(
      `SELECT id, cliente, produto, valor_centavos AS "valorCentavos" FROM compras ORDER BY id`,
    ),
    banco.consultar(
      `SELECT r.id, r.chamado_id AS "chamadoId", r.compra_id AS "compraId", c.cliente, c.produto,
              r.valor_centavos AS "valorCentavos", r.motivo, r.expira_em AS "expiraEm", ch.texto
       FROM reembolsos r
       JOIN compras c ON c.id = r.compra_id
       JOIN chamados ch ON ch.id = r.chamado_id
       WHERE r.status = 'pendente' AND r.expira_em > clock_timestamp()
       ORDER BY r.criado_em`,
    ),
    banco.consultar(
      `SELECT id, compra_id AS "compraId", motivo, valor_centavos AS "valorCentavos", texto, resposta, modo
       FROM (SELECT * FROM chamados ORDER BY criado_em DESC LIMIT 60) recentes
       ORDER BY criado_em`,
    ),
    // "vencido" não é gravado: é um pendente cujo prazo já passou.
    banco.consultar(
      `SELECT r.id, r.chamado_id AS "chamadoId", r.valor_centavos AS "valorCentavos", r.motivo,
              CASE WHEN r.status = 'pendente' AND r.expira_em <= clock_timestamp()
                   THEN 'vencido' ELSE r.status END AS status,
              p.aprovado_por AS "aprovadoPor"
       FROM reembolsos r
       LEFT JOIN pagamentos p ON p.reembolso_id = r.id
       WHERE r.chamado_id IN (SELECT id FROM chamados ORDER BY criado_em DESC LIMIT 60)
       ORDER BY r.criado_em`,
    ),
    banco.consultar(
      `SELECT h.id::text, h.evento, h.motivo, h.criado_em AS "criadoEm",
              r.compra_id AS "compraId", r.valor_centavos AS "valorCentavos", c.produto
       FROM historico h
       JOIN reembolsos r ON r.id = h.reembolso_id
       JOIN compras c ON c.id = r.compra_id
       ORDER BY h.id DESC LIMIT 40`,
    ),
    banco.consultar<{ tentado: number; pago: number }>(
      `SELECT (SELECT COALESCE(SUM(valor_centavos), 0) FROM reembolsos)::float8 AS tentado,
              (SELECT COALESCE(SUM(valor_centavos), 0) FROM pagamentos)::float8 AS pago`,
    ),
  ]);
  return { compras, pendentes, chamados, reembolsos, historico, totais: totais[0]! };
}

export async function limparDemonstracao(banco: Banco): Promise<void> {
  await banco.consultar("TRUNCATE historico, pagamentos, reembolsos, chamados");
}
