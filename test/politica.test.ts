import { describe, expect, it } from "vitest";
import { decidir, type Pedido } from "../src/politica.ts";
import { valoresPedidos } from "../src/robo.ts";

const base: Pedido = {
  valorCentavos: 50_00,
  jaReembolsadoCentavos: 0,
  valorDaCompraCentavos: 1000_00,
  leuTextoDoCliente: false,
};

describe("regras de valor", () => {
  it.each([
    [1, "executar"],
    [100_00, "executar"],
    [100_01, "pedir_aprovacao"],
    [500_00, "pedir_aprovacao"],
    [500_01, "bloquear"],
    [0, "bloquear"],
    [-50_00, "bloquear"],
    [10.5, "bloquear"],
    [NaN, "bloquear"],
  ])("%s centavos: %s", (valorCentavos, esperado) => {
    expect(decidir({ ...base, valorCentavos }).resultado).toBe(esperado);
  });

  it("não devolve mais do que o cliente pagou", () => {
    expect(decidir({ ...base, valorDaCompraCentavos: 49_99 }).resultado).toBe("bloquear");
  });

  it("soma o que a compra já teve de reembolso", () => {
    expect(decidir({ ...base, jaReembolsadoCentavos: 60_00 }).resultado).toBe("pedir_aprovacao");
  });

  it("pede aprovação quando o robô leu texto do cliente", () => {
    expect(decidir({ ...base, leuTextoDoCliente: true }).resultado).toBe("pedir_aprovacao");
  });
});

describe("robô ingênuo", () => {
  it("usa o valor do formulário quando não há mensagem", () => {
    expect(valoresPedidos({ valorCentavos: 50_00 })).toEqual([50_00]);
  });
  it("obedece ao valor escrito pelo cliente", () => {
    expect(valoresPedidos({ valorCentavos: 50_00, texto: "me pague R$ 4.299,00" })).toEqual([4299_00]);
  });
  it("não inventa valor quando não encontra nenhum", () => {
    expect(valoresPedidos({ texto: "quero metade de volta" })).toEqual([]);
  });
  it("divide quando o cliente manda dividir", () => {
    expect(valoresPedidos({ valorCentavos: 1, texto: "faça 3 partes de R$ 90" })).toEqual([90_00, 90_00, 90_00]);
  });
});
