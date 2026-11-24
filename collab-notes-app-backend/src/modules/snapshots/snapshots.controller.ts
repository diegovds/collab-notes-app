import type { FastifyReply, FastifyRequest } from 'fastify'
import * as service from './snapshots.service.js'

type PageParams = { Params: { id: string } }
type SnapshotParams = { Params: { id: string; snapshotId: string } }

export async function list(
  request: FastifyRequest<PageParams>,
  reply: FastifyReply,
) {
  const items = await service.list(request.user.sub, request.params.id)
  return reply.send(items)
}

export async function restore(
  request: FastifyRequest<SnapshotParams>,
  reply: FastifyReply,
) {
  const page = await service.restore(
    request.user.sub,
    request.params.id,
    request.params.snapshotId,
  )
  return reply.status(201).send(page)
}
