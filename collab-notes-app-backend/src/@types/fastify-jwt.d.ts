import '@fastify/jwt'

type AccessTokenPayload = {
  sub: string
  typ: 'access'
}

type CollabTicketPayload = {
  sub: string // id do usuário, ou "share:<id do link>"
  typ: 'collab'
  pageId: string
  role: 'owner' | 'editor' | 'viewer'
}

// Fora do documento: canal de eventos do workspace (módulo events)
type EventsTicketPayload = {
  sub: string
  typ: 'events'
  workspaceId: string
}

declare module '@fastify/jwt' {
  interface FastifyJWT {
    payload: AccessTokenPayload | CollabTicketPayload | EventsTicketPayload
    user: AccessTokenPayload
  }
}
