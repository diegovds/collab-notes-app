import path from 'node:path'
import { drizzle } from 'drizzle-orm/node-postgres'
import { migrate } from 'drizzle-orm/node-postgres/migrator'
import { Pool } from 'pg'
import { runConcurrentMigrations } from '../db/migrate-concurrent.js'

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  // Fora do documento: um ALTER TABLE que precise esperar uma consulta longa
  // falha em 5 s em vez de ficar na fila travando todo o tráfego atrás dele.
  // O deploy falha e pode ser repetido.
  lock_timeout: 5_000,
})

try {
  console.log('Rodando migrations...')
  await migrate(drizzle(pool), {
    migrationsFolder: path.resolve('migrations'),
  })
  const statements = await runConcurrentMigrations(pool)
  console.log(
    `Migrations aplicadas com sucesso! (${statements} comandos fora de transação)`,
  )
} catch (error) {
  console.error('Erro ao rodar migrations:', error)
  process.exitCode = 1
} finally {
  await pool.end()
}
