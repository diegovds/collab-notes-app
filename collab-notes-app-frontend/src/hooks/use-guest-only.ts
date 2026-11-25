import { useRouter } from 'next/navigation'
import { useEffect } from 'react'
import { useGetWorkspaces } from '@/api/generated/endpoints/workspaces/workspaces'
import { workspaceHome } from '@/lib/last-workspace'
import { useHasSession } from './use-has-session'

/**
 * Rotas só para quem não entrou (login e cadastro): com sessão, vai para o
 * início de quem está logado, o mesmo destino do login (workspaceHome).
 * Também acontece quando a pessoa entra em outra aba.
 *
 * Se a sessão já não puder ser renovada, a busca dos workspaces leva de
 * volta ao login com "Sua sessão expirou", agora sem a marca: o formulário
 * aparece.
 */
export function useGuestOnly() {
  const router = useRouter()
  const hasSession = useHasSession()
  const { data: workspaces } = useGetWorkspaces({
    query: { enabled: hasSession === true },
  })

  useEffect(() => {
    if (hasSession && workspaces) router.replace(workspaceHome(workspaces))
  }, [hasSession, workspaces, router])

  return { redirecting: hasSession === true }
}
