import '@fastify/jwt'

type AccessTokenPayload = {
  sub: string
  typ: 'access'
  /**
   * Quando foi emitido, em milissegundos (o `iat` do JWT é em segundos):
   * compara com a troca de senha sem a brecha de até 1 s. Tokens antigos,
   * sem ele, usam o `iat`.
   */
  iatMs?: number
  /** Preenchido pelo @fastify/jwt ao assinar (segundos) */
  iat?: number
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
