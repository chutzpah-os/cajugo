import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

let instance: ReturnType<typeof connect> | undefined;
let cacheInstance: ReturnType<typeof connect> | undefined;

function connect(max?: number) {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL não definida (veja .env.example).");
  // Pooler do Supabase em modo transação não suporta prepared statements.
  // `max` só quando definido: o postgres.js lê `max: undefined` como pool de 1.
  const options = max ? { prepare: false, max } : { prepare: false };
  return drizzle(postgres(url, options), { schema });
}

/**
 * Banco da aplicação. Conecta no primeiro uso, não ao importar: o build
 * (que só carrega as páginas) não depende das variáveis do banco.
 */
export function getDb() {
  instance ??= connect();
  return instance;
}

/**
 * Banco só para funções `"use cache"` (os `current.ts`). O Next não deixa o cache
 * esperar I/O compartilhado com o código fora dele (docs de `use cache`, "Build
 * Hangs"): com o mesmo pool, a consulta do cache ficava na fila de uma conexão
 * ocupada pela requisição e as duas travavam até o `statement_timeout`.
 */
export function getCacheDb() {
  cacheInstance ??= connect(3);
  return cacheInstance;
}
