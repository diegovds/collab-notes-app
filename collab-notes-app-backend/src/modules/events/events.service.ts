import { eq, inArray } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import { db } from '../../db/client.js'
import { workspaces } from '../../db/schema/index.js'
import { assertWorkspaceRole, getMemberRole } from '../../lib/access.js'
import * as hub from './events.hub.js'

export const TICKET_TTL_SECONDS = 60

type EventsTicket = { sub: string; typ: 'events'; workspaceId: string }

// Mesmo modelo do collab: o navegador não manda Authorization no WebSocket,
// então um ticket curto vai na query string
export async function issueTicket(
  app: FastifyInstance,
  userId: string,
  workspaceId: string,
) {
  await assertWorkspaceRole(workspaceId, userId, 'viewer')
  return app.jwt.sign(
    { sub: userId, typ: 'events', workspaceId },
    { expiresIn: `${TICKET_TTL_SECONDS}s` },
  )
}

export function verifyTicket(
  app: FastifyInstance,
  ticket: string,
  workspaceId: string,
): EventsTicket | null {
  try {
    const payload = app.jwt.verify<EventsTicket>(ticket)
    if (payload.typ !== 'events' || payload.workspaceId !== workspaceId) {
      return null
    }
    return payload
  } catch {
    return null
  }
}

/** Ao conectar: o workspace existe e a pessoa ainda é membro? */
export async function currentAccess(userId: string, workspaceId: string) {
  const [workspace] = await db
    .select({ id: workspaces.id })
    .from(workspaces)
    .where(eq(workspaces.id, workspaceId))
  if (!workspace) return 'deleted' as const
  return (await getMemberRole(workspaceId, userId)) ? 'ok' : 'forbidden'
}

/**
 * Fecha os canais de workspaces que não existem mais (excluídos, ou levados
 * junto com a conta do dono). Só olha os canais abertos.
 */
export async function closeDeletedWorkspaces() {
  const open = hub.openWorkspaceIds()
  if (open.length === 0) return
  const rows = await db
    .select({ id: workspaces.id })
    .from(workspaces)
    .where(inArray(workspaces.id, open))
  const existing = new Set(rows.map((row) => row.id))
  for (const id of open) {
    if (!existing.has(id)) hub.closeWorkspace(id, 4404, 'workspace deleted')
  }
}
