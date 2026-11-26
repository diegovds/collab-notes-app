import { useQueryClient } from '@tanstack/react-query'
import { useRouter } from 'next/navigation'
import { useCallback } from 'react'
import { getGetWorkspacesQueryKey } from '@/api/generated/endpoints/workspaces/workspaces'

/**
 * O "Voltar" do cartão de perda de acesso: vai para o início de quem está
 * logado (a landing leva ao último workspace ainda acessível, ou à
 * boas-vindas). A lista de workspaces em cache é descartada antes: ela
 * ainda tem o workspace perdido, e o início voltaria para ele.
 */
export function useLeaveLostPage() {
  const queryClient = useQueryClient()
  const router = useRouter()

  return useCallback(() => {
    queryClient.removeQueries({ queryKey: getGetWorkspacesQueryKey() })
    router.replace('/')
  }, [queryClient, router])
}
