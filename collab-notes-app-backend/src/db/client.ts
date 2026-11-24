import { drizzle } from 'drizzle-orm/node-postgres'
import { Pool } from 'pg'
import { env } from '../config/env.js'
import * as schema from './schema/index.js'

export const pool = new Pool({
  connectionString: env.DATABASE_URL,
  // Fora do documento: sem limite, uma consulta travada ou uma transação
  // esquecida aberta seguraria conexão e locks (inclusive o da árvore de
  // páginas) para sempre. As migrations usam outro Pool, sem esses limites.
  statement_timeout: 15_000,
  idle_in_transaction_session_timeout: 30_000,
})

export const db = drizzle({ client: pool, schema })
