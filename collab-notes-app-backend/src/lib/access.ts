import { and, eq } from 'drizzle-orm'
import { db } from '../db/client.js'
import { pages, workspaceMembers } from '../db/schema/index.js'
import { AppError } from './app-error.js'

const ROLE_LEVEL = { viewer: 1, editor: 2, owner: 3 } as const

export type WorkspaceRole = keyof typeof ROLE_LEVEL

export async function getMemberRole(workspaceId: string, userId: string) {
  const [member] = await db
    .select({ role: workspaceMembers.role })
    .from(workspaceMembers)
    .where(
      and(
        eq(workspaceMembers.workspaceId, workspaceId),
        eq(workspaceMembers.userId, userId),
      ),
    )
  return member?.role ?? null
}

export async function assertWorkspaceRole(
  workspaceId: string,
  userId: string,
  minimum: WorkspaceRole,
) {
  const role = await getMemberRole(workspaceId, userId)

  // 404 em vez de 403: quem não é membro nem fica sabendo que o workspace existe
  if (!role) throw new AppError(404, 'Workspace não encontrado')
  if (ROLE_LEVEL[role] < ROLE_LEVEL[minimum]) {
    throw new AppError(403, 'Permissão insuficiente')
  }
  return role
}

export async function assertPageRole(
  pageId: string,
  userId: string,
  minimum: WorkspaceRole,
) {
  const [page] = await db
    .select({ workspaceId: pages.workspaceId })
    .from(pages)
    .where(eq(pages.id, pageId))
  if (!page) throw new AppError(404, 'Página não encontrada')

  const role = await assertWorkspaceRole(page.workspaceId, userId, minimum)
  return { role, workspaceId: page.workspaceId }
}
