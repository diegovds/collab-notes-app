import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import {
  getGetPagesIdQueryKey,
  getGetWorkspacesWorkspaceIdPagesQueryKey,
  patchPagesId,
} from '@/api/generated/endpoints/pages/pages'
import type { GetPagesId200 } from '@/api/generated/model'
import type { PageTree, TreePage } from '@/hooks/use-page-tree'
import { toast } from '@/hooks/use-toast'
import { errorMessage } from '@/lib/error-message'

/*
 * Mover uma página (T4; editor e owner): reordenar entre irmãs ou pôr dentro
 * de outra. A posição é um número (double no banco): entrar no fim é "a
 * última + 1"; entre duas irmãs, o meio delas, sem renumerar as outras.
 */

/** Uma posição depois de todas as subpáginas de `parentId` (fora `page`). */
export function endPosition(
  tree: PageTree,
  parentId: string | null,
  pageId: string,
) {
  const siblings = (parentId ? tree.childrenOf(parentId) : tree.roots).filter(
    (sibling) => sibling.id !== pageId,
  )
  return Math.max(-1, ...siblings.map((sibling) => sibling.position)) + 1
}

/** A posição logo antes ou logo depois de `target`, entre as irmãs dele. */
export function besidePosition(
  tree: PageTree,
  target: TreePage,
  side: 'before' | 'after',
  pageId: string,
) {
  const siblings = (
    target.parentId ? tree.childrenOf(target.parentId) : tree.roots
  ).filter((sibling) => sibling.id !== pageId)
  const index = siblings.findIndex((sibling) => sibling.id === target.id)
  const neighbor = siblings[side === 'before' ? index - 1 : index + 1]
  if (!neighbor) {
    return side === 'before' ? target.position - 1 : target.position + 1
  }
  return (target.position + neighbor.position) / 2
}

/** Destinos inválidos: a própria página e as subpáginas dela (brief, T4). */
export function invalidTargets(tree: PageTree, pageId: string) {
  return new Set([pageId, ...tree.descendantsOf(pageId).map((p) => p.id)])
}

type MoveVariables = {
  page: TreePage
  parentId: string | null
  position: number
}

/**
 * A mudança aparece na árvore na hora (otimista); se a API recusar, volta
 * ao que era e mostra o aviso de erro comum.
 */
export function useMovePage(workspaceId: string) {
  const queryClient = useQueryClient()
  const treeKey = getGetWorkspacesWorkspaceIdPagesQueryKey(workspaceId)

  const apply = (pageId: string, change: Partial<TreePage>) => {
    queryClient.setQueryData<TreePage[]>(treeKey, (pages) =>
      pages?.map((page) =>
        page.id === pageId ? { ...page, ...change } : page,
      ),
    )
    queryClient.setQueryData<GetPagesId200>(
      getGetPagesIdQueryKey(pageId),
      (page) => page && { ...page, ...change },
    )
  }

  return useMutation({
    mutationFn: ({ page, parentId, position }: MoveVariables) =>
      patchPagesId(page.id, { parentId, position }),
    onMutate: async ({ page, parentId, position }) => {
      await queryClient.cancelQueries({ queryKey: treeKey })
      const previous = queryClient.getQueryData<TreePage[]>(treeKey)
      apply(page.id, { parentId, position })
      return { previous }
    },
    onError: (error, { page }, context) => {
      queryClient.setQueryData(treeKey, context?.previous)
      queryClient.invalidateQueries({
        queryKey: getGetPagesIdQueryKey(page.id),
      })
      toast.error(errorMessage(error))
    },
    onSuccess: (saved) => apply(saved.id, saved),
  })
}

/**
 * A janela "Mover para…" (handoff 2c; no celular, tela cheia, 6h): a página
 * a mover, o destino escolhido (`null` é a raiz do workspace) e o mover.
 * A página entra no fim das subpáginas do destino.
 */
export function useMovePageDialog(
  workspaceId: string,
  tree: PageTree | undefined,
  { onMoved }: { onMoved?: (parentId: string | null) => void } = {},
) {
  const move = useMovePage(workspaceId)
  const [page, setPage] = useState<TreePage | null>(null)
  // undefined: nada escolhido ainda
  const [destination, setDestination] = useState<string | null | undefined>()

  const close = () => {
    setPage(null)
    setDestination(undefined)
  }

  return {
    page,
    destination,
    choose: setDestination,
    request: (target: TreePage) => {
      setPage(target)
      setDestination(undefined)
    },
    cancel: close,
    confirm: () => {
      if (!page || !tree || destination === undefined) return
      const parentId = destination
      const where = parentId
        ? `“${tree.get(parentId)?.title}”`
        : 'a raiz do workspace'
      move.mutate(
        { page, parentId, position: endPosition(tree, parentId, page.id) },
        {
          onSuccess: () => {
            toast.success(`“${page.title}” foi movida para ${where}`)
            onMoved?.(parentId)
          },
        },
      )
      close()
    },
    pending: move.isPending,
  }
}

export type MovePageDialog = ReturnType<typeof useMovePageDialog>
