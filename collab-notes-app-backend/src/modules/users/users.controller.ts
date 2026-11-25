import type { FastifyReply, FastifyRequest } from 'fastify'
import {
  clearAuthCookies,
  REFRESH_COOKIE,
  setAuthCookies,
} from '../../lib/auth-cookies.js'
import type {
  CreateUserInput,
  DeleteUserInput,
  LoginInput,
  UpdateUserInput,
} from './users.schema.js'
import * as service from './users.service.js'

// Fora do documento: os tokens vão em cookies httpOnly; o corpo leva só a
// validade do token de acesso (ver lib/auth-cookies.ts)
export async function login(
  request: FastifyRequest<{ Body: LoginInput }>,
  reply: FastifyReply,
) {
  const { expiresAt, ...tokens } = await service.login(
    request.server,
    request.body,
  )
  setAuthCookies(reply, tokens)
  return reply.send({ expiresAt })
}

export async function refresh(request: FastifyRequest, reply: FastifyReply) {
  try {
    const { expiresAt, ...tokens } = await service.refresh(
      request.server,
      request.cookies[REFRESH_COOKIE],
    )
    setAuthCookies(reply, tokens)
    return reply.send({ expiresAt })
  } catch (error) {
    // Sessão que não renova: apaga os cookies velhos junto com o 401
    clearAuthCookies(reply)
    throw error
  }
}

export async function logout(request: FastifyRequest, reply: FastifyReply) {
  await service.logout(request.cookies[REFRESH_COOKIE])
  clearAuthCookies(reply)
  return reply.status(204).send()
}

export async function createUser(
  request: FastifyRequest<{ Body: CreateUserInput }>,
  reply: FastifyReply,
) {
  const user = await service.createUser(request.body)
  return reply.status(201).send(user)
}

export async function getUserById(
  request: FastifyRequest,
  reply: FastifyReply,
) {
  const user = await service.getUserById(request.user.sub)
  return reply.send(user)
}

export async function updateUser(
  request: FastifyRequest<{ Body: UpdateUserInput }>,
  reply: FastifyReply,
) {
  const user = await service.updateUser(request.user.sub, request.body)
  // Trocar a senha revoga todas as sessões, inclusive esta: apaga os cookies
  if (request.body.newPassword) clearAuthCookies(reply)
  return reply.send(user)
}

export async function deletionCheck(
  request: FastifyRequest,
  reply: FastifyReply,
) {
  const result = await service.deletionCheck(request.user.sub)
  return reply.send(result)
}

export async function deleteUser(
  request: FastifyRequest<{ Body: DeleteUserInput }>,
  reply: FastifyReply,
) {
  await service.deleteUser(request.user.sub, request.body?.transfers ?? [])
  clearAuthCookies(reply)
  return reply.status(204).send()
}
