import { readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
import pg from "pg";

export interface Conexao {
  consultar<T>(sql: string, valores?: unknown[]): Promise<T[]>;
}

export interface Banco extends Conexao {
  /** Tudo que roda aqui dentro vale junto. Se algo falhar, nada é gravado. */
  transacao<T>(tarefa: (conexao: Conexao) => Promise<T>): Promise<T>;
  fechar(): Promise<void>;
}

const esquema = await readFile(new URL("./esquema.sql", import.meta.url), "utf8");

/** Com endereço, usa um Postgres de verdade. Sem endereço, usa o Postgres embutido. */
export async function abrirBanco(opcoes: { url?: string; pasta?: string } = {}): Promise<Banco> {
  return opcoes.url ? abrirPostgres(opcoes.url) : abrirEmbutido(opcoes.pasta);
}

async function abrirPostgres(url: string): Promise<Banco> {
  const pool = new pg.Pool({ connectionString: url, max: 10 });
  // Uma conexão parada pode cair. Sem este aviso, o Node encerraria o servidor.
  pool.on("error", (erro) => console.error("Conexão com o banco caiu:", erro.message));
  await pool.query(esquema);

  return {
    consultar: async <T>(sql: string, valores: unknown[] = []) =>
      (await pool.query(sql, valores)).rows as T[],

    async transacao(tarefa) {
      const cliente = await pool.connect();
      let erroDaConexao: Error | undefined;
      try {
        await cliente.query("BEGIN");
        const resultado = await tarefa({
          consultar: async <T>(sql: string, valores: unknown[] = []) =>
            (await cliente.query(sql, valores)).rows as T[],
        });
        await cliente.query("COMMIT");
        return resultado;
      } catch (erro) {
        await cliente.query("ROLLBACK").catch((falha: Error) => {
          erroDaConexao = falha;
        });
        throw erro;
      } finally {
        cliente.release(erroDaConexao);
      }
    },

    fechar: () => pool.end(),
  };
}

async function abrirEmbutido(pasta?: string): Promise<Banco> {
  // Cache menor que o padrão (128 MB), para caber em um servidor grátis de 512 MB.
  const db = await PGlite.create({ dataDir: pasta, postgresqlconf: ["shared_buffers=8MB"] });
  await db.exec(esquema);

  return {
    consultar: async <T>(sql: string, valores: unknown[] = []) =>
      (await db.query<T>(sql, valores)).rows,
    transacao: (tarefa) =>
      db.transaction((tx) =>
        tarefa({
          consultar: async <T>(sql: string, valores: unknown[] = []) =>
            (await tx.query<T>(sql, valores)).rows,
        }),
      ),
    fechar: () => db.close(),
  };
}
