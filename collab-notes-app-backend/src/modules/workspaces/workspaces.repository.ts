import { asc, eq, getTableColumns } from 'drizzle-orm'
import { db } from '../../db/client.js'
import { workspaceMembers, workspaces } from '../../db/schema/index.js'
import type { UpdateWorkspaceInput } from './workspaces.schema.js'

export function listByUser(userId: string) {
  return db
    .select({ ...getTableColumns(workspaces), role: workspaceMembers.role })
    .from(workspaces)
    .innerJoin(
      workspaceMembers,
      eq(workspaceMembers.workspaceId, workspaces.id),
    )
    .where(eq(workspaceMembers.userId, userId))
    .orderBy(asc(workspaces.createdAt))
}

// O criador entra como owner na mesma transação: nunca existe workspace sem dono
export function createWithOwner(data: { name: string; ownerId: string }) {
  return db.transaction(async (tx) => {
    const [workspace] = await tx.insert(workspaces).values(data).returning()
    await tx.insert(workspaceMembers).values({
      workspaceId: workspace.id,
      userId: data.ownerId,
      role: 'owner',
    })
    return workspace
  })
}

export async function update(id: string, data: UpdateWorkspaceInput) {
  const [workspace] = await db
    .update(workspaces)
    .set({ ...data, updatedAt: new Date() })
    .where(eq(workspaces.id, id))
    .returning()
  return workspace ?? null
}

export async function remove(id: string) {
  const [workspace] = await db
    .delete(workspaces)
    .where(eq(workspaces.id, id))
    .returning()
  return workspace ?? null
}
