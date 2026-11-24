import type { WebSocket } from 'ws'

/**
 * Fora do documento: canal de eventos por workspace. O conteúdo das páginas
 * já é sincronizado pelo collab (Yjs); aqui vão as mudanças que aparecem na
 * barra lateral e nos modais: árvore de páginas, membros e o workspace.
 *
 * Os eventos são publicados depois do commit, por quem fez a mudança
 * (services). Uma instância só no MVP: as conexões ficam em memória.
 *
 * O front deve abrir o canal ANTES de buscar a árvore: assim nenhuma mudança
 * feita entre a busca e a conexão se perde (no máximo chega repetida, e os
 * eventos são idempotentes: trazem o estado final, não a diferença).
 */

type Page = { id: string; [key: string]: unknown }
type Member = { userId: string; [key: string]: unknown }

export type WorkspaceEvent = { actorId: string } & (
  | { type: 'page.created'; page: Page }
  | { type: 'page.updated'; page: Page }
  | { type: 'pages.archived'; pageIds: string[] }
  | { type: 'pages.restored'; pages: Page[] }
  | { type: 'member.added'; member: Member }
  | { type: 'member.updated'; member: Member }
  | { type: 'member.removed'; userId: string }
  | { type: 'workspace.updated'; workspace: { id: string; name: string } }
)

const PING_INTERVAL_MS = 30_000

// workspaceId → conexões (socket → id do usuário)
const subscribers = new Map<string, Map<WebSocket, string>>()

export function subscribe(
  workspaceId: string,
  socket: WebSocket,
  userId: string,
) {
  let sockets = subscribers.get(workspaceId)
  if (!sockets) {
    sockets = new Map()
    subscribers.set(workspaceId, sockets)
  }
  sockets.set(socket, userId)

  // Detecta conexões mortas, como no collab
  let alive = true
  socket.on('pong', () => {
    alive = true
  })
  const ping = setInterval(() => {
    if (!alive) return socket.terminate()
    alive = false
    socket.ping()
  }, PING_INTERVAL_MS)

  socket.on('close', () => {
    clearInterval(ping)
    unsubscribe(workspaceId, socket)
  })
}

function unsubscribe(workspaceId: string, socket: WebSocket) {
  const sockets = subscribers.get(workspaceId)
  if (!sockets) return
  sockets.delete(socket)
  if (sockets.size === 0) subscribers.delete(workspaceId)
}

export function publish(workspaceId: string, event: WorkspaceEvent) {
  const sockets = subscribers.get(workspaceId)
  if (!sockets) return
  const message = JSON.stringify(event)
  for (const socket of sockets.keys()) {
    if (socket.readyState === socket.OPEN) socket.send(message)
  }
}

/** Fecha as conexões de um usuário num workspace (ou em todos, com null). */
export function disconnectUser(
  userId: string,
  workspaceId: string | null,
  code: number,
  reason: string,
) {
  for (const [id, sockets] of subscribers) {
    if (workspaceId && id !== workspaceId) continue
    for (const [socket, subscriber] of sockets) {
      if (subscriber !== userId) continue
      unsubscribe(id, socket)
      socket.close(code, reason)
    }
  }
}

export function closeWorkspace(
  workspaceId: string,
  code: number,
  reason: string,
) {
  const sockets = subscribers.get(workspaceId)
  if (!sockets) return
  subscribers.delete(workspaceId)
  for (const socket of sockets.keys()) socket.close(code, reason)
}

export function openWorkspaceIds() {
  return [...subscribers.keys()]
}

/** Desligamento do servidor. */
export function closeAll() {
  for (const id of openWorkspaceIds()) closeWorkspace(id, 1001, 'shutdown')
}
