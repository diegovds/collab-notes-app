import {
  type QueryClient,
  useMutation,
  useQueryClient,
} from '@tanstack/react-query'
import {
  getGetWorkspacesWorkspaceIdPagesArchivedQueryKey,
  getGetWorkspacesWorkspaceIdPagesQueryKey,
  postPagesIdRestore,
} from '@/api/generated/endpoints/pages/pages'
import { toast } from '@/hooks/use-toast'
import { errorMessage } from '@/lib/error-message'

/**
 * Depois de arquivar ou restaurar: a árvore, a lixeira e as páginas abertas
 * (a página e as subpáginas que foram junto mudam de estado) são buscadas
 * de novo.
 */
export function refreshPages(queryClient: QueryClient, workspaceId: string) {
  return Promise.all([
    queryClient.invalidateQueries({
      queryKey: getGetWorkspacesWorkspaceIdPagesQueryKey(workspaceId),
    }),
    queryClient.invalidateQueries({
      queryKey: getGetWorkspacesWorkspaceIdPagesArchivedQueryKey(workspaceId),
    }),
    // GET /pages/:id de cada página (o metadado diz se está na lixeira); não
    // as versões (`/pages/:id/snapshots…`), que não mudam com isso
    queryClient.invalidateQueries({
      predicate: (query) =>
        typeof query.queryKey[0] === 'string' &&
        /^\/pages\/[^/]+$/.test(query.queryKey[0]),
    }),
  ])
}

/**
 * Restaura uma página da lixeira, com as subpáginas arquivadas junto (editor
 * e owner): pela faixa da página na lixeira, pela Lixeira (T9) e pelo
 * Desfazer depois de arquivar (T8). Restaurar uma página que já voltou não
 * falha (o back-end só a devolve). Se a API recusar, aviso de erro comum.
 */
export function useRestorePage(workspaceId: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (pageId: string) => postPagesIdRestore(pageId),
    onSuccess: () => refreshPages(queryClient, workspaceId),
    onError: (error) => toast.error(errorMessage(error)),
  })
}
