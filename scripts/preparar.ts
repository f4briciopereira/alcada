// Cria o banco embutido antes de publicar. Criar gasta muita memória (mais de 700 MB),
// e o servidor grátis só tem 512 MB. Depois de criado, ele roda com bem menos.
import { abrirBanco } from "../src/banco.ts";

if (process.env.DATABASE_URL) {
  console.log("Usando o banco de DATABASE_URL. Nada para preparar.");
} else {
  const banco = await abrirBanco({ pasta: "./dados" });
  await banco.fechar();
  console.log("Banco embutido pronto na pasta dados.");
}
