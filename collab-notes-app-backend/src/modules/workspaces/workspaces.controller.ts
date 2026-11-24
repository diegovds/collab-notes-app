import type { FastifyReply, FastifyRequest } from 'fastify'
import type {
  CreateWorkspaceInput,
  UpdateWorkspaceInput,
} from './workspaces.schema.js'
import * as service from './workspaces.service.js'

type WorkspaceParams = { Params: { id: string } }

export async function list(request: FastifyRequest, reply: FastifyReply) {
  const items = await service.list(request.user.sub)
  return reply.send(items)
}

export async function create(
  request: FastifyRequest<{ Body: CreateWorkspaceInput }>,
  reply: FastifyReply,
) {
  const workspace = await service.create(request.user.sub, request.body)
  return reply.status(201).send(workspace)
}

export async function update(
  request: FastifyRequest<WorkspaceParams & { Body: UpdateWorkspaceInput }>,
  reply: FastifyReply,
) {
  const workspace = await service.update(
    request.user.sub,
    request.params.id,
    request.body,
  )
  return reply.send(workspace)
}

export async function remove(
  request: FastifyRequest<WorkspaceParams>,
  reply: FastifyReply,
) {
  await service.remove(request.user.sub, request.params.id)
  return reply.status(204).send()
}
