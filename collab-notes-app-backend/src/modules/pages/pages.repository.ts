import {
  and,
  asc,
  desc,
  eq,
  getTableColumns,
  inArray,
  isNotNull,
  isNull,
  sql,
} from 'drizzle-orm'
import { db } from '../../db/client.js'
import { pages } from '../../db/schema/index.js'
import type { UpdatePageInput } from './pages.schema.js'

type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0]
type Executor = typeof db | Transaction

// plainText pode ser grande e não é necessário na listagem
const { plainText: _plainText, ...pageColumns } = getTableColumns(pages)

/**
 * Fora do documento: roda `fn` numa transação com um lock exclusivo da árvore
 * do workspace. Toda mudança de estrutura (criar, mover, arquivar, restaurar)
 * passa por aqui, então as checagens de ciclo e de pai válido sempre enxergam
 * o estado já gravado. Workspaces diferentes não esperam um pelo outro.
 */
export function withTreeLock<T>(
  workspaceId: string,
  fn: (tx: Transaction) => Promise<T>,
) {
  return db.transaction(async (tx) => {
    await tx.execute(
      sql`select pg_advisory_xact_lock(hashtextextended(${workspaceId}, 0))`,
    )
    return fn(tx)
  })
}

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

// Inclui as arquivadas: também podem estar abertas no collab
export async function listIdsByWorkspace(workspaceId: string) {
  const rows = await db
    .select({ id: pages.id })
    .from(pages)
    .where(eq(pages.workspaceId, workspaceId))
  return rows.map((row) => row.id)
}

export function findManyByIds(ids: string[]) {
  if (ids.length === 0) return Promise.resolve([])
  return db.select(pageColumns).from(pages).where(inArray(pages.id, ids))
}

export async function findById(id: string, executor: Executor = db) {
  const [page] = await executor
    .select(pageColumns)
    .from(pages)
    .where(eq(pages.id, id))
  return page ?? null
}

export async function create(
  data: typeof pages.$inferInsert,
  executor: Executor = db,
) {
  const [page] = await executor
    .insert(pages)
    .values(data)
    .returning(pageColumns)
  return page
}

export async function update(
  id: string,
  data: UpdatePageInput,
  executor: Executor = db,
) {
  const [page] = await executor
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

export async function isInSubtree(
  rootId: string,
  candidateId: string,
  executor: Executor = db,
) {
  const result = await executor.execute<{ found: boolean }>(
    sql`select exists (${subtree(rootId)} where id = ${candidateId}) as found`,
  )
  return result.rows[0]?.found ?? false
}

/**
 * Arquiva a página e todas as descendentes (as já arquivadas ficam como estão).
 * Devolve os ids arquivados agora.
 */
export async function archive(id: string, executor: Executor = db) {
  const now = new Date()
  const rows = await executor
    .update(pages)
    .set({ archivedAt: now, updatedAt: now })
    .where(and(sql`${pages.id} in (${subtree(id)})`, isNull(pages.archivedAt)))
    .returning({ id: pages.id })
  return rows.map((row) => row.id)
}

/**
 * Restaura a página e as descendentes arquivadas junto com ela (mesmo
 * archived_at). Subpáginas arquivadas antes, em separado, continuam na lixeira.
 * Se o pai ainda estiver arquivado, a página volta para a raiz.
 * Precisa rodar dentro de uma transação (withTreeLock).
 * Devolve a página e os ids restaurados.
 */
export async function restore(id: string, tx: Transaction) {
  const now = new Date()
  const restored = await tx.execute<{ id: string }>(sql`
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
    where id in (select id from batch) and archived_at is not null
    returning id
  `)

  await tx.execute(sql`
    update ${pages} child
    set parent_id = null
    from ${pages} parent
    where child.id = ${id}
      and parent.id = child.parent_id
      and parent.archived_at is not null
  `)

  const page = await findById(id, tx)
  return { page, restoredIds: restored.rows.map((row) => row.id) }
}
