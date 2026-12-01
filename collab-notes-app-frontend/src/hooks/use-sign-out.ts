import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useRouter } from 'next/navigation'
import { useCallback, useState } from 'react'
import { postUsersLogout } from '@/api/generated/endpoints/users/users'
import { sessionEndedOnPurpose } from '@/api/http'
import { clearOfflinePages, hasPendingPages } from '@/lib/offline-pages'
import { signInPath } from '@/lib/routes'
import { clearSession, type SessionEndReason } from '@/lib/session'
import { useCurrentUser } from './use-current-user'

/**
 * Sair deste dispositivo: o back-end revoga o refresh token e apaga os
 * cookies de sessão; aqui some a marca de sessão, o cache e as páginas
 * guardadas para uso offline (num computador compartilhado, o conteúdo não
 * fica para trás), e volta ao login. Sai mesmo se a chamada falhar (sem
 * rede): para a pessoa, o importante é sair daqui.
 */
export function useSignOut() {
  const endSession = useEndSession()

  return useMutation({
    mutationFn: () => postUsersLogout().catch(() => null),
    onSettled: () => endSession({ clearOffline: true }),
  })
}

/**
 * A sessão acabou neste navegador (o back-end já apagou os cookies): some a
 * marca de sessão e o cache, e vai ao login, com o aviso de `reason` (que
 * as outras abas abertas também mostram). Sair e excluir a conta apagam
 * também as páginas guardadas para uso offline; trocar a senha não (é a
 * mesma pessoa, que entra de novo e sincroniza).
 */
export function useEndSession() {
  const queryClient = useQueryClient()
  const router = useRouter()

  return useCallback(
    ({
      reason,
      clearOffline,
    }: {
      reason?: SessionEndReason
      clearOffline: boolean
    }) => {
      // Buscas da tela que está saindo não redirecionam por cima do login
      sessionEndedOnPurpose()
      clearSession(reason)
      queryClient.clear()
      router.replace(signInPath(reason))
      // Depois de sair da página: um banco ainda aberto por ela é apagado
      // assim que a página fecha a conexão
      if (clearOffline) void clearOfflinePages()
    },
    [queryClient, router],
  )
}

/**
 * O botão Sair com o aviso: se houver edições feitas sem conexão que ainda
 * não chegaram ao servidor, pergunta antes (elas seriam apagadas); senão,
 * sai direto.
 */
export function useSignOutFlow() {
  const signOut = useSignOut()
  const { user } = useCurrentUser()
  const [confirming, setConfirming] = useState(false)

  return {
    request: () => {
      // Só as pendências de quem sai; sair apaga tudo de qualquer forma
      if (hasPendingPages(user?.id)) setConfirming(true)
      else signOut.mutate()
    },
    confirming,
    confirm: () => {
      setConfirming(false)
      signOut.mutate()
    },
    cancel: () => setConfirming(false),
    isPending: signOut.isPending,
  }
}
