import { useState } from 'react'
import { useArchivePage } from '@/hooks/use-archive-page'
import type { PageTree } from '@/hooks/use-page-tree'
import { useCreatePage } from './use-create-page'
import { useTreeExpansion } from './use-tree-expansion'

/**
 * Estado da árvore da barra lateral (T4): o que está expandido, a página
 * aberta, qual título está sendo renomeado e a criação de páginas.
 *
 * Criar pela árvore (o "+" de PÁGINAS ou "Nova subpágina") já abre o título
 * da página nova para renomear, e uma subpágina nova expande o pai para
 * aparecer.
 */
export function usePageTreeState(
  workspaceId: string,
  tree: PageTree | undefined,
  activePageId: string | null,
) {
  const expansion = useTreeExpansion(tree, activePageId)
  const [renamingId, setRenamingId] = useState<string | null>(null)

  const createPage = useCreatePage(workspaceId, {
    onCreated: (page) => {
      if (page.parentId) expansion.expand(page.parentId)
      setRenamingId(page.id)
    },
  })

  // Arquivar pelo "⋯" de uma linha: a confirmação fica na árvore, fora do
  // menu (que fecha ao escolher)
  const archive = useArchivePage(workspaceId, tree)

  return {
    activePageId,
    archive,
    isExpanded: expansion.isExpanded,
    toggle: expansion.toggle,
    renamingId,
    startRename: setRenamingId,
    stopRename: () => setRenamingId(null),
    createPage: (parentId: string | null = null) => createPage.mutate(parentId),
    creating: createPage.isPending,
  }
}

export type PageTreeState = ReturnType<typeof usePageTreeState>
