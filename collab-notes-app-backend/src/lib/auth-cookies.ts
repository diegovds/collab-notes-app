import type { CookieSerializeOptions } from '@fastify/cookie'
import type { FastifyReply } from 'fastify'
import { env } from '../config/env.js'

/**
 * Fora do documento: os dois tokens vivem em cookies httpOnly gravados aqui,
 * nunca no corpo da resposta. O JavaScript do front não lê nenhum dos dois
 * (XSS não tem o que roubar); o navegador os envia sozinho.
 *
 * - cn_access: o JWT de acesso (15 min), enviado em toda rota (path /).
 * - cn_refresh: o refresh token opaco (30 dias), só em /users (refresh,
 *   logout e as rotas de conta), nunca nas demais.
 *
 * CSRF: SameSite=Lax faz o navegador não enviar os cookies em requisições
 * de outros sites que não sejam navegação GET de primeiro nível; as rotas de
 * escrita não são GET. Em produção, front e API precisam ser do mesmo site
 * (ex.: app.com e api.app.com), senão os cookies viram de terceiros.
 */
export const ACCESS_COOKIE = 'cn_access'
export const REFRESH_COOKIE = 'cn_refresh'

export const ACCESS_TOKEN_TTL_SECONDS = 15 * 60
export const REFRESH_TOKEN_TTL_SECONDS = 30 * 24 * 60 * 60

const base: CookieSerializeOptions = {
  httpOnly: true,
  sameSite: 'lax',
  secure: env.NODE_ENV === 'production',
}

const ACCESS_PATH = '/'
const REFRESH_PATH = '/users'

export function setAuthCookies(
  reply: FastifyReply,
  tokens: { token: string; refreshToken: string },
) {
  reply.setCookie(ACCESS_COOKIE, tokens.token, {
    ...base,
    path: ACCESS_PATH,
    maxAge: ACCESS_TOKEN_TTL_SECONDS,
  })
  reply.setCookie(REFRESH_COOKIE, tokens.refreshToken, {
    ...base,
    path: REFRESH_PATH,
    maxAge: REFRESH_TOKEN_TTL_SECONDS,
  })
}

export function clearAuthCookies(reply: FastifyReply) {
  reply.clearCookie(ACCESS_COOKIE, { ...base, path: ACCESS_PATH })
  reply.clearCookie(REFRESH_COOKIE, { ...base, path: REFRESH_PATH })
}
