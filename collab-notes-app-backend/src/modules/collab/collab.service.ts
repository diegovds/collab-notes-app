import type { FastifyInstance } from 'fastify'
import { assertPageRole } from '../../lib/access.js'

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
  const { role } = await assertPageRole(pageId, userId, 'viewer')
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
