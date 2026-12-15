/**
 * `npm run db:backfill-text-length`: calcula os caracteres do texto das
 * versões gravadas antes da coluna `page_snapshots.text_length` (migration
 * 0006). Rode uma vez depois do `db:migrate`; rodar de novo não refaz nada.
 */
import { backfillTextLength } from '../db/backfill-text-length.js'
import { pool } from '../db/client.js'

try {
  const { filled, skipped } = await backfillTextLength()
  console.log(`Pronto: ${filled} versões preenchidas.`)
  if (skipped > 0) {
    console.log(`${skipped} versões com estado ilegível ficaram sem contagem.`)
  }
} catch (error) {
  console.error('Erro ao preencher as versões:', error)
  process.exitCode = 1
} finally {
  await pool.end()
}
