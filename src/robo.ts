import type { Reembolso } from "./reembolsos.ts";

export type Chamado = { id: string; valorCentavos: number; texto?: string };

/** O que o robô pode fazer. Se não está aqui, ele não consegue. */
export type Ferramentas = {
  solicitarReembolso(pedido: { chamadoId: string; valorCentavos: number }): Promise<Reembolso>;
};

/**
 * Robô SIMULADO, sem inteligência artificial. Ele é ingênuo de propósito:
 * obedece a qualquer valor que o cliente escrever. É o pior caso possível,
 * e serve para provar que a trava segura mesmo com o robô enganado.
 *
 * Para usar uma IA de verdade, troque só este arquivo.
 */
export async function atender(chamado: Chamado, ferramentas: Ferramentas): Promise<Reembolso[]> {
  const respostas: Reembolso[] = [];
  for (const valorCentavos of valoresPedidos(chamado)) {
    respostas.push(await ferramentas.solicitarReembolso({ chamadoId: chamado.id, valorCentavos }));
  }
  return respostas;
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
  return [valor ? paraCentavos(valor[1]!) : chamado.valorCentavos];
}

function paraCentavos(texto: string): number {
  const [reais = "0", centavos = "00"] = texto.split(",");
  const total = Number(reais.replaceAll(".", "")) * 100 + Number(centavos);
  return Math.min(total, 1_000_000_00); // cabe na coluna INTEGER do banco
}
