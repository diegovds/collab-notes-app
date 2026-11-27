'use client'

import { type ReactNode, useEffect, useId, useRef } from 'react'

type ModalProps = {
  open: boolean
  onClose: () => void
  title: string
  /** Larguras do handoff: 420 confirmações, 440 formulários, 460 Mover, 560 Compartilhar */
  width?: 420 | 440 | 460 | 560
  children: ReactNode
}

const WIDTHS = {
  420: 'max-w-[420px]',
  440: 'max-w-[440px]',
  460: 'max-w-[460px]',
  560: 'max-w-[560px]',
} as const

/**
 * Modal centralizado do handoff (raio 14, padding 24, fundo da tela
 * rgba(8,18,18,.4)). Usa o <dialog> nativo: o navegador prende o foco nele,
 * fecha com Esc e devolve o foco a quem abriu. O conteúdo só é montado
 * aberto, então um formulário dentro dele começa limpo a cada vez.
 */
export function Modal({
  open,
  onClose,
  title,
  width = 420,
  children,
}: ModalProps) {
  const ref = useRef<HTMLDialogElement>(null)
  const titleId = useId()

  // Abrir e fechar o <dialog> é uma API do navegador: efeito
  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    if (open && !dialog.open) dialog.showModal()
    if (!open && dialog.open) dialog.close()
  }, [open])

  return (
    // biome-ignore lint/a11y/useKeyWithClickEvents: o clique é só no fundo; pelo teclado, o Esc fecha (onCancel)
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      // Esc: o navegador fecharia sozinho; quem manda é o estado do pai
      onCancel={(event) => {
        event.preventDefault()
        onClose()
      }}
      // Clique no fundo (fora da caixa) fecha
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
      // visible: um modal dentro da gaveta do celular não herda o invisible dela
      className={`${WIDTHS[width]} bg-surface border-line text-fg visible m-auto max-h-[calc(100dvh-48px)] w-[calc(100%-48px)] overflow-auto rounded-[14px] border p-0 shadow-[0_24px_60px_rgba(0,0,0,.25)] backdrop:bg-[rgba(8,18,18,.4)]`}
    >
      {open && (
        <div className="flex flex-col gap-3.5 p-6">
          <h2 id={titleId} className="m-0 text-[19px] leading-[1.3] font-[650]">
            {title}
          </h2>
          {children}
        </div>
      )}
    </dialog>
  )
}
