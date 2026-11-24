import type { FastifyReply, FastifyRequest } from 'fastify'
import type { CreatePageInput, UpdatePageInput } from './pages.schema.js'
import * as service from './pages.service.js'

type WorkspaceParams = { Params: { workspaceId: string } }
type PageParams = { Params: { id: string } }

export async function list(
  request: FastifyRequest<WorkspaceParams>,
  reply: FastifyReply,
) {
  const items = await service.list(request.user.sub, request.params.workspaceId)
  return reply.send(items)
}

export async function listArchived(
  request: FastifyRequest<WorkspaceParams>,
  reply: FastifyReply,
) {
  const items = await service.listArchived(
    request.user.sub,
    request.params.workspaceId,
  )
  return reply.send(items)
}

export async function restore(
  request: FastifyRequest<PageParams>,
  reply: FastifyReply,
) {
  const page = await service.restore(request.user.sub, request.params.id)
  return reply.send(page)
}

export async function getById(
  request: FastifyRequest<PageParams>,
  reply: FastifyReply,
) {
  const page = await service.getById(request.user.sub, request.params.id)
  return reply.send(page)
}

export async function create(
  request: FastifyRequest<WorkspaceParams & { Body: CreatePageInput }>,
  reply: FastifyReply,
) {
  const page = await service.create(
    request.user.sub,
    request.params.workspaceId,
    request.body,
  )
  return reply.status(201).send(page)
}

export async function update(
  request: FastifyRequest<PageParams & { Body: UpdatePageInput }>,
  reply: FastifyReply,
) {
  const page = await service.update(
    request.user.sub,
    request.params.id,
    request.body,
  )
  return reply.send(page)
}

export async function archive(
  request: FastifyRequest<PageParams>,
  reply: FastifyReply,
) {
  await service.archive(request.user.sub, request.params.id)
  return reply.status(204).send()
}
