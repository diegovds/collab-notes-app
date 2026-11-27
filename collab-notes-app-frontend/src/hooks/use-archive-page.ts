import { useMutation, useQueryClient } from '@tanstack/react-query'
import { usePathname, useRouter } from 'next/navigation'
import { useState } from 'react'
import {
  deletePagesId,
  getGetWorkspacesWorkspaceIdPagesQueryKey,
  postPagesIdRestore,
} from '@/api/generated/endpoints/pages/pages'
import type { PageTree, TreePage } from '@/hooks/use-page-tree'
import { refreshPages } from '@/hooks/use-restore-page'
import { toast } from '@/hooks/use-toast'
import { errorMessage } from '@/lib/error-message'
import { pageIdFromPath, pagePath, workspacePath } from '@/lib/routes'

/** Todas as subpáginas (em qualquer nível), na ordem da árvore. */
function descendantsOf(tree: PageTree, pageId: string): TreePage[] {
  return tree
    .childrenOf(pageId)
    .flatMap((child) => [child, ...descendantsOf(tree, child.id)])
}

function archivedMessage(page: TreePage, subpages: number) {
  if (subpages === 0) return `“${page.title}” foi para a lixeira`
  const count = subpages === 1 ? '1 subpágina' : `${subpages} subpáginas`
  return `“${page.title}” e ${count} foram para a lixeira`
}

/**
 * Arquivar uma página (T8; editor e owner), pela árvore ou pelo "⋯" da
 * página aberta. `request` abre a confirmação, que diz quantas subpáginas vão
 * junto. Depois:
 * - a página e as subpáginas saem da árvore na hora;
 * - se a página aberta foi junto, o app sai dela (para o pai ou o Início);
 * - o toast traz o Desfazer, que restaura (e não falha se alguém já
 *   restaurou: o back-end só devolve a página).
 */
export function useArchivePage(
  workspaceId: string,
  tree: PageTree | undefined,
) {
  const queryClient = useQueryClient()
  const router = useRouter()
  const pathname = usePathname()
  // A página da confirmação aberta
  const [target, setTarget] = useState<TreePage | null>(null)

  const undo = async (page: TreePage) => {
    try {
      await postPagesIdRestore(page.id)
      await refreshPages(queryClient, workspaceId)
      toast.success(`“${page.title}” foi restaurada`)
    } catch (error) {
      toast.error(errorMessage(error))
    }
  }

  const archive = useMutation({
    mutationFn: (page: TreePage) => deletePagesId(page.id),
    onSuccess: (_result, page) => {
      const subpages = tree ? descendantsOf(tree, page.id) : []
      const ids = new Set([page.id, ...subpages.map((sub) => sub.id)])

      const openPageId = pageIdFromPath(pathname)
      if (openPageId && ids.has(openPageId)) {
        router.replace(
          page.parentId
            ? pagePath(workspaceId, page.parentId)
            : workspacePath(workspaceId),
        )
      }

      queryClient.setQueryData<TreePage[]>(
        getGetWorkspacesWorkspaceIdPagesQueryKey(workspaceId),
        (pages) => pages?.filter((item) => !ids.has(item.id)),
      )
      refreshPages(queryClient, workspaceId)
      setTarget(null)
      toast.success(archivedMessage(page, subpages.length), {
        action: { label: 'Desfazer', onClick: () => undo(page) },
      })
    },
    onError: (error) => toast.error(errorMessage(error)),
  })

  return {
    target,
    /** As subpáginas que vão junto com a página da confirmação */
    subpages: target && tree ? descendantsOf(tree, target.id) : [],
    request: setTarget,
    cancel: () => setTarget(null),
    confirm: () => {
      if (target) archive.mutate(target)
    },
    pending: archive.isPending,
  }
}

export type ArchivePage = ReturnType<typeof useArchivePage>
