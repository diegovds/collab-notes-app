import { useMemo } from 'react'
import { useGetWorkspacesWorkspaceIdPages } from '@/api/generated/endpoints/pages/pages'
import type { GetWorkspacesWorkspaceIdPages200Item } from '@/api/generated/model'

export type TreePage = GetWorkspacesWorkspaceIdPages200Item

export type PageTree = {
  roots: TreePage[]
  /** Subpáginas de uma página, na ordem da árvore */
  childrenOf: (pageId: string) => TreePage[]
  /** Os ancestrais de uma página, da raiz até o pai */
  ancestorsOf: (pageId: string) => TreePage[]
}

const NONE: TreePage[] = []

/**
 * A árvore de páginas do workspace (fora as arquivadas, que o back-end não
 * devolve aqui). A API manda a lista plana, já na ordem de `position`; aqui
 * ela vira a árvore. `tree` fica undefined enquanto carrega.
 */
export function usePageTree(workspaceId: string) {
  const { data: pages } = useGetWorkspacesWorkspaceIdPages(workspaceId)
  const tree = useMemo(() => pages && buildTree(pages), [pages])
  return { pages, tree }
}

function buildTree(pages: TreePage[]): PageTree {
  const byId = new Map(pages.map((page) => [page.id, page]))
  const byParent = new Map<string | null, TreePage[]>()
  for (const page of pages) {
    // Pai fora da lista não deveria acontecer (arquivar leva as subpáginas
    // junto); se acontecer, a página aparece na raiz em vez de sumir
    const parent =
      page.parentId !== null && byId.has(page.parentId) ? page.parentId : null
    const siblings = byParent.get(parent) ?? []
    siblings.push(page)
    byParent.set(parent, siblings)
  }

  return {
    roots: byParent.get(null) ?? NONE,
    childrenOf: (pageId) => byParent.get(pageId) ?? NONE,
    ancestorsOf: (pageId) => {
      const ancestors: TreePage[] = []
      let parentId = byId.get(pageId)?.parentId ?? null
      while (parentId !== null) {
        const parent = byId.get(parentId)
        if (!parent) break
        ancestors.unshift(parent)
        parentId = parent.parentId
      }
      return ancestors
    },
  }
}
