import { useMutation, useQueryClient } from '@tanstack/react-query'
import {
  getGetWorkspacesWorkspaceIdPagesQueryKey,
  patchPagesId,
} from '@/api/generated/endpoints/pages/pages'
import type { PatchPagesIdBody } from '@/api/generated/model'
import { toast } from '@/hooks/use-toast'
import { errorMessage } from '@/lib/error-message'
import type { TreePage } from './use-page-tree'

type Variables = { pageId: string; data: PatchPagesIdBody }

/**
 * Altera uma página (título, ícone…) pela árvore. A mudança aparece na hora
 * (atualização otimista no cache da árvore); se a API recusar, volta ao que
 * era e mostra o aviso de erro comum.
 */
export function useUpdatePage(workspaceId: string) {
  const queryClient = useQueryClient()
  const queryKey = getGetWorkspacesWorkspaceIdPagesQueryKey(workspaceId)

  return useMutation({
    mutationFn: ({ pageId, data }: Variables) => patchPagesId(pageId, data),
    onMutate: async ({ pageId, data }) => {
      await queryClient.cancelQueries({ queryKey })
      const previous = queryClient.getQueryData<TreePage[]>(queryKey)
      queryClient.setQueryData<TreePage[]>(queryKey, (pages) =>
        pages?.map((page) =>
          page.id === pageId ? { ...page, ...data } : page,
        ),
      )
      return { previous }
    },
    onError: (error, _variables, context) => {
      queryClient.setQueryData(queryKey, context?.previous)
      toast.error(errorMessage(error))
    },
    // A resposta é a página como ficou no back-end
    onSuccess: (page) => {
      queryClient.setQueryData<TreePage[]>(queryKey, (pages) =>
        pages?.map((item) => (item.id === page.id ? page : item)),
      )
    },
  })
}
