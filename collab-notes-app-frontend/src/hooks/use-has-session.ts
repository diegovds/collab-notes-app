import { useSyncExternalStore } from 'react'
import { getSessionExpiresAt, subscribeSession } from '@/lib/session'

/**
 * Se este navegador tem sessão (a marca de validade no localStorage; os
 * tokens são cookies httpOnly que o JavaScript não vê).
 *
 * `null` enquanto não dá para saber: no servidor e na hidratação, onde não
 * há localStorage. Uma marca vencida ainda conta como sessão: o refresh
 * token (30 dias) pode renová-la, e se não puder, a primeira chamada à API
 * leva ao login com "Sua sessão expirou".
 */
export function useHasSession(): boolean | null {
  return useSyncExternalStore(
    subscribeSession,
    () => getSessionExpiresAt() !== null,
    () => null,
  )
}
