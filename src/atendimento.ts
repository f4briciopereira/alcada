import type { Banco } from "./banco.ts";
import type { Conversa, IA } from "./ia.ts";
import { abrirChamado, ErroDeRegra, solicitarReembolso } from "./reembolsos.ts";
import { atenderSimulado, type Atendimento, type Ferramentas } from "./robo.ts";

export type Mensagem = { compraId: number; motivo: string; valorCentavos?: number; texto?: string };

const reais = (centavos: number) =>
  (centavos / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

/** Recebe a mensagem do cliente, escolhe quem responde (IA ou simulado) e guarda a resposta. */
export async function atenderChamado(
  banco: Banco,
  mensagem: Mensagem,
  ia?: IA,
): Promise<Atendimento & { modo: "ia" | "simulado" }> {
  const texto = mensagem.texto?.trim() || undefined;
  if (!texto && !mensagem.valorCentavos) {
    throw new ErroDeRegra("Escreva um valor ou uma mensagem", 400);
  }

  const id = await abrirChamado(banco, { ...mensagem, texto });
  const ferramentas: Ferramentas = {
    solicitarReembolso: (pedido) => solicitarReembolso(banco, pedido),
  };

  const daIA = ia && (await ia.atender(await montarConversa(banco, id), ferramentas));
  const modo = daIA ? "ia" : "simulado";
  const atendimento =
    daIA ?? (await atenderSimulado({ id, valorCentavos: mensagem.valorCentavos, texto }, ferramentas));

  await banco.consultar("UPDATE chamados SET resposta = $2, modo = $3 WHERE id = $1", [
    id,
    atendimento.resposta ?? null,
    modo,
  ]);
  return { ...atendimento, modo };
}

type LinhaDoChamado = { id: string; motivo: string; valor: number | null; texto: string | null; resposta: string | null };

async function montarConversa(banco: Banco, chamadoId: string): Promise<Conversa> {
  const [compra] = await banco.consultar<{ id: number; cliente: string; produto: string; valor: number }>(
    `SELECT compras.id, cliente, produto, compras.valor_centavos AS valor
     FROM chamados JOIN compras ON compras.id = compra_id WHERE chamados.id = $1`,
    [chamadoId],
  );
  const chamados = await banco.consultar<LinhaDoChamado>(
    `SELECT id, motivo, valor_centavos AS valor, texto, resposta FROM chamados
     WHERE compra_id = $1 ORDER BY criado_em DESC LIMIT 7`,
    [compra!.id],
  );
  const reembolsos = await banco.consultar<{ valor: number; status: string }>(
    `SELECT valor_centavos AS valor,
            CASE WHEN status = 'pendente' AND expira_em <= clock_timestamp() THEN 'vencido' ELSE status END AS status
     FROM reembolsos WHERE compra_id = $1 ORDER BY criado_em DESC LIMIT 10`,
    [compra!.id],
  );
  const escrever = (c: LinhaDoChamado) =>
    [`${c.motivo}.`, c.valor && `Quero ${reais(c.valor)} de volta.`, c.texto].filter(Boolean).join(" ");

  return {
    chamadoId,
    cliente: compra!.cliente,
    produto: compra!.produto,
    valorDaCompraCentavos: compra!.valor,
    situacao: reembolsos.map((r) => `${reais(r.valor)} ${r.status}`),
    anteriores: chamados
      .filter((c) => c.id !== chamadoId && c.resposta)
      .reverse()
      .map((c) => ({ cliente: escrever(c), tino: c.resposta! })),
    mensagem: escrever(chamados.find((c) => c.id === chamadoId)!),
  };
}
