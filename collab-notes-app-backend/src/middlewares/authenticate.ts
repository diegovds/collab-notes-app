import type { FastifyReply, FastifyRequest } from 'fastify'
import { userExists } from '../modules/users/users.repository.js'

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
  // outro dispositivo, ou o banco foi resetado pelo seed). Sem esta checagem,
  // ele valeria até vencer (15 min): o perfil daria 404 e o resto agiria em
  // nome de um usuário que não existe. Com 401, o front tenta renovar, não
  // consegue (os refresh tokens foram junto) e manda para o login.
  if (!(await userExists(request.user.sub))) {
    return reply.status(401).send({ message: 'Token inválido ou ausente' })
  }
}
