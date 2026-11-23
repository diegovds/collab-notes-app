import path from 'node:path'
import { drizzle } from 'drizzle-orm/node-postgres'
import { migrate } from 'drizzle-orm/node-postgres/migrator'
import { Pool } from 'pg'

const pool = new Pool({ connectionString: process.env.DATABASE_URL })

try {
  console.log('Rodando migrations...')
  await migrate(drizzle(pool), {
    migrationsFolder: path.resolve('migrations'),
  })
  console.log('Migrations aplicadas com sucesso!')
} catch (error) {
  console.error('Erro ao rodar migrations:', error)
  process.exitCode = 1
} finally {
  await pool.end()
}
