import { useCallback, useState } from 'react'
import type { PageTree } from '@/hooks/use-page-tree'

/**
 * Quais páginas da árvore estão expandidas. Ao abrir uma página
 * (`activePageId`, da URL), os ancestrais dela se expandem para ela
 * aparecer (brief, T4: "a página aberta, com os ancestrais visíveis");
 * depois a pessoa recolhe o que quiser.
 */
export function useTreeExpansion(
  tree: PageTree | undefined,
  activePageId: string | null,
) {
  const [expanded, setExpanded] = useState<ReadonlySet<string>>(new Set())

  // Revela os ancestrais quando a página aberta muda (ou a árvore chega).
  // Ajuste durante o render, sem efeito: é estado derivado de uma mudança
  const [revealed, setRevealed] = useState<string | null>(null)
  if (tree && activePageId && activePageId !== revealed) {
    setRevealed(activePageId)
    const ancestors = tree.ancestorsOf(activePageId)
    if (ancestors.some((page) => !expanded.has(page.id))) {
      setExpanded(new Set([...expanded, ...ancestors.map((page) => page.id)]))
    }
  }

  const toggle = useCallback((pageId: string) => {
    setExpanded((previous) => {
      const next = new Set(previous)
      if (!next.delete(pageId)) next.add(pageId)
      return next
    })
  }, [])

  const expand = useCallback((pageId: string) => {
    setExpanded((previous) =>
      previous.has(pageId) ? previous : new Set([...previous, pageId]),
    )
  }, [])

  return {
    isExpanded: (pageId: string) => expanded.has(pageId),
    toggle,
    expand,
  }
}
