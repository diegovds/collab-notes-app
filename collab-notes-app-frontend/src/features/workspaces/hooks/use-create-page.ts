import { useMutation, useQueryClient } from '@tanstack/react-query'
import {
  getGetWorkspacesWorkspaceIdPagesQueryKey,
  postWorkspacesWorkspaceIdPages,
} from '@/api/generated/endpoints/pages/pages'
import type { TreePage } from '@/hooks/use-page-tree'
import { toast } from '@/hooks/use-toast'
import { errorMessage } from '@/lib/error-message'
import { upsert } from '@/lib/upsert'

type Options = {
  /** Depois de criar (ex.: a árvore abre o título para renomear) */
  onCreated?: (page: TreePage) => void
}

/**
 * Cria uma página (editor e owner) no fim das irmãs: na raiz, ou como
 * subpágina de `parentId`. O título fica vazio: o back-end grava "Sem
 * título". A página nova entra na árvore em cache, sem buscar de novo; um
 * erro vira o aviso comum.
 */
export function useCreatePage(
  workspaceId: string,
  { onCreated }: Options = {},
) {
  const queryClient = useQueryClient()
  const queryKey = getGetWorkspacesWorkspaceIdPagesQueryKey(workspaceId)

  return useMutation({
    mutationFn: (parentId: string | null = null) => {
      // Sem `position`, o back-end usa 0 e a página nasceria no topo
      const siblings = (
        queryClient.getQueryData<TreePage[]>(queryKey) ?? []
      ).filter((page) => page.parentId === parentId)
      const last = Math.max(-1, ...siblings.map((page) => page.position))
      return postWorkspacesWorkspaceIdPages(workspaceId, {
        parentId,
        position: last + 1,
      })
    },
    onSuccess: (page) => {
      queryClient.setQueryData<TreePage[]>(queryKey, (pages) =>
        upsert(pages, page, (item) => item.id),
      )
      onCreated?.(page)
    },
    onError: (error) => toast.error(errorMessage(error)),
  })
}
