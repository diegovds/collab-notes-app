import {
  PostgreSqlContainer,
  type StartedPostgreSqlContainer,
} from '@testcontainers/postgresql'
import { drizzle } from 'drizzle-orm/node-postgres'
import { migrate } from 'drizzle-orm/node-postgres/migrator'
import { Pool } from 'pg'
import { runConcurrentMigrations } from '../src/db/migrate-concurrent.js'

let container: StartedPostgreSqlContainer

export async function setup() {
  container = await new PostgreSqlContainer('postgres:18').start()
  process.env.DATABASE_URL = container.getConnectionUri()

  const pool = new Pool({ connectionString: process.env.DATABASE_URL })
  await migrate(drizzle(pool), { migrationsFolder: './migrations' })
  await runConcurrentMigrations(pool) // igual ao migrate.ts
  await pool.end()
}

export async function teardown() {
  await container?.stop()
}
