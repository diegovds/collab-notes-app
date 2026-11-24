import type { FastifyInstance } from 'fastify'
import { AppError } from '../../lib/app-error.js'
import { hashPassword, verifyPassword } from '../../lib/hash.js'
import { generateToken, hashToken } from '../../lib/token.js'
import * as docManager from '../collab/doc-manager.js'
import * as eventsHub from '../events/events.hub.js'
import { closeDeletedWorkspaces } from '../events/events.service.js'
import * as repository from './users.repository.js'
import type {
  CreateUserInput,
  LoginInput,
  UpdateUserInput,
} from './users.schema.js'

const ACCESS_TOKEN_TTL = '15m'
const REFRESH_TOKEN_TTL_MS = 30 * 24 * 60 * 60 * 1000 // 30 dias

const INVALID_REFRESH_MESSAGE = 'Refresh token inválido ou expirado'

async function issueTokens(app: FastifyInstance, userId: string) {
  const token = app.jwt.sign(
    { sub: userId, typ: 'access' },
    { expiresIn: ACCESS_TOKEN_TTL },
  )

  // O refresh token não é JWT: é aleatório e só o hash vai para o banco
  const refreshToken = generateToken()
  await repository.createRefreshToken({
    userId,
    tokenHash: hashToken(refreshToken),
    expiresAt: new Date(Date.now() + REFRESH_TOKEN_TTL_MS),
  })

  return { token, refreshToken }
}

export async function login(app: FastifyInstance, data: LoginInput) {
  const user = await repository.findUserByEmail(data.email)
  const valid = user && (await verifyPassword(data.password, user.password))
  if (!user || !valid) throw new AppError(401, 'Email ou senha inválidos')

  return issueTokens(app, user.id)
}

/** Troca um refresh token por um par novo. O antigo deixa de valer (rotação). */
export async function refresh(app: FastifyInstance, refreshToken: string) {
  const tokenHash = hashToken(refreshToken)
  const consumed = await repository.consumeRefreshToken(tokenHash)

  if (!consumed) {
    // Token já usado aparecendo de novo: alguém copiou. Derruba todas as sessões.
    const reused = await repository.findRefreshToken(tokenHash)
    if (reused) await repository.revokeAllRefreshTokens(reused.userId)
    throw new AppError(401, INVALID_REFRESH_MESSAGE)
  }

  if (consumed.expiresAt < new Date()) {
    throw new AppError(401, INVALID_REFRESH_MESSAGE)
  }

  return issueTokens(app, consumed.userId)
}

export function cleanupExpiredRefreshTokens() {
  return repository.deleteExpiredRefreshTokens()
}

/** Idempotente: token inexistente ou já revogado não gera erro. */
export async function logout(refreshToken: string) {
  await repository.consumeRefreshToken(hashToken(refreshToken))
}

export async function getUserById(id: string) {
  const user = await repository.findUserById(id)
  if (!user) throw new AppError(404, 'Usuário não encontrado')
  return user
}

export async function createUser(data: CreateUserInput) {
  const existing = await repository.findUserByEmail(data.email)
  if (existing) throw new AppError(409, 'Email já cadastrado')

  const password = await hashPassword(data.password)
  return repository.createUser({ ...data, password })
}

export async function updateUser(id: string, data: UpdateUserInput) {
  if (data.email) {
    const existing = await repository.findUserByEmail(data.email)
    if (existing && existing.id !== id) {
      throw new AppError(409, 'Email já cadastrado')
    }
  }

  const update: { name?: string; email?: string; password?: string } = {}
  if (data.name) update.name = data.name
  if (data.email) update.email = data.email

  if (data.currentPassword && data.newPassword) {
    const current = await getUserById(id)
    const valid = await verifyPassword(data.currentPassword, current.password)
    if (!valid) throw new AppError(401, 'Senha atual incorreta')
    update.password = await hashPassword(data.newPassword)
  }

  const user = await repository.updateUser(id, update)
  if (!user) throw new AppError(404, 'Usuário não encontrado')
  return user
}

export async function deleteUser(id: string) {
  const user = await repository.deleteUser(id)
  if (!user) throw new AppError(404, 'Usuário não encontrado')
  // Fora do documento: a conta some de todas as páginas abertas, e os
  // workspaces criados por ela (cascade em ownerId) levam as páginas junto
  await docManager.disconnectUser(id, null, 4403, 'forbidden')
  await docManager.discardDeleted()
  eventsHub.disconnectUser(id, null, 4403, 'forbidden')
  await closeDeletedWorkspaces()
  return user
}
