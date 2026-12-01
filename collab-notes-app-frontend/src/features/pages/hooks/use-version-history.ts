import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { getGetWorkspacesWorkspaceIdPagesQueryKey } from '@/api/generated/endpoints/pages/pages'
import {
  getGetPagesIdSnapshotsQueryKey,
  getGetPagesIdSnapshotsSnapshotIdQueryKey,
  getPagesIdSnapshots,
  getPagesIdSnapshotsSnapshotId,
  postPagesIdSnapshotsSnapshotIdRestore,
} from '@/api/generated/endpoints/snapshots/snapshots'
import { ApiError } from '@/api/http'
import type { TreePage } from '@/hooks/use-page-tree'
import { toast } from '@/hooks/use-toast'
import { errorMessage } from '@/lib/error-message'
import { pagePath } from '@/lib/routes'
import { upsert } from '@/lib/upsert'

const PAGE_SIZE = 20
const GONE_MESSAGE =
  'Esta versão não está mais disponível. A lista foi atualizada.'

const isNotFound = (error: unknown) =>
  error instanceof ApiError && error.status === 404

/**
 * O Histórico de versões de uma página (T10, handoff 3a–3g):
 * - o painel aberto ou não e a versão em prévia;
 * - a lista, de 20 em 20 ("Carregar mais"), buscada só com o painel aberto;
 * - a prévia: o estado inteiro da versão (pode ser grande). É a única busca
 *   do app com o AbortSignal (o Orval o desliga no resto): trocar de versão
 *   rápido cancela o download da anterior;
 * - a versão que sumiu entre a lista e o clique (a limpeza da retenção pode
 *   apagá-la): aviso, a lista é buscada de novo e a prévia sai;
 * - restaurar como cópia (editor e owner): uma página nova, "<título>
 *   (restaurada)", ao lado da original; o toast abre a cópia.
 */
export function useVersionHistory(workspaceId: string, pageId: string) {
  const queryClient = useQueryClient()
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [previewId, setPreviewId] = useState<string | null>(null)
  const [confirming, setConfirming] = useState(false)

  const listKey = [...getGetPagesIdSnapshotsQueryKey(pageId), 'infinite']

  const versions = useInfiniteQuery({
    queryKey: listKey,
    queryFn: ({ pageParam }) =>
      getPagesIdSnapshots(pageId, {
        limit: PAGE_SIZE,
        ...(pageParam ? { cursor: pageParam } : {}),
      }),
    initialPageParam: null as string | null,
    getNextPageParam: (last) => last.nextCursor,
    enabled: open,
  })

  // A versão sumiu: avisa, busca a lista de novo e sai da prévia
  const gone = () => {
    toast.error(GONE_MESSAGE)
    setPreviewId(null)
    setConfirming(false)
    queryClient.invalidateQueries({ queryKey: listKey })
  }

  const preview = useQuery({
    queryKey: getGetPagesIdSnapshotsSnapshotIdQueryKey(pageId, previewId ?? ''),
    queryFn: async ({ signal }) => {
      try {
        return await getPagesIdSnapshotsSnapshotId(
          pageId,
          previewId as string,
          { signal },
        )
      } catch (error) {
        if (isNotFound(error)) gone()
        throw error
      }
    },
    enabled: previewId !== null,
    // Uma versão gravada nunca muda
    staleTime: Number.POSITIVE_INFINITY,
  })

  const restore = useMutation({
    mutationFn: (snapshotId: string) =>
      postPagesIdSnapshotsSnapshotIdRestore(pageId, snapshotId),
    onSuccess: (copy) => {
      setConfirming(false)
      queryClient.setQueryData<TreePage[]>(
        getGetWorkspacesWorkspaceIdPagesQueryKey(workspaceId),
        (pages) => upsert(pages, copy, (page) => page.id),
      )
      toast.success(`Cópia criada: “${copy.title}”`, {
        action: {
          label: 'Abrir cópia',
          onClick: () => router.push(pagePath(workspaceId, copy.id)),
        },
      })
    },
    onError: (error) => {
      if (isNotFound(error)) return gone()
      setConfirming(false)
      toast.error(errorMessage(error))
    },
  })

  const items = versions.data?.pages.flatMap((page) => page.items)

  return {
    open,
    show: () => setOpen(true),
    close: () => setOpen(false),
    /** undefined enquanto a primeira página da lista carrega */
    items,
    hasMore: versions.hasNextPage,
    loadingMore: versions.isFetchingNextPage,
    loadMore: () => versions.fetchNextPage(),
    /** A versão em prévia (da lista) e o conteúdo dela, quando chegar */
    preview: previewId
      ? {
          id: previewId,
          createdAt:
            items?.find((item) => item.id === previewId)?.createdAt ??
            preview.data?.createdAt,
          /** O estado do Yjs em base64 (undefined enquanto baixa) */
          state: preview.data?.state,
        }
      : null,
    select: setPreviewId,
    backToCurrent: () => setPreviewId(null),
    confirming,
    askRestore: () => setConfirming(true),
    cancelRestore: () => setConfirming(false),
    restore: () => {
      if (previewId) restore.mutate(previewId)
    },
    restoring: restore.isPending,
  }
}

export type VersionHistory = ReturnType<typeof useVersionHistory>
