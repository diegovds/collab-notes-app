import { useMutation, useQueryClient } from '@tanstack/react-query'
import { postUsersLogin } from '@/api/generated/endpoints/users/users'
import {
  getGetWorkspacesQueryKey,
  getWorkspaces,
} from '@/api/generated/endpoints/workspaces/workspaces'
import { setTokens } from '@/lib/auth-tokens'
import { workspaceHome } from '@/lib/last-workspace'
import type { SignInValues } from '../schemas'

/**
 * Entra e devolve para onde ir (workspaceHome). A lista de workspaces vai
 * para o cache do TanStack Query, já pronta para a próxima tela.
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
      return workspaceHome(workspaces)
    },
  })
}
