import { useMutation, useQueryClient } from '@tanstack/react-query'
import {
  getGetWorkspacesQueryKey,
  postWorkspaces,
} from '@/api/generated/endpoints/workspaces/workspaces'
import type { GetWorkspaces200Item } from '@/api/generated/model'
import { setLastWorkspaceId } from '@/lib/last-workspace'
import type { CreateWorkspaceValues } from '../schemas'

/**
 * Cria um workspace (quem cria vira owner). Põe o novo na lista em cache,
 * sem buscar de novo, e o marca como o último usado.
 */
export function useCreateWorkspace() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (values: CreateWorkspaceValues) => postWorkspaces(values),
    onSuccess: (workspace) => {
      queryClient.setQueryData<GetWorkspaces200Item[]>(
        getGetWorkspacesQueryKey(),
        (list) => [...(list ?? []), workspace],
      )
      setLastWorkspaceId(workspace.id)
    },
  })
}
