import { and, asc, eq, gt, isNull } from 'drizzle-orm'
import * as Y from 'yjs'
import { countCharacters } from '../lib/count-characters.js'
import { extractPlainText } from '../modules/collab/shared-doc.js'
import { db } from './client.js'
import { pageSnapshots } from './schema/index.js'

/**
 * Preenche `text_length` das versões gravadas antes de a coluna existir.
 * Fora da migration: decodificar o Yjs é lento, então vai em lotes pequenos
 * com avanço pela chave (`id > último`, nunca OFFSET) e um UPDATE curto por
 * linha, sem transação longa segurando locks. Só mexe em linhas ainda nulas,
 * então pode ser interrompido e rodado de novo. Um estado que o Yjs não lê
 * fica nulo (o Histórico só não mostra a diferença) e não para o resto.
 */
export async function backfillTextLength(batchSize = 100) {
  let lastId: string | null = null
  let filled = 0
  let skipped = 0

  for (;;) {
    const rows: { id: string; state: Uint8Array }[] = await db
      .select({ id: pageSnapshots.id, state: pageSnapshots.state })
      .from(pageSnapshots)
      .where(
        and(
          isNull(pageSnapshots.textLength),
          lastId ? gt(pageSnapshots.id, lastId) : undefined,
        ),
      )
      .orderBy(asc(pageSnapshots.id))
      .limit(batchSize)

    if (rows.length === 0) return { filled, skipped }

    for (const row of rows) {
      const doc = new Y.Doc()
      let textLength: number
      try {
        Y.applyUpdate(doc, row.state)
        textLength = countCharacters(extractPlainText(doc))
      } catch {
        skipped += 1
        continue
      } finally {
        doc.destroy()
      }

      const updated = await db
        .update(pageSnapshots)
        .set({ textLength })
        .where(
          and(eq(pageSnapshots.id, row.id), isNull(pageSnapshots.textLength)),
        )
        .returning({ id: pageSnapshots.id })
      filled += updated.length
    }

    lastId = rows[rows.length - 1].id
  }
}
