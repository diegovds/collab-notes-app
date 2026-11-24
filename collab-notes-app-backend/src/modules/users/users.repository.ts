import { and, eq, isNull, lt } from 'drizzle-orm'
import { db } from '../../db/client.js'
import { refreshTokens, users } from '../../db/schema/index.js'

type NewUser = typeof users.$inferInsert
type UserUpdate = Partial<Pick<NewUser, 'name' | 'email' | 'password'>>

export async function findUserById(id: string) {
  const [user] = await db.select().from(users).where(eq(users.id, id))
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
    const [user] = await tx
      .update(users)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(users.id, id))
      .returning()

    if (user && data.password) {
      await tx
        .update(refreshTokens)
        .set({ revokedAt: new Date() })
        .where(
          and(eq(refreshTokens.userId, id), isNull(refreshTokens.revokedAt)),
        )
    }
    return user ?? null
  })
}

export async function deleteUser(id: string) {
  const [user] = await db.delete(users).where(eq(users.id, id)).returning()
  return user ?? null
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
