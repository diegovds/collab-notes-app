/**
 * Sessão no navegador.
 *
 * Os tokens ficam em cookies httpOnly gravados pelo back-end (cn_access e
 * cn_refresh): este código nunca os vê, e o navegador os envia sozinho
 * (credentials: 'include' no mutator). Aqui fica só QUANDO o token de acesso
 * vence, que o back-end devolve em `expiresAt` e não é segredo. Serve para:
 * - saber se há sessão (sem a marca, a pessoa nunca entrou ou já saiu);
 * - renovar antes de vencer, sem esperar um 401.
 * Fica no localStorage para valer em todas as abas, como os cookies.
 */

const KEY = 'collab-notes:session-expires-at'

/**
 * Por que a sessão foi encerrada de propósito neste navegador, para as
 * OUTRAS abas mostrarem o mesmo aviso no login (elas só veem a marca de
 * sessão sumir, ou levam um 401 sem cookie, e não teriam como saber):
 * - pwchanged: trocou a senha;
 * - deleted: excluiu a conta.
 * Vale por pouco tempo: só serve para as abas abertas naquele momento.
 */
export type SessionEndReason = 'pwchanged' | 'deleted'

const END_KEY = 'collab-notes:session-ended'
const END_FRESH_MS = 30_000

export function getSessionExpiresAt(): number | null {
  try {
    const value = localStorage.getItem(KEY)
    return value ? Number(value) : null
  } catch {
    return null // modo privado, storage bloqueado ou renderização no servidor
  }
}

export function setSessionExpiresAt(expiresAt: string) {
  try {
    localStorage.removeItem(END_KEY) // entrou de novo: o motivo já passou
    localStorage.setItem(KEY, String(new Date(expiresAt).getTime()))
  } catch {}
}

/**
 * Some a marca de sessão. Com `reason`, grava antes o motivo para as outras
 * abas (o evento `storage` delas chega depois, já com o motivo lá).
 */
export function clearSession(reason?: SessionEndReason) {
  try {
    if (reason) {
      localStorage.setItem(END_KEY, JSON.stringify({ reason, at: Date.now() }))
    }
    localStorage.removeItem(KEY)
  } catch {}
}

/** O motivo gravado por outra aba há pouco (ou por esta), se houver. */
export function recentSessionEndReason(): SessionEndReason | null {
  try {
    const value = localStorage.getItem(END_KEY)
    if (!value) return null
    const { reason, at } = JSON.parse(value) as {
      reason: SessionEndReason
      at: number
    }
    return Date.now() - at < END_FRESH_MS ? reason : null
  } catch {
    return null
  }
}

/**
 * Avisa quando a sessão começa ou acaba em OUTRA aba (evento `storage`).
 * Mudanças nesta aba não avisam de propósito: quem entra, sai ou perde a
 * sessão aqui já navega por conta própria (login, Sair, setOnSessionLost),
 * e um guard reagindo junto disputaria a navegação (ex.: mandaria a
 * /sign-in sem o aviso de sessão expirada).
 */
export function subscribeSession(onChange: () => void) {
  const onStorage = (event: StorageEvent) => {
    if (event.key === KEY || event.key === null) onChange()
  }
  window.addEventListener('storage', onStorage)
  return () => window.removeEventListener('storage', onStorage)
}
