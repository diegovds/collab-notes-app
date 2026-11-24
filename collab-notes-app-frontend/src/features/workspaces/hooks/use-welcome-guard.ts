import { useRouter } from 'next/navigation'
import { useEffect } from 'react'
import { useGetWorkspaces } from '@/api/generated/endpoints/workspaces/workspaces'
import { workspaceHome } from '@/lib/last-workspace'

/**
 * A boas-vindas (T3) é só para quem ainda não tem workspace. Quem já tem
 * (entrou por link antigo, foi adicionado por alguém) vai para o início do
 * último usado ou do primeiro da lista.
 */
export function useWelcomeGuard() {
  const router = useRouter()
  const { data: workspaces } = useGetWorkspaces()
  const hasWorkspaces = (workspaces?.length ?? 0) > 0

  // Navegar é sincronizar com algo de fora do React: efeito, não render
  useEffect(() => {
    if (workspaces && hasWorkspaces) router.replace(workspaceHome(workspaces))
  }, [workspaces, hasWorkspaces, router])

  return { redirecting: hasWorkspaces }
}
