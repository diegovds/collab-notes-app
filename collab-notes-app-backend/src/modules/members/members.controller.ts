import type { FastifyReply, FastifyRequest } from 'fastify'
import type { AddMemberInput, UpdateMemberInput } from './members.schema.js'
import * as service from './members.service.js'

type WorkspaceParams = { Params: { workspaceId: string } }
type MemberParams = { Params: { workspaceId: string; userId: string } }

export async function list(
  request: FastifyRequest<WorkspaceParams>,
  reply: FastifyReply,
) {
  const items = await service.list(request.user.sub, request.params.workspaceId)
  return reply.send(items)
}

export async function add(
  request: FastifyRequest<WorkspaceParams & { Body: AddMemberInput }>,
  reply: FastifyReply,
) {
  const member = await service.add(
    request.user.sub,
    request.params.workspaceId,
    request.body,
  )
  return reply.status(201).send(member)
}

export async function updateRole(
  request: FastifyRequest<MemberParams & { Body: UpdateMemberInput }>,
  reply: FastifyReply,
) {
  const member = await service.updateRole(
    request.user.sub,
    request.params.workspaceId,
    request.params.userId,
    request.body,
  )
  return reply.send(member)
}

export async function remove(
  request: FastifyRequest<MemberParams>,
  reply: FastifyReply,
) {
  await service.remove(
    request.user.sub,
    request.params.workspaceId,
    request.params.userId,
  )
  return reply.status(204).send()
}
