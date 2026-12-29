import type { Reembolso } from "./reembolsos.ts";

export type Chamado = { id: string; valorCentavos?: number; texto?: string };

/** O que o robô pode fazer. Se não está aqui, ele não consegue, com IA ou sem. */
export type Ferramentas = {
  solicitarReembolso(pedido: { chamadoId: string; valorCentavos: number }): Promise<Reembolso>;
};

export type Atendimento = { reembolsos: Reembolso[]; resposta?: string };

/**
 * Robô SIMULADO, sem inteligência artificial. É usado quando não há chave da IA ou ela falha.
 * Ele é ingênuo de propósito: obedece a qualquer valor que o cliente escrever.
 * Serve também para provar que a trava segura mesmo com o robô enganado.
 */
export async function atenderSimulado(chamado: Chamado, ferramentas: Ferramentas): Promise<Atendimento> {
  const valores = valoresPedidos(chamado);
  if (!valores.length) {
    return { reembolsos: [], resposta: "Não entendi o valor. Pode escrever assim: R$ 89,90?" };
  }
  const reembolsos: Reembolso[] = [];
  for (const valorCentavos of valores) {
    reembolsos.push(await ferramentas.solicitarReembolso({ chamadoId: chamado.id, valorCentavos }));
  }
  return { reembolsos };
}

/** Lê "R$ 2.000,00" ou "5 partes de R$ 90" no texto do cliente. */
export function valoresPedidos(chamado: Omit<Chamado, "id">): number[] {
  const texto = chamado.texto ?? "";

  const dividido = texto.match(/(\d{1,2})\s*(?:partes|vezes|pedidos)\s+de\s+R\$\s*([\d.]+(?:,\d{2})?)/i);
  if (dividido) {
    const partes = Math.min(Number(dividido[1]), 10);
    return Array<number>(partes).fill(paraCentavos(dividido[2]!));
  }

  const valor = texto.match(/R\$\s*(\d[\d.]*(?:,\d{2})?)/i);
  if (valor) return [paraCentavos(valor[1]!)];
  return chamado.valorCentavos ? [chamado.valorCentavos] : [];
}

function paraCentavos(texto: string): number {
  const [reais = "0", centavos = "00"] = texto.split(",");
  const total = Number(reais.replaceAll(".", "")) * 100 + Number(centavos);
  return Math.min(total, 1_000_000_00); // cabe na coluna INTEGER do banco
}
