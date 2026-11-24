import {
  and,
  asc,
  desc,
  eq,
  getTableColumns,
  isNotNull,
  isNull,
  sql,
} from 'drizzle-orm'
import { db } from '../../db/client.js'
import { pages } from '../../db/schema/index.js'
import type { UpdatePageInput } from './pages.schema.js'

// plainText pode ser grande e não é necessário na listagem
const { plainText: _plainText, ...pageColumns } = getTableColumns(pages)

export function listByWorkspace(workspaceId: string) {
  return db
    .select(pageColumns)
    .from(pages)
    .where(and(eq(pages.workspaceId, workspaceId), isNull(pages.archivedAt)))
    .orderBy(asc(pages.position))
}

// Lixeira: arquivadas mais recentes primeiro
export function listArchivedByWorkspace(workspaceId: string) {
  return db
    .select(pageColumns)
    .from(pages)
    .where(and(eq(pages.workspaceId, workspaceId), isNotNull(pages.archivedAt)))
    .orderBy(desc(pages.archivedAt), asc(pages.position))
}

export async function findById(id: string) {
  const [page] = await db
    .select(pageColumns)
    .from(pages)
    .where(eq(pages.id, id))
  return page ?? null
}

export async function create(data: typeof pages.$inferInsert) {
  const [page] = await db.insert(pages).values(data).returning(pageColumns)
  return page
}

export async function update(id: string, data: UpdatePageInput) {
  const [page] = await db
    .update(pages)
    .set({ ...data, updatedAt: new Date() })
    .where(eq(pages.id, id))
    .returning(pageColumns)
  return page ?? null
}

// Fora do documento: a subárvore inteira, para detectar ciclo ao mover
// e para arquivar as filhas junto com o pai.
function subtree(id: string) {
  return sql`
    with recursive subtree as (
      select ${pages.id} as id from ${pages} where ${pages.id} = ${id}
      union all
      select p.id from ${pages} p join subtree s on p.parent_id = s.id
    )
    select id from subtree
  `
}

export async function isInSubtree(rootId: string, candidateId: string) {
  const result = await db.execute<{ found: boolean }>(
    sql`select exists (${subtree(rootId)} where id = ${candidateId}) as found`,
  )
  return result.rows[0]?.found ?? false
}

/** Arquiva a página e todas as descendentes (as já arquivadas ficam como estão). */
export async function archive(id: string) {
  const now = new Date()
  await db
    .update(pages)
    .set({ archivedAt: now, updatedAt: now })
    .where(and(sql`${pages.id} in (${subtree(id)})`, isNull(pages.archivedAt)))
}

/**
 * Restaura a página e as descendentes arquivadas junto com ela (mesmo
 * archived_at). Subpáginas arquivadas antes, em separado, continuam na lixeira.
 * Se o pai ainda estiver arquivado, a página volta para a raiz.
 */
export function restore(id: string) {
  return db.transaction(async (tx) => {
    const now = new Date()
    await tx.execute(sql`
      with recursive batch as (
        select id, archived_at from ${pages} where id = ${id}
        union all
        select p.id, p.archived_at
        from ${pages} p
        join batch b on p.parent_id = b.id
        where p.archived_at = b.archived_at
      )
      update ${pages}
      set archived_at = null, updated_at = ${now}
      where id in (select id from batch)
    `)

    await tx.execute(sql`
      update ${pages} child
      set parent_id = null
      from ${pages} parent
      where child.id = ${id}
        and parent.id = child.parent_id
        and parent.archived_at is not null
    `)

    const [page] = await tx
      .select(pageColumns)
      .from(pages)
      .where(eq(pages.id, id))
    return page ?? null
  })
}
