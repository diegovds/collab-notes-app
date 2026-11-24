import { readdir, readFile } from 'node:fs/promises'
import path from 'node:path'
import type { Pool, PoolClient } from 'pg'

/**
 * Fora do documento: comandos que não podem (ou não devem) rodar dentro da
 * transação única em que o migrator do Drizzle aplica TODAS as migrations
 * pendentes. Rodam depois dele, um por vez e fora de transação, em todo
 * deploy (são idempotentes, sem tabela de controle).
 *
 * Arquivos em migrations/concurrent/ (ordem pelo nome), comandos separados
 * por `--> statement-breakpoint`. Só dois tipos são aceitos:
 *
 * 1. `CREATE [UNIQUE] INDEX CONCURRENTLY IF NOT EXISTS "nome" ...`
 *    Cria o índice sem bloquear escritas. Se um CONCURRENTLY falhar no meio,
 *    o Postgres deixa o índice INVÁLIDO (não é usado, mas o IF NOT EXISTS o
 *    veria como existente); por isso um índice inválido com o mesmo nome é
 *    apagado e recriado antes.
 *
 * 2. `ALTER TABLE "tabela" VALIDATE CONSTRAINT "nome"`
 *    Par do `ADD CONSTRAINT ... NOT VALID` feito numa migration do Drizzle:
 *    o ADD é instantâneo e só vale para linhas novas; o VALIDATE confere as
 *    antigas sem bloquear leituras nem escritas. Validar de novo não faz nada.
 */
const CREATE_INDEX =
  /^CREATE\s+(?:UNIQUE\s+)?INDEX\s+CONCURRENTLY\s+IF\s+NOT\s+EXISTS\s+"([^"]+)"/i
const VALIDATE_CONSTRAINT =
  /^ALTER\s+TABLE\s+"[^"]+"\s+VALIDATE\s+CONSTRAINT\s+"[^"]+"\s*;?$/i

type Statement = { sql: string; index: string | null }

export async function runConcurrentMigrations(
  pool: Pool,
  folder = path.resolve('migrations/concurrent'),
) {
  const statements = await readStatements(folder)

  const client = await pool.connect()
  try {
    // Estes comandos não bloqueiam o tráfego, então podem esperar o quanto
    // precisarem. O CONCURRENTLY espera as transações em andamento terminarem
    // e essa espera obedece ao lock_timeout: com limite, uma transação longa
    // faria o índice falhar e ficar inválido.
    await client.query('set statement_timeout = 0')
    await client.query('set lock_timeout = 0')
    for (const { sql, index } of statements) {
      if (index && (await isInvalidIndex(client, index))) {
        await client.query(`drop index concurrently if exists "${index}"`)
      }
      await client.query(sql)
    }
  } finally {
    client.release()
  }
  return statements.length
}

// Lê e valida tudo antes de rodar qualquer coisa
async function readStatements(folder: string) {
  const files = (await readdir(folder).catch(() => []))
    .filter((file) => file.endsWith('.sql'))
    .sort()

  const statements: Statement[] = []
  for (const file of files) {
    const content = await readFile(path.join(folder, file), 'utf8')
    for (const raw of content.split('--> statement-breakpoint')) {
      const sql = stripComments(raw)
      if (!sql) continue
      const index = CREATE_INDEX.exec(sql)?.[1] ?? null
      if (!index && !VALIDATE_CONSTRAINT.test(sql)) {
        throw new Error(
          `${file}: só são aceitos CREATE INDEX CONCURRENTLY IF NOT EXISTS "nome" ... e ALTER TABLE "tabela" VALIDATE CONSTRAINT "nome"`,
        )
      }
      statements.push({ sql, index })
    }
  }
  return statements
}

async function isInvalidIndex(client: PoolClient, name: string) {
  const { rows } = await client.query<{ valid: boolean }>(
    `select i.indisvalid as valid
     from pg_index i join pg_class c on c.oid = i.indexrelid
     where c.relname = $1`,
    [name],
  )
  return rows[0] ? !rows[0].valid : false
}

function stripComments(sql: string) {
  return sql
    .split('\n')
    .filter((line) => !line.trim().startsWith('--'))
    .join('\n')
    .trim()
}
