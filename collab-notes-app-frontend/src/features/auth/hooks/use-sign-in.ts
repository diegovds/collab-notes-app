import { useMutation, useQueryClient } from '@tanstack/react-query'
import { postUsersLogin } from '@/api/generated/endpoints/users/users'
import {
  getGetWorkspacesQueryKey,
  getWorkspaces,
} from '@/api/generated/endpoints/workspaces/workspaces'
import { setTokens } from '@/lib/auth-tokens'
import { getLastWorkspaceId } from '@/lib/last-workspace'
import type { SignInValues } from '../schemas'

/**
 * Entra e decide para onde ir (brief, T2): o último workspace usado neste
 * navegador; se ele não existir mais (ou não houver), o primeiro da lista;
 * sem nenhum workspace, a tela de boas-vindas (T3).
 * A lista vai para o cache do TanStack Query, já pronta para a próxima tela.
 */
export function useSignIn() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (values: SignInValues) => {
      setTokens(await postUsersLogin(values))

      const workspaces = await queryClient.fetchQuery({
        queryKey: getGetWorkspacesQueryKey(),
        queryFn: () => getWorkspaces(),
      })
      const lastId = getLastWorkspaceId()
      const target =
        workspaces.find((workspace) => workspace.id === lastId) ?? workspaces[0]

      return target ? `/workspaces/${target.id}` : '/welcome'
    },
  })
}
