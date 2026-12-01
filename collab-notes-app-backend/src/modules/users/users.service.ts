import type { FastifyInstance } from 'fastify'
import { AppError } from '../../lib/app-error.js'
import {
  ACCESS_TOKEN_TTL_SECONDS,
  REFRESH_TOKEN_TTL_SECONDS,
} from '../../lib/auth-cookies.js'
import { hashPassword, verifyPassword } from '../../lib/hash.js'
import { generateToken, hashToken } from '../../lib/token.js'
import * as docManager from '../collab/doc-manager.js'
import * as eventsHub from '../events/events.hub.js'
import { closeDeletedWorkspaces } from '../events/events.service.js'
import * as membersRepository from '../members/members.repository.js'
import * as pagesRepository from '../pages/pages.repository.js'
import type { Transfer } from './users.repository.js'
import * as repository from './users.repository.js'
import type {
  CreateUserInput,
  LoginInput,
  UpdateUserInput,
} from './users.schema.js'

const INVALID_REFRESH_MESSAGE = 'Refresh token inválido ou expirado'

/**
 * Emite um par novo. Quem chama grava os dois em cookies (auth-cookies.ts);
 * o corpo da resposta leva só `expiresAt`, a validade do token de acesso,
 * para o front renovar antes de vencer (ele não lê os cookies).
 */
async function issueTokens(app: FastifyInstance, userId: string) {
  const token = app.jwt.sign(
    { sub: userId, typ: 'access', iatMs: Date.now() },
    { expiresIn: ACCESS_TOKEN_TTL_SECONDS },
  )

  // O refresh token não é JWT: é aleatório e só o hash vai para o banco
  const refreshToken = generateToken()
  await repository.createRefreshToken({
    userId,
    tokenHash: hashToken(refreshToken),
    expiresAt: new Date(Date.now() + REFRESH_TOKEN_TTL_SECONDS * 1000),
  })

  const expiresAt = new Date(Date.now() + ACCESS_TOKEN_TTL_SECONDS * 1000)
  return { token, refreshToken, expiresAt }
}

export async function login(app: FastifyInstance, data: LoginInput) {
  const user = await repository.findUserByEmail(data.email)
  const valid = user && (await verifyPassword(data.password, user.password))
  if (!user || !valid) throw new AppError(401, 'Email ou senha inválidos')

  return issueTokens(app, user.id)
}

/** Troca um refresh token por um par novo. O antigo deixa de valer (rotação). */
export async function refresh(
  app: FastifyInstance,
  refreshToken: string | undefined,
) {
  // Sem o cookie (nunca entrou, ou já saiu): mesma resposta de token inválido
  if (!refreshToken) throw new AppError(401, INVALID_REFRESH_MESSAGE)
  const tokenHash = hashToken(refreshToken)
  const consumed = await repository.consumeRefreshToken(tokenHash)

  if (!consumed) {
    // Token já usado aparecendo de novo: alguém copiou. Derruba todas as sessões.
    const reused = await repository.findRefreshToken(tokenHash)
    if (!reused) throw new AppError(401, INVALID_REFRESH_MESSAGE)

    // Fora do documento: revogado pela troca de senha (em outro dispositivo)
    // não é roubo. O motivo deixa o front avisar "Senha alterada" no login
    if (await revokedByPasswordChange(reused)) {
      throw new AppError(401, INVALID_REFRESH_MESSAGE, 'password_changed')
    }
    await repository.revokeAllRefreshTokens(reused.userId)
    throw new AppError(401, INVALID_REFRESH_MESSAGE)
  }

  if (consumed.expiresAt < new Date()) {
    throw new AppError(401, INVALID_REFRESH_MESSAGE)
  }

  return issueTokens(app, consumed.userId)
}

// A troca de senha grava o mesmo instante nas duas colunas
async function revokedByPasswordChange(token: {
  userId: string
  revokedAt: Date | null
}) {
  if (!token.revokedAt) return false
  const state = await repository.findSessionState(token.userId)
  return state?.passwordChangedAt?.getTime() === token.revokedAt.getTime()
}

export function cleanupExpiredRefreshTokens() {
  return repository.deleteExpiredRefreshTokens()
}

/** Idempotente: sem token, token inexistente ou já revogado não gera erro. */
export async function logout(refreshToken: string | undefined) {
  if (!refreshToken) return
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

  // Trocar a senha encerra todas as sessões: os tokens antigos já não passam
  // no authenticate, e os WebSockets abertos (editor e canal ao vivo) caem
  // agora. 4401: o front tenta renovar, não consegue e vai para o login
  if (update.password) {
    await docManager.disconnectUser(id, null, 4401, 'password changed')
    eventsHub.disconnectUser(id, null, 4401, 'password changed')
  }
  return user
}

/** Fora do documento: o que acontece com os workspaces se a conta sair. */
export async function deletionCheck(id: string) {
  const plan = await repository.planAccountDeletion(id)
  return {
    needsNewOwner: plan.needsNewOwner,
    deletedWithAccount: plan.deletedWithAccount,
  }
}

/**
 * Fora do documento: o workspace nunca fica sem owner. Onde a pessoa é a
 * única owner e há outros membros, ela precisa escolher quem assume
 * (transfers); onde é a única integrante, o workspace sai junto com a conta.
 */
export async function deleteUser(id: string, transfers: Transfer[]) {
  const result = await repository.deleteUser(id, transfers)

  if (result.status === 'not-found') {
    throw new AppError(404, 'Usuário não encontrado')
  }
  if (result.status === 'missing-owner') {
    const names = result.workspaces.map((w) => w.name).join(', ')
    throw new AppError(
      409,
      `Escolha um novo owner antes de excluir a conta: ${names}`,
    )
  }
  if (result.status === 'invalid-owner') {
    throw new AppError(
      400,
      `O novo owner de ${result.workspace.name} precisa ser membro do workspace`,
    )
  }

  // A conta some de todas as páginas e canais abertos; os workspaces
  // excluídos junto descartam os documentos e fecham os canais com 4404
  await docManager.disconnectUser(id, null, 4403, 'forbidden')
  await docManager.discardDeleted()
  eventsHub.disconnectUser(id, null, 4403, 'forbidden')
  await closeDeletedWorkspaces()

  for (const workspaceId of result.leftWorkspaceIds) {
    eventsHub.publish(workspaceId, {
      type: 'member.removed',
      actorId: id,
      userId: id,
    })
  }

  // O novo owner tinha outro papel no ticket: reconecta com o papel novo
  for (const { workspaceId, newOwnerId } of result.promoted) {
    const pageIds = await pagesRepository.listIdsByWorkspace(workspaceId)
    await docManager.disconnectUser(newOwnerId, pageIds, 4401, 'role changed')
    const member = await membersRepository.findMember(workspaceId, newOwnerId)
    if (member) {
      eventsHub.publish(workspaceId, {
        type: 'member.updated',
        actorId: id,
        member,
      })
    }
  }

  return result.user
}
