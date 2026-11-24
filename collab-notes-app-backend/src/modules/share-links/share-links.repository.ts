import { desc, eq, getTableColumns } from 'drizzle-orm'
import { db } from '../../db/client.js'
import { shareLinks } from '../../db/schema/index.js'

// O hash do token nunca sai do repository
const { tokenHash: _tokenHash, ...linkColumns } = getTableColumns(shareLinks)

export async function create(data: typeof shareLinks.$inferInsert) {
  const [link] = await db.insert(shareLinks).values(data).returning(linkColumns)
  return link
}

export function listByPage(pageId: string) {
  return db
    .select(linkColumns)
    .from(shareLinks)
    .where(eq(shareLinks.pageId, pageId))
    .orderBy(desc(shareLinks.createdAt))
}

export async function findById(id: string) {
  const [link] = await db
    .select(linkColumns)
    .from(shareLinks)
    .where(eq(shareLinks.id, id))
  return link ?? null
}

export async function findByTokenHash(tokenHash: string) {
  const [link] = await db
    .select(linkColumns)
    .from(shareLinks)
    .where(eq(shareLinks.tokenHash, tokenHash))
  return link ?? null
}

export async function remove(id: string) {
  const [link] = await db
    .delete(shareLinks)
    .where(eq(shareLinks.id, id))
    .returning({ id: shareLinks.id })
  return link ?? null
}
