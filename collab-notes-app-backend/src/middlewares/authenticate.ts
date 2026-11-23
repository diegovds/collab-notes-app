import type { FastifyReply, FastifyRequest } from 'fastify'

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
}
