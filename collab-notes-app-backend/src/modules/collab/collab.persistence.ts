import { and, asc, desc, eq, lte, max } from 'drizzle-orm'
import * as Y from 'yjs'
import { db } from '../../db/client.js'
import { pageSnapshots, pages, pageUpdates } from '../../db/schema/index.js'

export async function loadPage(pageId: string) {
  const [snapshot] = await db
    .select({ state: pageSnapshots.state })
    .from(pageSnapshots)
    .where(eq(pageSnapshots.pageId, pageId))
    .orderBy(desc(pageSnapshots.createdAt))
    .limit(1)

  const rows = await db
    .select({ update: pageUpdates.update })
    .from(pageUpdates)
    .where(eq(pageUpdates.pageId, pageId))
    .orderBy(asc(pageUpdates.id))

  const parts = [
    ...(snapshot ? [snapshot.state] : []),
    ...rows.map((row) => row.update),
  ]

  return {
    state: parts.length > 0 ? Y.mergeUpdates(parts) : null,
    updatesSinceSnapshot: rows.length,
  }
}

export async function appendUpdate(pageId: string, update: Uint8Array) {
  await db.insert(pageUpdates).values({ pageId, update })
}

/**
 * Grava um snapshot com o estado completo e apaga os updates que ele cobre.
 * Precisa rodar em série com appendUpdate (ver fila em SharedDoc): assim todo
 * update com id <= maxId já estava aplicado no doc quando o estado foi gerado.
 */
export async function compact(
  pageId: string,
  state: Uint8Array,
  plainText: string,
) {
  await db.transaction(async (tx) => {
    const [{ maxId }] = await tx
      .select({ maxId: max(pageUpdates.id) })
      .from(pageUpdates)
      .where(eq(pageUpdates.pageId, pageId))

    await tx.insert(pageSnapshots).values({ pageId, state })

    if (maxId !== null) {
      await tx
        .delete(pageUpdates)
        .where(and(eq(pageUpdates.pageId, pageId), lte(pageUpdates.id, maxId)))
    }

    await tx
      .update(pages)
      .set({ plainText, updatedAt: new Date() })
      .where(eq(pages.id, pageId))
  })
}
