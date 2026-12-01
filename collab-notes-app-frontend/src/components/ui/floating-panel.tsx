'use client'

import {
  type ComponentProps,
  type RefObject,
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
} from 'react'

const PHONE = '(max-width: 767px)'
const GAP = 4
const MARGIN = 8

export type FloatingPanelState = {
  id: string
  open: boolean
  anchorRef: RefObject<HTMLButtonElement | null>
  panelRef: RefObject<HTMLDivElement | null>
  show: () => void
  hide: () => void
}

/**
 * Painel que abre a partir de um botão (lista do Select, calendário). Usa a
 * API `popover` do navegador (`popover="auto"`):
 * - fica no top layer, acima de um <dialog> aberto e sem ser cortado por
 *   rolagem (o Compartilhar é um modal);
 * - fecha com Esc e com clique fora, e o Esc fecha só ele, não o modal;
 * - o botão com `popoverTarget` abre e fecha, e o foco volta a ele.
 * No desktop fica embaixo do botão (em cima, se não couber); no celular
 * vira uma folha presa ao rodapé, com fundo escurecido.
 */
export function useFloatingPanel(): FloatingPanelState {
  const id = useId()
  const anchorRef = useRef<HTMLButtonElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)
  const [open, setOpen] = useState(false)

  const place = useCallback(() => {
    const panel = panelRef.current
    const anchor = anchorRef.current
    if (!panel || !anchor) return
    if (matchMedia(PHONE).matches) {
      panel.dataset.sheet = 'true'
      panel.style.removeProperty('top')
      panel.style.removeProperty('left')
      panel.style.removeProperty('min-width')
      return
    }
    delete panel.dataset.sheet
    const rect = anchor.getBoundingClientRect()
    panel.style.minWidth = `${rect.width}px`
    const height = panel.offsetHeight
    const width = panel.offsetWidth
    const below = innerHeight - rect.bottom - MARGIN
    const above = rect.top - MARGIN
    const top =
      height > 0 && below < height + GAP && above > below
        ? rect.top - GAP - height
        : rect.bottom + GAP
    const left = Math.max(
      MARGIN,
      Math.min(rect.left, innerWidth - width - MARGIN),
    )
    panel.style.top = `${top}px`
    panel.style.left = `${left}px`
  }, [])

  // Abrir e fechar vêm do navegador (botão, Esc, clique fora): o estado
  // acompanha. Antes de aparecer, já posiciona (sem piscar no centro)
  useEffect(() => {
    const panel = panelRef.current
    if (!panel) return
    const onBeforeToggle = (event: Event) => {
      if ((event as ToggleEvent).newState === 'open') place()
    }
    const onToggle = (event: Event) => {
      const isOpen = (event as ToggleEvent).newState === 'open'
      setOpen(isOpen)
      if (isOpen) {
        place() // agora com a altura real (pode virar para cima)
        return
      }
      // Fechou com o foco dentro dele (ou perdido na página): volta ao
      // botão. O navegador só devolve a quem tinha o foco ao abrir, e
      // clicar num botão nem sempre o foca (Safari no Mac)
      const active = document.activeElement
      if (!active || active === document.body || panel.contains(active)) {
        anchorRef.current?.focus()
      }
    }
    panel.addEventListener('beforetoggle', onBeforeToggle)
    panel.addEventListener('toggle', onToggle)
    return () => {
      panel.removeEventListener('beforetoggle', onBeforeToggle)
      panel.removeEventListener('toggle', onToggle)
    }
  }, [place])

  // Aberto, acompanha a rolagem (de qualquer área) e o tamanho da janela
  useEffect(() => {
    if (!open) return
    window.addEventListener('resize', place)
    window.addEventListener('scroll', place, true)
    return () => {
      window.removeEventListener('resize', place)
      window.removeEventListener('scroll', place, true)
    }
  }, [open, place])

  const show = useCallback(() => {
    const panel = panelRef.current
    if (panel && !panel.matches(':popover-open')) panel.showPopover()
  }, [])
  const hide = useCallback(() => {
    const panel = panelRef.current
    if (panel?.matches(':popover-open')) panel.hidePopover()
  }, [])

  return { id, open, anchorRef, panelRef, show, hide }
}

/**
 * A caixa do painel: a mesma dos menus do app (Popover), ou a folha. O Esc
 * é tratado aqui, e cancelado: fecha só o painel, nunca o modal em volta
 * (sem isso, o navegador pode mandar o pedido de fechar ao <dialog>).
 */
export function FloatingPanel({
  state,
  className = '',
  onKeyDown,
  ...props
}: { state: FloatingPanelState } & ComponentProps<'div'>) {
  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: só recebe o Esc que sobe dos controles de dentro (lista, dias, campos)
    <div
      {...props}
      ref={state.panelRef}
      id={state.id}
      popover="auto"
      onKeyDown={(event) => {
        onKeyDown?.(event)
        if (event.key === 'Escape' && !event.defaultPrevented) {
          event.preventDefault()
          event.stopPropagation()
          state.hide()
        }
      }}
      className={`bg-surface border-line text-fg fixed inset-auto m-0 overflow-visible rounded-[10px] border p-1.5 shadow-[0_16px_40px_rgba(0,0,0,.18)] backdrop:bg-transparent data-[sheet=true]:inset-x-0 data-[sheet=true]:bottom-0 data-[sheet=true]:max-h-[85dvh] data-[sheet=true]:w-full data-[sheet=true]:max-w-none data-[sheet=true]:overflow-auto data-[sheet=true]:rounded-t-[14px] data-[sheet=true]:rounded-b-none data-[sheet=true]:border-x-0 data-[sheet=true]:border-b-0 data-[sheet=true]:p-3 data-[sheet=true]:pb-[max(12px,env(safe-area-inset-bottom))] data-[sheet=true]:backdrop:bg-[rgba(8,18,18,.4)] ${className}`}
    />
  )
}
