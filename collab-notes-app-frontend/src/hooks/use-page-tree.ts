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
  /** Todas as subpáginas (em qualquer nível), na ordem da árvore */
  descendantsOf: (pageId: string) => TreePage[]
  /** Uma página pelo id (undefined se não está na árvore) */
  get: (pageId: string) => TreePage | undefined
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

/** A lista plana vira a árvore (exportada para os testes). */
export function buildTree(pages: TreePage[]): PageTree {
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
  // A API já manda na ordem, mas uma mudança otimista (mover) troca a
  // posição no cache: a ordem das irmãs vem sempre de `position` (estável)
  for (const siblings of byParent.values()) {
    siblings.sort((a, b) => a.position - b.position)
  }

  const childrenOf = (pageId: string) => byParent.get(pageId) ?? NONE
  const descendantsOf = (pageId: string): TreePage[] =>
    childrenOf(pageId).flatMap((child) => [child, ...descendantsOf(child.id)])

  return {
    roots: byParent.get(null) ?? NONE,
    childrenOf,
    descendantsOf,
    get: (pageId) => byId.get(pageId),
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
