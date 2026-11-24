import type { FastifyInstance } from 'fastify'
import { assertPageRole } from '../../lib/access.js'
import { findPageStatus } from './collab.persistence.js'

export const TICKET_TTL_SECONDS = 60

export type CollabRole = 'owner' | 'editor' | 'viewer'

type CollabTicket = {
  sub: string
  typ: 'collab'
  pageId: string
  role: CollabRole
}

export async function issueTicket(
  app: FastifyInstance,
  userId: string,
  pageId: string,
) {
  const { role: memberRole } = await assertPageRole(pageId, userId, 'viewer')
  // Fora do documento: página arquivada abre só para leitura. O servidor
  // também bloqueia (SharedDoc.readOnly); aqui é para o front saber.
  const status = await findPageStatus(pageId)
  const role: CollabRole = status?.archived ? 'viewer' : memberRole
  return app.jwt.sign(
    { sub: userId, typ: 'collab', pageId, role },
    { expiresIn: `${TICKET_TTL_SECONDS}s` },
  )
}

export function verifyTicket(
  app: FastifyInstance,
  ticket: string,
  pageId: string,
): CollabTicket | null {
  try {
    const payload = app.jwt.verify<CollabTicket>(ticket)
    if (payload.typ !== 'collab' || payload.pageId !== pageId) return null
    return payload
  } catch {
    return null
  }
}
