import { useMutation, useQueryClient } from '@tanstack/react-query'
import {
  getGetWorkspacesWorkspaceIdPagesQueryKey,
  postWorkspacesWorkspaceIdPages,
} from '@/api/generated/endpoints/pages/pages'
import { toast } from '@/hooks/use-toast'
import { errorMessage } from '@/lib/error-message'
import type { TreePage } from './use-page-tree'

/**
 * Cria uma página na raiz do workspace (editor e owner), no fim da árvore.
 * O título fica vazio: o back-end grava "Sem título". A página nova entra
 * na árvore em cache, sem buscar de novo; um erro vira o aviso comum.
 */
export function useCreatePage(workspaceId: string) {
  const queryClient = useQueryClient()
  const queryKey = getGetWorkspacesWorkspaceIdPagesQueryKey(workspaceId)

  return useMutation({
    mutationFn: () => {
      // Sem `position`, o back-end usa 0 e a página nasceria no topo
      const roots = (
        queryClient.getQueryData<TreePage[]>(queryKey) ?? []
      ).filter((page) => page.parentId === null)
      const last = Math.max(-1, ...roots.map((page) => page.position))
      return postWorkspacesWorkspaceIdPages(workspaceId, { position: last + 1 })
    },
    onSuccess: (page) => {
      queryClient.setQueryData<TreePage[]>(queryKey, (pages) =>
        pages ? [...pages, page] : pages,
      )
    },
    onError: (error) => toast.error(errorMessage(error)),
  })
}
