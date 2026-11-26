import { useMutation, useQueryClient } from '@tanstack/react-query'
import {
  getGetPagesIdQueryKey,
  getGetWorkspacesWorkspaceIdPagesQueryKey,
  patchPagesId,
} from '@/api/generated/endpoints/pages/pages'
import type { GetPagesId200, PatchPagesIdBody } from '@/api/generated/model'
import { toast } from '@/hooks/use-toast'
import { errorMessage } from '@/lib/error-message'
import type { TreePage } from './use-page-tree'

type Variables = { pageId: string; data: PatchPagesIdBody }

/**
 * Altera uma página (título, ícone…), pela árvore ou pela própria página.
 * A mudança aparece na hora nos dois lugares (atualização otimista no cache
 * da árvore e no da página); se a API recusar, volta ao que era e mostra o
 * aviso de erro comum.
 */
export function useUpdatePage(workspaceId: string) {
  const queryClient = useQueryClient()
  const treeKey = getGetWorkspacesWorkspaceIdPagesQueryKey(workspaceId)

  const apply = (pageId: string, change: (page: TreePage) => TreePage) => {
    queryClient.setQueryData<TreePage[]>(treeKey, (pages) =>
      pages?.map((page) => (page.id === pageId ? change(page) : page)),
    )
    queryClient.setQueryData<GetPagesId200>(
      getGetPagesIdQueryKey(pageId),
      (page) => page && change(page),
    )
  }

  return useMutation({
    mutationFn: ({ pageId, data }: Variables) => patchPagesId(pageId, data),
    onMutate: async ({ pageId, data }) => {
      const pageKey = getGetPagesIdQueryKey(pageId)
      await queryClient.cancelQueries({ queryKey: treeKey })
      await queryClient.cancelQueries({ queryKey: pageKey })
      const previous = {
        tree: queryClient.getQueryData<TreePage[]>(treeKey),
        page: queryClient.getQueryData<GetPagesId200>(pageKey),
      }
      apply(pageId, (page) => ({ ...page, ...data }))
      return { previous }
    },
    onError: (error, { pageId }, context) => {
      queryClient.setQueryData(treeKey, context?.previous.tree)
      queryClient.setQueryData(
        getGetPagesIdQueryKey(pageId),
        context?.previous.page,
      )
      toast.error(errorMessage(error))
    },
    // A resposta é a página como ficou no back-end
    onSuccess: (saved) => apply(saved.id, () => saved),
  })
}
