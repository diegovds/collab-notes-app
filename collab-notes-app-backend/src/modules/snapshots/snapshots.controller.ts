import type { FastifyReply, FastifyRequest } from 'fastify'
import type { ListSnapshotsQuery } from './snapshots.schema.js'
import * as service from './snapshots.service.js'

type PageParams = { Params: { id: string } }
type SnapshotParams = { Params: { id: string; snapshotId: string } }

export async function list(
  request: FastifyRequest<PageParams & { Querystring: ListSnapshotsQuery }>,
  reply: FastifyReply,
) {
  const result = await service.list(
    request.user.sub,
    request.params.id,
    request.query,
  )
  return reply.send(result)
}

export async function getById(
  request: FastifyRequest<SnapshotParams>,
  reply: FastifyReply,
) {
  const snapshot = await service.getById(
    request.user.sub,
    request.params.id,
    request.params.snapshotId,
  )
  return reply.send(snapshot)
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
