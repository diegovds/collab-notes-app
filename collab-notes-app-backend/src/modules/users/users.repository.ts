import { and, asc, eq, inArray, isNull, lt, ne } from 'drizzle-orm'
import { db } from '../../db/client.js'
import {
  refreshTokens,
  users,
  workspaceMembers,
  workspaces,
} from '../../db/schema/index.js'

type NewUser = typeof users.$inferInsert
type UserUpdate = Partial<Pick<NewUser, 'name' | 'email' | 'password'>>

export async function findUserById(id: string) {
  const [user] = await db.select().from(users).where(eq(users.id, id))
  return user ?? null
}

// Leve (só o necessário): roda em toda requisição autenticada. Null: a
// conta não existe mais
export async function findSessionState(id: string) {
  const [user] = await db
    .select({ passwordChangedAt: users.passwordChangedAt })
    .from(users)
    .where(eq(users.id, id))
  return user ?? null
}

export async function findUserByEmail(email: string) {
  const [user] = await db.select().from(users).where(eq(users.email, email))
  return user ?? null
}

export async function createUser(data: NewUser) {
  const [user] = await db.insert(users).values(data).returning()
  return user
}

// Trocar a senha derruba todas as sessões na mesma transação
export function updateUser(id: string, data: UserUpdate) {
  return db.transaction(async (tx) => {
    const now = new Date()
    const [user] = await tx
      .update(users)
      .set({
        ...data,
        updatedAt: now,
        // Tokens de acesso emitidos antes disso deixam de valer (authenticate)
        ...(data.password ? { passwordChangedAt: now } : {}),
      })
      .where(eq(users.id, id))
      .returning()

    if (user && data.password) {
      await tx
        .update(refreshTokens)
        // O mesmo instante de password_changed_at: é assim que o refresh
        // sabe que o token caiu pela troca de senha (passwordChangedRevoked)
        .set({ revokedAt: now })
        .where(
          and(eq(refreshTokens.userId, id), isNull(refreshTokens.revokedAt)),
        )
    }
    return user ?? null
  })
}

type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0]
type Executor = typeof db | Transaction

export type Transfer = { workspaceId: string; newOwnerId: string }

/**
 * Fora do documento: o que a exclusão da conta faz em cada workspace onde a
 * pessoa é owner.
 * - Há outro owner: nada (ela só sai).
 * - Ela é a única integrante: o workspace é excluído junto.
 * - Ela é a única owner e há outros membros: precisa escolher um novo owner
 *   entre eles (candidates).
 * Com `lock`, trava as linhas de owner de cada workspace (como members faz),
 * para nenhuma troca de papel em paralelo mudar a conta no meio.
 */
export async function planAccountDeletion(
  userId: string,
  executor: Executor = db,
  lock = false,
) {
  const memberships = await executor
    .select({
      workspaceId: workspaceMembers.workspaceId,
      name: workspaces.name,
      role: workspaceMembers.role,
    })
    .from(workspaceMembers)
    .innerJoin(workspaces, eq(workspaces.id, workspaceMembers.workspaceId))
    .where(eq(workspaceMembers.userId, userId))
    .orderBy(asc(workspaces.name))

  const deletedWithAccount: { workspaceId: string; name: string }[] = []
  const needsNewOwner: {
    workspaceId: string
    name: string
    candidates: { userId: string; name: string; email: string }[]
  }[] = []

  for (const { workspaceId, name, role } of memberships) {
    if (role !== 'owner') continue

    const ownersQuery = executor
      .select({ userId: workspaceMembers.userId })
      .from(workspaceMembers)
      .where(
        and(
          eq(workspaceMembers.workspaceId, workspaceId),
          eq(workspaceMembers.role, 'owner'),
        ),
      )
    const owners = lock ? await ownersQuery.for('update') : await ownersQuery
    if (owners.some((owner) => owner.userId !== userId)) continue

    const others = await executor
      .select({ userId: users.id, name: users.name, email: users.email })
      .from(workspaceMembers)
      .innerJoin(users, eq(users.id, workspaceMembers.userId))
      .where(
        and(
          eq(workspaceMembers.workspaceId, workspaceId),
          ne(workspaceMembers.userId, userId),
        ),
      )
      .orderBy(asc(users.name))

    if (others.length === 0) deletedWithAccount.push({ workspaceId, name })
    else needsNewOwner.push({ workspaceId, name, candidates: others })
  }

  return {
    memberOf: memberships.map((m) => m.workspaceId),
    deletedWithAccount,
    needsNewOwner,
  }
}

