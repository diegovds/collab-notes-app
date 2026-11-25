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
    localStorage.setItem(KEY, String(new Date(expiresAt).getTime()))
  } catch {}
}

export function clearSession() {
  try {
    localStorage.removeItem(KEY)
  } catch {}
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
