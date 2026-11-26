import { useEffect } from 'react'
import { claimOfflinePages } from '@/lib/offline-pages'
import { useCurrentUser } from './use-current-user'

/**
 * Assim que se sabe quem está logado, os dados offline guardados de outra
 * pessoa (a sessão dela venceu e outra entrou no mesmo navegador) são
 * apagados, sem esperar alguém abrir uma página. Usado nas telas de
 * entrada do app (barra lateral do workspace e boas-vindas).
 */
export function useClaimOfflinePages() {
  const { user } = useCurrentUser()
  const userId = user?.id

  // localStorage e IndexedDB são APIs do navegador: efeito
  useEffect(() => {
    if (userId) void claimOfflinePages(userId)
  }, [userId])
}
