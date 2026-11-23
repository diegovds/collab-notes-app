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

declare module '@fastify/jwt' {
  interface FastifyJWT {
    payload: AccessTokenPayload | CollabTicketPayload
    user: AccessTokenPayload
  }
}
