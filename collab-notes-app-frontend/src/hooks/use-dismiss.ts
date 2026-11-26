import { type RefObject, useEffect } from 'react'

type Refs = RefObject<HTMLElement | null> | RefObject<HTMLElement | null>[]

/**
 * Fecha um menu ou popover aberto com Esc ou com um clique fora dele. Fora
 * quer dizer fora de todos os `refs` (ex.: o menu, num portal, e o botão que
 * o abre: clicar no botão não fecha e reabre). Só escuta enquanto aberto.
 */
export function useDismiss(refs: Refs, open: boolean, onDismiss: () => void) {
  useEffect(() => {
    if (!open) return
    const list = Array.isArray(refs) ? refs : [refs]

    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node
      if (!list.some((ref) => ref.current?.contains(target))) onDismiss()
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onDismiss()
    }

    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [refs, open, onDismiss])
}
