import { and, desc, eq, sql } from 'drizzle-orm'
import { db } from '../../db/client.js'
import { pageSnapshots } from '../../db/schema/index.js'
import type { withTreeLock } from '../pages/pages.repository.js'

type Transaction = Parameters<Parameters<typeof withTreeLock>[1]>[0]
type Executor = typeof db | Transaction

// Versões mais recentes primeiro, sem o estado binário
export function listByPage(pageId: string) {
  return db
    .select({
      id: pageSnapshots.id,
      pageId: pageSnapshots.pageId,
      size: sql<number>`octet_length(${pageSnapshots.state})::int`,
      createdAt: pageSnapshots.createdAt,
    })
    .from(pageSnapshots)
    .where(eq(pageSnapshots.pageId, pageId))
    .orderBy(desc(pageSnapshots.createdAt))
}

// Filtra pela página também: um snapshot de outra página responde 404
export async function findState(id: string, pageId: string) {
  const [snapshot] = await db
    .select({ state: pageSnapshots.state })
    .from(pageSnapshots)
    .where(and(eq(pageSnapshots.id, id), eq(pageSnapshots.pageId, pageId)))
  return snapshot?.state ?? null
}

export async function create(
  pageId: string,
  state: Uint8Array,
  executor: Executor = db,
) {
  await executor.insert(pageSnapshots).values({ pageId, state })
}
