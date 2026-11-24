import type { FastifyInstance } from 'fastify'
import { assertPageRole } from '../../lib/access.js'
import { AppError } from '../../lib/app-error.js'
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
  return signTicket(app, userId, pageId, role)
}

/** sub é o id do usuário ou "share:<id do link>" (share-links). */
export function signTicket(
  app: FastifyInstance,
  sub: string,
  pageId: string,
  role: CollabRole,
) {
  return app.jwt.sign(
    { sub, typ: 'collab', pageId, role },
    { expiresIn: `${TICKET_TTL_SECONDS}s` },
  )
}

/**
 * Fora do documento: papel atual do usuário na página, lido do banco ao
 * conectar. O ticket vale 60 s; nesse meio-tempo a pessoa pode ter sido
 * removida ou mudado de papel. null = não tem mais acesso.
 */
export async function currentMemberRole(userId: string, pageId: string) {
  try {
    const { role } = await assertPageRole(pageId, userId, 'viewer')
    return role
  } catch (error) {
    if (error instanceof AppError) return null
    throw error
  }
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
