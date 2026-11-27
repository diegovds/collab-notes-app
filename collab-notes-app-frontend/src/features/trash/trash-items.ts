import type { GetWorkspacesWorkspaceIdPagesArchived200Item } from '@/api/generated/model'

export type ArchivedPage = GetWorkspacesWorkspaceIdPagesArchived200Item

/**
 * Um item da Lixeira (T9): a página que foi arquivada, as subpáginas que
 * foram junto com ela (mesmo `archivedAt`: o back-end arquiva a subárvore
 * de uma vez) e se o pai dela também está na lixeira (aí, restaurada, ela
 * volta para a raiz).
 */
export type TrashItem = {
  page: ArchivedPage
  together: ArchivedPage[]
  parentInTrash: boolean
}

/**
 * Agrupa a lista plana de arquivadas (já das mais recentes para as mais
 * antigas) em itens. Uma subpágina arquivada junto com o pai não vira item
 * próprio: aparece em "Arquivadas junto". Uma arquivada antes, em separado,
 * vira item (restaurar o pai não a traz).
 */
export function groupTrash(pages: ArchivedPage[]): TrashItem[] {
  const byId = new Map(pages.map((page) => [page.id, page]))
  const children = new Map<string, ArchivedPage[]>()
  // Ordem da árvore; posições iguais desempatam pela criação
  const inTreeOrder = [...pages].sort(
    (a, b) => a.position - b.position || a.createdAt.localeCompare(b.createdAt),
  )
  for (const page of inTreeOrder) {
    if (!page.parentId) continue
    const siblings = children.get(page.parentId) ?? []
    siblings.push(page)
    children.set(page.parentId, siblings)
  }

  const archivedWithParent = (page: ArchivedPage) => {
    const parent = page.parentId ? byId.get(page.parentId) : undefined
    return parent !== undefined && parent.archivedAt === page.archivedAt
  }

  const together = (page: ArchivedPage): ArchivedPage[] =>
    (children.get(page.id) ?? [])
      .filter((child) => child.archivedAt === page.archivedAt)
      .flatMap((child) => [child, ...together(child)])

  return pages
    .filter((page) => !archivedWithParent(page))
    .map((page) => ({
      page,
      together: together(page),
      parentInTrash: page.parentId !== null && byId.has(page.parentId),
    }))
}
