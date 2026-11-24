import { randomUUID } from 'node:crypto'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'
import { Pool } from 'pg'
import { afterAll, afterEach, beforeEach, describe, expect, it } from 'vitest'
import { runConcurrentMigrations } from './migrate-concurrent.js'

const pool = new Pool({ connectionString: process.env.DATABASE_URL })
let folder: string
let table: string

async function writeMigration(name: string, ...statements: string[]) {
  await writeFile(
    path.join(folder, name),
    statements.join('--> statement-breakpoint\n'),
  )
}

async function indexState(name: string) {
  const { rows } = await pool.query<{ valid: boolean }>(
    `select i.indisvalid as valid from pg_index i
     join pg_class c on c.oid = i.indexrelid where c.relname = $1`,
    [name],
  )
  return rows[0] ? (rows[0].valid ? 'valid' : 'invalid') : 'missing'
}

beforeEach(async () => {
  folder = await mkdtemp(path.join(tmpdir(), 'concurrent-'))
  table = `t_${randomUUID().replaceAll('-', '')}`
  await pool.query(`create table ${table} (v int)`)
})

afterEach(async () => {
  await pool.query(`drop table if exists ${table}`)
  await rm(folder, { recursive: true, force: true })
})

afterAll(async () => {
  await pool.end()
})

describe('runConcurrentMigrations', () => {
  it('creates the indexes and is idempotent', async () => {
    await writeMigration(
      '0001_a.sql',
      `-- comentário\nCREATE INDEX CONCURRENTLY IF NOT EXISTS "${table}_v_idx" ON ${table} (v);`,
    )

    expect(await runConcurrentMigrations(pool, folder)).toBe(1)
    expect(await runConcurrentMigrations(pool, folder)).toBe(1)
    expect(await indexState(`${table}_v_idx`)).toBe('valid')
  })

  it('recreates an index left invalid by a failed concurrent build', async () => {
    const name = `${table}_v_key`
    // Duplicata faz o CREATE UNIQUE INDEX CONCURRENTLY falhar no meio
    await pool.query(`insert into ${table} values (1), (1)`)
    await expect(
      pool.query(`create unique index concurrently "${name}" on ${table} (v)`),
    ).rejects.toThrow()
    expect(await indexState(name)).toBe('invalid')

    // Corrigido o dado, o próximo deploy precisa consertar o índice sozinho
    await pool.query(`delete from ${table} where ctid in (
      select ctid from ${table} limit 1)`)
    await writeMigration(
      '0001_a.sql',
      `CREATE UNIQUE INDEX CONCURRENTLY IF NOT EXISTS "${name}" ON ${table} (v);`,
    )
    await runConcurrentMigrations(pool, folder)

    expect(await indexState(name)).toBe('valid')
  })

  it('validates a NOT VALID constraint, and validating again is a no-op', async () => {
    const name = `${table}_v_positive`
    await pool.query(`insert into ${table} values (-1)`)
    // Como na migration do Drizzle: vale só para linhas novas
    await pool.query(
      `alter table ${table} add constraint "${name}" check (v > 0) not valid`,
    )
    await pool.query(`update ${table} set v = 1`) // corrige as antigas
    await writeMigration(
      '0001_a.sql',
      `ALTER TABLE "${table}" VALIDATE CONSTRAINT "${name}";`,
    )

    await runConcurrentMigrations(pool, folder)
    await runConcurrentMigrations(pool, folder)

    const { rows } = await pool.query(
      'select convalidated from pg_constraint where conname = $1',
      [name],
    )
    expect(rows[0].convalidated).toBe(true)
  })

  it('fails the deploy when old rows break the constraint', async () => {
    const name = `${table}_v_positive`
    await pool.query(`insert into ${table} values (-1)`)
    await pool.query(
      `alter table ${table} add constraint "${name}" check (v > 0) not valid`,
    )
    await writeMigration(
      '0001_a.sql',
      `ALTER TABLE "${table}" VALIDATE CONSTRAINT "${name}";`,
    )

    await expect(runConcurrentMigrations(pool, folder)).rejects.toThrow(
      /violated/,
    )
  })

  it('waits for long transactions instead of failing on lock_timeout', async () => {
    // Pool como o do migrate.ts, com lock_timeout curto
    const migrationPool = new Pool({
      connectionString: process.env.DATABASE_URL,
      lock_timeout: 200,
    })
    const other = await pool.connect()
    try {
      // Transação aberta com snapshot: o CONCURRENTLY precisa esperá-la
      await other.query('begin isolation level repeatable read')
      await other.query('select 1')
      await writeMigration(
        '0001_a.sql',
        `CREATE INDEX CONCURRENTLY IF NOT EXISTS "${table}_v_idx" ON ${table} (v);`,
      )

      const run = runConcurrentMigrations(migrationPool, folder)
      await sleep(600) // bem mais que o lock_timeout
      await other.query('commit')

      await expect(run).resolves.toBe(1)
      expect(await indexState(`${table}_v_idx`)).toBe('valid')
    } finally {
      other.release()
      await migrationPool.end()
    }
  })

  it('rejects any other statement before running anything', async () => {
    await writeMigration(
      '0001_a.sql',
      `CREATE INDEX CONCURRENTLY IF NOT EXISTS "${table}_v_idx" ON ${table} (v);`,
    )
    await writeMigration('0002_b.sql', `CREATE INDEX "x" ON ${table} (v);`)

    await expect(runConcurrentMigrations(pool, folder)).rejects.toThrow(
      /0002_b\.sql/,
    )
    expect(await indexState(`${table}_v_idx`)).toBe('missing')
  })

  it('does nothing when the folder does not exist', async () => {
    const missing = path.join(folder, 'nao-existe')

    expect(await runConcurrentMigrations(pool, missing)).toBe(0)
  })
})
