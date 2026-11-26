import { useCallback, useMemo, useRef, useState } from 'react'
import { useDismiss } from './use-dismiss'

export type MenuPosition = { top: number; left: number }

const MENU_WIDTH = 220
const GAP = 4
const EDGE = 8

/**
 * Estado de um menu de ações aberto por um botão (o "⋯" da árvore, da
 * página…). Guarda onde o menu aparece, abaixo do botão e sem sair da tela,
 * e fecha com Esc ou clique fora. Ao fechar, o foco volta ao botão.
 */
export function useAnchoredMenu() {
  const triggerRef = useRef<HTMLButtonElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)
  const [position, setPosition] = useState<MenuPosition | null>(null)

  const open = useCallback(() => {
    const rect = triggerRef.current?.getBoundingClientRect()
    if (!rect) return
    setPosition({
      top: rect.bottom + GAP,
      left: Math.max(
        EDGE,
        Math.min(rect.left, window.innerWidth - MENU_WIDTH - EDGE),
      ),
    })
  }, [])

  const close = useCallback(() => {
    setPosition(null)
    triggerRef.current?.focus()
  }, [])

  const refs = useMemo(() => [triggerRef, menuRef], [])
  useDismiss(refs, position !== null, close)

  return {
    triggerRef,
    menuRef,
    position,
    isOpen: position !== null,
    open,
    close,
    toggle: position ? close : open,
  }
}
