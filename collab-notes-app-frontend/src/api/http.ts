import {
  clearTokens,
  getAccessToken,
  getRefreshToken,
  setTokens,
  type Tokens,
} from '@/lib/auth-tokens'

/**
 * Mutator do Orval: toda chamada gerada em src/api/generated passa por aqui.
 * Concentra a URL base, o header Authorization, a renovação do token e o
 * formato de erro da API ({ message }).
 */

export const API_URL =
  process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3333'

/** Erro da API. `message` já vem em português do back-end. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly issues?: unknown,
  ) {
    super(message)
    this.name = 'ApiError'
  }
}

// Rotas em que um 401 significa credencial errada, não token expirado
const NO_REFRESH = ['/users/login', '/users/refresh', '/users/logout']

/**
 * Por que não há sessão:
 * - expired: havia uma, mas não pôde ser renovada (refresh token vencido ou
 *   revogado). O login mostra "Sua sessão expirou" (tela 5g).
 * - missing: nunca houve (não há refresh token). O login abre sem aviso.
 */
export type SessionLossReason = 'expired' | 'missing'

let onSessionLost: (reason: SessionLossReason) => void = () => {}

/** Registrado pelo app: o que fazer quando uma rota exige sessão e não há. */
export function setOnSessionLost(handler: (reason: SessionLossReason) => void) {
  onSessionLost = handler
}

/**
 * Rotas que não exigem sessão: nelas não há renovação nem redirecionamento
 * (criar conta com um refresh token velho no navegador não pode mandar a
 * pessoa ao login com "sessão expirada").
 */
function isPublic(url: string, method = 'GET') {
  if (NO_REFRESH.some((path) => url.startsWith(path))) return true
  if (url === '/users' && method.toUpperCase() === 'POST') return true // cadastro
  return url.startsWith('/share/') // ticket de link público
}

function loseSession(reason: SessionLossReason): never {
  if (reason === 'expired') clearTokens()
  onSessionLost(reason)
  throw new ApiError(401, 'Sessão expirada')
}

export async function http<T>(
  url: string,
  options: RequestInit = {},
): Promise<T> {
  const needsSession = !isPublic(url, options.method)

  // O token de acesso só vive em memória: ao recarregar a página ele some.
  // Renova antes de pedir, em vez de esperar um 401 (que apareceria como
  // erro no DevTools e custaria uma ida e volta a mais).
  // Sem nenhum token, nem pede: já se sabe que vai dar 401.
  if (needsSession && !getAccessToken()) {
    if (!getRefreshToken()) loseSession('missing')
    if (!(await refreshSession())) loseSession('expired')
  }

  const response = await send(url, options)

  // 401 mesmo assim: o token venceu durante o uso, ou nunca houve sessão
  if (response.status === 401 && needsSession) {
    if (!getRefreshToken()) loseSession('missing')
    if (await refreshSession()) return parse<T>(await send(url, options))
    loseSession('expired')
  }

  return parse<T>(response)
}

function send(url: string, options: RequestInit) {
  const headers = new Headers(options.headers)
  const token = getAccessToken()
  if (token) headers.set('Authorization', `Bearer ${token}`)
  if (options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json')
  }
  return fetch(`${API_URL}${url}`, { ...options, headers })
}

async function parse<T>(response: Response): Promise<T> {
  // 204 (DELETE, logout) não tem corpo
  const text = response.status === 204 ? '' : await response.text()
  const body = text ? JSON.parse(text) : undefined

  if (!response.ok) {
    throw new ApiError(
      response.status,
      body?.message ?? 'Erro inesperado',
      body?.issues,
    )
  }
  return body as T
}

let refreshing: Promise<boolean> | null = null

/**
 * Renova a sessão uma vez só, mesmo com várias requisições falhando juntas.
 *
 * O back-end faz rotação: cada refresh token vale uma vez, e reusar um já
 * usado REVOGA TODAS AS SESSÕES do usuário (detecção de roubo). Então:
 * - na mesma aba, as requisições esperam a mesma promessa;
 * - entre abas (o refresh token é compartilhado pelo localStorage), um lock
 *   do navegador põe as renovações em fila. Cada uma lê o token só dentro do
 *   lock, então sempre usa o que a aba anterior acabou de gravar.
 */
function refreshSession() {
  refreshing ??= withCrossTabLock(renewTokens).finally(() => {
    refreshing = null
  })
  return refreshing
}

async function renewTokens() {
  const refreshToken = getRefreshToken() // lido dentro do lock
  if (!refreshToken) return false

  const response = await fetch(`${API_URL}/users/refresh`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ refreshToken }),
  })
  if (!response.ok) return false
  setTokens((await response.json()) as Tokens)
  return true
}

async function withCrossTabLock(
  task: () => Promise<boolean>,
): Promise<boolean> {
  if (typeof navigator === 'undefined' || !navigator.locks) return task()
  // A lib do TS tipa como Promise<Promise<boolean>>; o await achata
  return await navigator.locks.request('collab-notes:refresh', task)
}
