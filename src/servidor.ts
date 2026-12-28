import { EventEmitter } from "node:events";
import { fileURLToPath } from "node:url";
import limiteDeUso from "@fastify/rate-limit";
import arquivos from "@fastify/static";
import Fastify from "fastify";
import type { Banco } from "./banco.ts";
import {
  abrirChamado,
  aprovar,
  ErroDeRegra,
  lerPainel,
  limparDemonstracao,
  recusar,
  solicitarReembolso,
} from "./reembolsos.ts";
import { atender } from "./robo.ts";

const formatoChamado = {
  body: {
    type: "object",
    required: ["compraId", "motivo", "valorCentavos"],
    properties: {
      compraId: { type: "integer", minimum: 1, maximum: 2_147_483_647 },
      motivo: { type: "string", enum: ["Não chegou", "Veio com defeito", "Me arrependi"] },
      valorCentavos: { type: "integer", minimum: 1, maximum: 100_000_000 },
      texto: { type: "string", maxLength: 500 },
    },
  },
} as const;

const formatoResposta = {
  params: { type: "object", properties: { id: { type: "string", format: "uuid" } } },
  body: {
    type: "object",
    required: ["valorCentavos"],
    properties: { valorCentavos: { type: "integer", minimum: 1, maximum: 100_000_000 } },
  },
} as const;

export async function criarServidor(banco: Banco, opcoes: { registros?: boolean } = {}) {
  const app = Fastify({ logger: opcoes.registros ?? false, bodyLimit: 10_000 });
  const avisos = new EventEmitter().setMaxListeners(0);
  const avisar = () => avisos.emit("mudou");

  await app.register(limiteDeUso, { max: 300, timeWindow: "1 minute" });
  await app.register(arquivos, { root: fileURLToPath(new URL("../public", import.meta.url)) });

  app.setErrorHandler((erro: Error & { statusCode?: number }, pedido, resposta) => {
    if (erro instanceof ErroDeRegra) {
      return resposta.code(erro.codigo).send({ erro: erro.message });
    }
    const codigo = erro.statusCode ?? 500;
    if (codigo === 429) {
      return resposta.code(429).send({ erro: "Muitos pedidos seguidos. Espere um minuto" });
    }
    if (codigo < 500) {
      return resposta.code(codigo).send({ erro: "Confira os dados enviados" });
    }
    pedido.log.error(erro);
    return resposta.code(500).send({ erro: "O servidor falhou. Tente de novo" });
  });

  app.get("/api/painel", () => lerPainel(banco));

  app.post<{ Body: { compraId: number; motivo: string; valorCentavos: number; texto?: string } }>(
    "/api/chamados",
    { schema: formatoChamado },
    async (pedido, resposta) => {
      const { valorCentavos, texto } = pedido.body;
      const id = await abrirChamado(banco, pedido.body);
      const reembolsos = await atender(
        { id, valorCentavos, texto },
        { solicitarReembolso: (dados) => solicitarReembolso(banco, dados) },
      );
      avisar();
      return resposta.code(201).send({ reembolsos });
    },
  );

  for (const [acao, executar] of [["aprovar", aprovar], ["recusar", recusar]] as const) {
    app.post<{ Params: { id: string }; Body: { valorCentavos: number } }>(
      `/api/reembolsos/:id/${acao}`,
      { schema: formatoResposta },
      async (pedido) => {
        await executar(banco, pedido.params.id, pedido.body.valorCentavos);
        avisar();
        return { ok: true };
      },
    );
  }

  app.post("/api/limpar", async () => {
    await limparDemonstracao(banco);
    avisar();
    return { ok: true };
  });

  // Conexão que fica aberta para avisar o navegador quando algo muda (SSE).
  const abertas = new Set<() => void>();
  app.get("/api/avisos", (pedido, resposta) => {
    resposta.hijack();
    const saida = resposta.raw;
    saida.writeHead(200, { "content-type": "text/event-stream", "cache-control": "no-cache" });
    const enviar = () => saida.write("data: mudou\n\n");
    const manterViva = setInterval(() => saida.write(": oi\n\n"), 25_000);
    const encerrar = () => {
      clearInterval(manterViva);
      avisos.off("mudou", enviar);
      abertas.delete(encerrar);
      saida.end();
    };
    avisos.on("mudou", enviar);
    abertas.add(encerrar);
    pedido.raw.on("close", encerrar);
    enviar();
  });
  app.addHook("preClose", async () => {
    for (const encerrar of [...abertas]) encerrar();
  });

  return app;
}
