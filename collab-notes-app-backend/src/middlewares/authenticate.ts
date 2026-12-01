import type { FastifyReply, FastifyRequest } from 'fastify'
import { findSessionState } from '../modules/users/users.repository.js'

export async function authenticate(
  request: FastifyRequest,
  reply: FastifyReply,
) {
  try {
    await request.jwtVerify()
  } catch {
    return reply.status(401).send({ message: 'Token inválido ou ausente' })
  }

  // Um ticket de WebSocket não pode ser usado como token de acesso
  if (request.user.typ !== 'access') {
    return reply.status(401).send({ message: 'Token inválido ou ausente' })
  }

  // O token de acesso continua assinado depois que a conta some (excluída em
  // outro dispositivo, ou o banco foi resetado pelo seed) ou que a senha é
  // trocada. Sem esta checagem, ele valeria até vencer (15 min): agiria em
  // nome de um usuário que não existe, ou manteria abertas as sessões que
  // trocar a senha deve encerrar. Com 401, o front tenta renovar, não
  // consegue (os refresh tokens foram junto) e manda para o login.
  const state = await findSessionState(request.user.sub)
  if (!state || issuedBefore(request.user, state.passwordChangedAt)) {
    return reply.status(401).send({ message: 'Token inválido ou ausente' })
  }
}

/** O token foi emitido antes da última troca de senha? */
function issuedBefore(
  token: { iatMs?: number; iat?: number },
  changedAt: Date | null,
) {
  if (!changedAt) return false
  const issuedAt = token.iatMs ?? (token.iat ?? 0) * 1000
  return issuedAt < changedAt.getTime()
}
