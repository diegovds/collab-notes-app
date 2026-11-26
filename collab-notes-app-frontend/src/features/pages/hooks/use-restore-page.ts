import { useMutation, useQueryClient } from '@tanstack/react-query'
import {
  getGetPagesIdQueryKey,
  getGetWorkspacesWorkspaceIdPagesArchivedQueryKey,
  getGetWorkspacesWorkspaceIdPagesQueryKey,
  postPagesIdRestore,
} from '@/api/generated/endpoints/pages/pages'
import { toast } from '@/hooks/use-toast'
import { errorMessage } from '@/lib/error-message'

/**
 * Restaurar a página aberta que está na lixeira (editor e owner, faixa
 * "Esta página está na lixeira"). Volta ao modo de edição na hora: a página
 * e a árvore são buscadas de novo (a restaurada volta com as subpáginas
 * arquivadas junto, e talvez na raiz).
 */
export function useRestorePage(workspaceId: string, pageId: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: () => postPagesIdRestore(pageId),
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({
          queryKey: getGetPagesIdQueryKey(pageId),
        }),
        queryClient.invalidateQueries({
          queryKey: getGetWorkspacesWorkspaceIdPagesQueryKey(workspaceId),
        }),
        queryClient.invalidateQueries({
          queryKey:
            getGetWorkspacesWorkspaceIdPagesArchivedQueryKey(workspaceId),
        }),
      ]),
    onError: (error) => toast.error(errorMessage(error)),
  })
}
