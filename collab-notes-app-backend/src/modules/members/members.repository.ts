import { and, asc, eq } from 'drizzle-orm'
import { db } from '../../db/client.js'
import { users, workspaceMembers } from '../../db/schema/index.js'
import type { WorkspaceRole } from '../../lib/access.js'

type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0]

const memberColumns = {
  userId: workspaceMembers.userId,
  name: users.name,
  email: users.email,
  role: workspaceMembers.role,
  createdAt: workspaceMembers.createdAt,
}

function byMember(workspaceId: string, userId: string) {
  return and(
    eq(workspaceMembers.workspaceId, workspaceId),
    eq(workspaceMembers.userId, userId),
  )
}

export function listByWorkspace(workspaceId: string) {
  return db
    .select(memberColumns)
    .from(workspaceMembers)
    .innerJoin(users, eq(users.id, workspaceMembers.userId))
    .where(eq(workspaceMembers.workspaceId, workspaceId))
    .orderBy(asc(workspaceMembers.createdAt))
}

export async function findMember(workspaceId: string, userId: string) {
  const [member] = await db
    .select(memberColumns)
    .from(workspaceMembers)
    .innerJoin(users, eq(users.id, workspaceMembers.userId))
    .where(byMember(workspaceId, userId))
  return member ?? null
}

export async function findUserByEmail(email: string) {
  const [user] = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.email, email))
  return user ?? null
}

export async function add(
  workspaceId: string,
  userId: string,
  role: WorkspaceRole,
) {
  await db.insert(workspaceMembers).values({ workspaceId, userId, role })
}

// Trava as linhas de owner do workspace até o fim da transação.
// Sem isso, dois owners se rebaixando ao mesmo tempo deixariam o workspace sem dono.
async function lockOwners(tx: Transaction, workspaceId: string) {
  return tx
    .select({ userId: workspaceMembers.userId })
    .from(workspaceMembers)
    .where(
      and(
        eq(workspaceMembers.workspaceId, workspaceId),
        eq(workspaceMembers.role, 'owner'),
      ),
    )
    .for('update')
}

function isLastOwner(owners: { userId: string }[], userId: string) {
  return owners.length === 1 && owners[0].userId === userId
}

export function updateRole(
  workspaceId: string,
  userId: string,
  role: WorkspaceRole,
) {
  return db.transaction(async (tx) => {
    const owners = await lockOwners(tx, workspaceId)
    if (role !== 'owner' && isLastOwner(owners, userId)) {
      return 'last-owner' as const
    }
    const [member] = await tx
      .update(workspaceMembers)
      .set({ role })
      .where(byMember(workspaceId, userId))
      .returning()
    return member ?? null
  })
}

export function remove(workspaceId: string, userId: string) {
  return db.transaction(async (tx) => {
    const owners = await lockOwners(tx, workspaceId)
    if (isLastOwner(owners, userId)) return 'last-owner' as const
    const [member] = await tx
      .delete(workspaceMembers)
      .where(byMember(workspaceId, userId))
      .returning()
    return member ?? null
  })
}