/**
 * Exclui a conta numa transação: promove os novos owners escolhidos, exclui
 * os workspaces em que ela era a única integrante e então a própria conta
 * (as linhas de membro e os refresh tokens vão em cascata).
 */
export function deleteUser(id: string, transfers: Transfer[]) {
  return db.transaction(async (tx) => {
    const plan = await planAccountDeletion(id, tx, true)

    const missing = plan.needsNewOwner.filter(
      (w) => !transfers.some((t) => t.workspaceId === w.workspaceId),
    )
    if (missing.length > 0) {
      return { status: 'missing-owner' as const, workspaces: missing }
    }

    const promoted: Transfer[] = []
    for (const workspace of plan.needsNewOwner) {
      const transfer = transfers.find(
        (t) => t.workspaceId === workspace.workspaceId,
      )
      const valid = workspace.candidates.some(
        (c) => c.userId === transfer?.newOwnerId,
      )
      if (!transfer || !valid) {
        return { status: 'invalid-owner' as const, workspace }
      }
      await tx
        .update(workspaceMembers)
        .set({ role: 'owner' })
        .where(
          and(
            eq(workspaceMembers.workspaceId, transfer.workspaceId),
            eq(workspaceMembers.userId, transfer.newOwnerId),
          ),
        )
      promoted.push(transfer)
    }

    const deletedIds = plan.deletedWithAccount.map((w) => w.workspaceId)
    if (deletedIds.length > 0) {
      await tx.delete(workspaces).where(inArray(workspaces.id, deletedIds))
    }

    const [user] = await tx.delete(users).where(eq(users.id, id)).returning()
    if (!user) return { status: 'not-found' as const }

    return {
      status: 'deleted' as const,
      user,
      promoted,
      // Workspaces que continuam existindo e de onde a pessoa saiu
      leftWorkspaceIds: plan.memberOf.filter((w) => !deletedIds.includes(w)),
    }
  })
}

export async function createRefreshToken(data: {
  userId: string
  tokenHash: string
  expiresAt: Date
}) {
  await db.insert(refreshTokens).values(data)
}

/**
 * Revoga o token se ele ainda estiver ativo e devolve a linha.
 * É atômico: se duas requisições usarem o mesmo token ao mesmo tempo,
 * só uma recebe a linha de volta.
 */
export async function consumeRefreshToken(tokenHash: string) {
  const [token] = await db
    .update(refreshTokens)
    .set({ revokedAt: new Date() })
    .where(
      and(
        eq(refreshTokens.tokenHash, tokenHash),
        isNull(refreshTokens.revokedAt),
      ),
    )
    .returning({
      userId: refreshTokens.userId,
      expiresAt: refreshTokens.expiresAt,
    })
  return token ?? null
}

export async function findRefreshToken(tokenHash: string) {
  const [token] = await db
    .select()
    .from(refreshTokens)
    .where(eq(refreshTokens.tokenHash, tokenHash))
  return token ?? null
}

// Token expirado é recusado de qualquer jeito: a linha não serve mais
// nem para detectar reuso
export async function deleteExpiredRefreshTokens(now = new Date()) {
  const deleted = await db
    .delete(refreshTokens)
    .where(lt(refreshTokens.expiresAt, now))
    .returning({ id: refreshTokens.id })
  return deleted.length
}

export async function revokeAllRefreshTokens(userId: string) {
  await db
    .update(refreshTokens)
    .set({ revokedAt: new Date() })
    .where(
      and(eq(refreshTokens.userId, userId), isNull(refreshTokens.revokedAt)),
    )
}
