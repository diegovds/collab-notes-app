import type { FastifyReply, FastifyRequest } from 'fastify'
import type { CreateShareLinkInput } from './share-links.schema.js'
import * as service from './share-links.service.js'

type IdParams = { Params: { id: string } }
type TokenParams = { Params: { token: string } }

export async function create(
  request: FastifyRequest<IdParams & { Body: CreateShareLinkInput }>,
  reply: FastifyReply,
) {
  const link = await service.create(
    request.user.sub,
    request.params.id,
    request.body,
  )
  return reply.status(201).send(link)
}

export async function list(
  request: FastifyRequest<IdParams>,
  reply: FastifyReply,
) {
  const links = await service.list(request.user.sub, request.params.id)
  return reply.send(links)
}

export async function remove(
  request: FastifyRequest<IdParams>,
  reply: FastifyReply,
) {
  await service.remove(request.user.sub, request.params.id)
  return reply.status(204).send()
}

export async function issueTicket(
  request: FastifyRequest<TokenParams>,
  reply: FastifyReply,
) {
  const result = await service.issueTicket(request.server, request.params.token)
  return reply.send(result)
}
