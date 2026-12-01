import {
  clearSession,
  getSessionExpiresAt,
  recentSessionEndReason,
  type SessionEndReason,
  setSessionExpiresAt,
} from '@/lib/session'

/**
 * Mutator do Orval: toda chamada gerada em src/api/generated passa por aqui.
 * Concentra a URL base, o envio dos cookies de sessão, a renovação do token
 * e o formato de erro da API ({ message }).
 *
 * Os tokens são cookies httpOnly do back-end: este código não os lê nem os
 * envia à mão; `credentials: 'include'` faz o navegador mandá-los.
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

// Renova um pouco antes de vencer, para a requisição não chegar com o
// token vencendo no caminho
const RENEW_BEFORE_MS = 30_000

/**
 * Por que não há sessão:
 * - expired: havia uma, mas não pôde ser renovada (refresh token vencido ou
 *   revogado). O login mostra "Sua sessão expirou" (tela 5g).
 * - pwchanged: a senha foi trocada em outro dispositivo (o back-end revoga
 *   todas as sessões e diz o motivo no 401 do refresh). O login mostra
 *   "Senha alterada. Entre de novo."
 * - deleted: a conta foi excluída em outra aba (ver abaixo).
 * - missing: nunca houve, ou a pessoa saiu. O login abre sem aviso.
 *
 * Se outra aba deste navegador acabou de encerrar a sessão com um motivo
 * (trocar a senha, excluir a conta), vale o motivo dela: aqui só se vê o
 * 401 sem cookie, que pareceria sessão vencida.
 */
export type SessionLossReason = 'expired' | 'missing' | SessionEndReason

let onSessionLost: (reason: SessionLossReason) => void = () => {}

/** Registrado pelo app: o que fazer quando uma rota exige sessão e não há. */
export function setOnSessionLost(handler: (reason: SessionLossReason) => void) {
  onSessionLost = handler
}

// Rotas em que um 401 significa credencial errada, não sessão vencida
const NO_REFRESH = ['/users/login', '/users/refresh', '/users/logout']

/**
 * Rotas que não exigem sessão: nelas não há renovação nem redirecionamento
 * (criar conta não pode mandar a pessoa ao login com "sessão expirada").
 */
function isPublic(url: string, method = 'GET') {
  if (NO_REFRESH.some((path) => url.startsWith(path))) return true
  if (url === '/users' && method.toUpperCase() === 'POST') return true // cadastro
  return url.startsWith('/share/') // ticket de link público
}

// A sessão foi encerrada de propósito neste navegador (Sair, trocar a
// senha, excluir a conta): quem encerrou já está navegando para onde deve
// (às vezes com um aviso, como "?reason=deleted"). Buscas que ainda rodam
// na tela que está saindo não podem redirecionar por cima disso
let endedOnPurpose = false

/** Chamado por quem encerra a sessão de propósito (useEndSession). */
export function sessionEndedOnPurpose() {
  endedOnPurpose = true
}

function loseSession(reason: SessionLossReason): never {
  clearSession()
  if (!endedOnPurpose) onSessionLost(recentSessionEndReason() ?? reason)
  throw new ApiError(401, 'Sessão expirada')
}

export async function http<T>(
  url: string,
  options: RequestInit = {},
): Promise<T> {
  const needsSession = !isPublic(url, options.method)

  if (needsSession) {
    const expiresAt = getSessionExpiresAt()
    // Entrou de novo: volta a valer o redirecionamento normal
    if (expiresAt !== null) endedOnPurpose = false
    // Sem sessão nenhuma: nem pede, já se sabe que daria 401
    if (expiresAt === null) loseSession('missing')
    // Acesso vencido (ou quase): renova antes, em vez de esperar um 401
    if (Date.now() >= expiresAt - RENEW_BEFORE_MS) {
      const renewed = await refreshSession()
      if (renewed !== 'ok') loseSession(renewed)
    }
  }

  const response = await send(url, options)

  // 401 mesmo assim (ex.: sessão revogada em outro dispositivo): tenta uma
  // renovação; se não der, a sessão acabou
  if (response.status === 401 && needsSession) {
    const renewed = await refreshSession()
    if (renewed === 'ok') return parse<T>(await send(url, options))
    loseSession(renewed)
  }

  return parse<T>(response)
}

function send(url: string, options: RequestInit) {
  const headers = new Headers(options.headers)
  if (options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json')
  }
  return fetch(`${API_URL}${url}`, {
    ...options,
    headers,
    credentials: 'include', // envia e recebe os cookies de sessão
  })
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

/** Renovou, ou por que não deu */
type RenewResult = 'ok' | 'expired' | 'pwchanged'

let refreshing: Promise<RenewResult> | null = null

/**
 * Renova a sessão uma vez só, mesmo com várias requisições pedindo juntas.
 *
 * O back-end faz rotação: cada refresh token vale uma vez, e reusar um já
 * usado REVOGA TODAS AS SESSÕES do usuário (detecção de roubo). O cookie de
 * refresh é o mesmo em todas as abas, então:
 * - na mesma aba, as requisições esperam a mesma promessa;
 * - entre abas, um lock do navegador põe as renovações em fila, e quem chega
 *   depois vê que outra aba já renovou (a validade gravada mudou) e não
 *   renova de novo: o cookie novo já vale para todas.
 */
function refreshSession() {
  const seenExpiresAt = getSessionExpiresAt()
  refreshing ??= withCrossTabLock(() => renew(seenExpiresAt)).finally(() => {
    refreshing = null
  })
  return refreshing
}

async function renew(seenExpiresAt: number | null) {
  const current = getSessionExpiresAt()
  // Outra aba renovou enquanto esta esperava o lock
  if (
    current !== null &&
    current !== seenExpiresAt &&
    Date.now() < current - RENEW_BEFORE_MS
  ) {
    return 'ok'
  }

  const response = await fetch(`${API_URL}/users/refresh`, {
    method: 'POST',
    credentials: 'include',
  })
  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as {
      reason?: string
    } | null
    return body?.reason === 'password_changed' ? 'pwchanged' : 'expired'
  }
  const { expiresAt } = (await response.json()) as { expiresAt: string }
  setSessionExpiresAt(expiresAt)
  return 'ok'
}

async function withCrossTabLock(
  task: () => Promise<RenewResult>,
): Promise<RenewResult> {
  if (typeof navigator === 'undefined' || !navigator.locks) return task()
  // A lib do TS tipa como Promise<Promise<RenewResult>>; o await achata
  return await navigator.locks.request('collab-notes:refresh', task)
}
