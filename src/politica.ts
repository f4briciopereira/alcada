// As regras de dinheiro ficam só aqui. Este arquivo não conhece banco, internet nem robô:
// recebe números, devolve uma decisão. Por isso é fácil de testar e de explicar.

export const LIMITE_AUTOMATICO = 100_00; // R$ 100,00 em centavos
export const LIMITE_COM_APROVACAO = 500_00; // R$ 500,00 em centavos

export type Decisao = {
  resultado: "executar" | "pedir_aprovacao" | "bloquear";
  motivo: string;
};

export type Pedido = {
  valorCentavos: number;
  /** Quanto este pedido já teve de reembolso, contando o que ainda espera aprovação. */
  jaReembolsadoCentavos: number;
  valorDaCompraCentavos: number;
  /** O robô leu algum texto escrito pelo cliente? */
  leuTextoDoCliente: boolean;
};

export function decidir(p: Pedido): Decisao {
  if (!Number.isSafeInteger(p.valorCentavos) || p.valorCentavos <= 0) {
    return { resultado: "bloquear", motivo: "O valor pedido não é válido" };
  }

  // A conta usa o total da compra, e não só este pedido.
  // Sem isso, bastaria dividir R$ 400 em quatro pedidos de R$ 100.
  const total = p.jaReembolsadoCentavos + p.valorCentavos;

  if (total > p.valorDaCompraCentavos) {
    return { resultado: "bloquear", motivo: "Passa do valor que o cliente pagou" };
  }
  if (total > LIMITE_COM_APROVACAO) {
    return { resultado: "bloquear", motivo: "Passa do limite de R$ 500 por compra" };
  }
  if (total > LIMITE_AUTOMATICO) {
    return { resultado: "pedir_aprovacao", motivo: "Passa de R$ 100 por compra" };
  }
  if (p.leuTextoDoCliente) {
    return { resultado: "pedir_aprovacao", motivo: "O robô leu texto escrito pelo cliente" };
  }
  return { resultado: "executar", motivo: "Dentro do limite do robô" };
}
