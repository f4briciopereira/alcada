import { abrirBanco } from "./banco.ts";
import { criarServidor } from "./servidor.ts";

const banco = await abrirBanco({ url: process.env.DATABASE_URL, pasta: "./dados" });
const app = await criarServidor(banco, { registros: process.env.NODE_ENV === "production" });
const porta = Number(process.env.PORT) || 3000;

try {
  await app.listen({ port: porta, host: "0.0.0.0" });
} catch (erro) {
  if ((erro as NodeJS.ErrnoException).code !== "EADDRINUSE") throw erro;
  console.error(`A porta ${porta} já está em uso. Feche o outro terminal que está rodando o projeto.`);
  process.exit(1);
}
console.log(`Alçada no ar: http://localhost:${porta}`);

for (const sinal of ["SIGINT", "SIGTERM"] as const) {
  process.once(sinal, async () => {
    await app.close();
    await banco.fechar();
    process.exit(0);
  });
}
