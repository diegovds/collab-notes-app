import type { FastifyReply, FastifyRequest } from 'fastify'
import type {
  CreateUserInput,
  DeleteUserInput,
  LoginInput,
  RefreshTokenInput,
  UpdateUserInput,
} from './users.schema.js'
import * as service from './users.service.js'

export async function login(
  request: FastifyRequest<{ Body: LoginInput }>,
  reply: FastifyReply,
) {
  const result = await service.login(request.server, request.body)
  return reply.send(result)
}

export async function refresh(
  request: FastifyRequest<{ Body: RefreshTokenInput }>,
  reply: FastifyReply,
) {
  const result = await service.refresh(
    request.server,
    request.body.refreshToken,
  )
  return reply.send(result)
}

export async function logout(
  request: FastifyRequest<{ Body: RefreshTokenInput }>,
  reply: FastifyReply,
) {
  await service.logout(request.body.refreshToken)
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
  return reply.status(204).send()
}
