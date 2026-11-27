'use client'

import type { ReactNode } from 'react'
import { Button } from './button'
import { Modal } from './modal'

type ConfirmDialogProps = {
  open: boolean
  title: string
  /** O texto que explica a consequência (um ou mais parágrafos) */
  children: ReactNode
  /** Rótulo do botão de confirmar (ex.: "Remover", "Sair do workspace") */
  confirmLabel: string
  onConfirm: () => void
  onCancel: () => void
  /** Enquanto a ação roda: o botão trava e o Cancelar some do caminho */
  pending?: boolean
}

/**
 * Confirmação destrutiva de 420px do handoff (remover membro, sair do
 * workspace, sair com edições pendentes, e depois arquivar, revogar link,
 * excluir…): título, texto, Cancelar e o botão vermelho.
 */
export function ConfirmDialog({
  open,
  title,
  children,
  confirmLabel,
  onConfirm,
  onCancel,
  pending = false,
}: ConfirmDialogProps) {
  return (
    <Modal open={open} onClose={onCancel} title={title}>
      {children}
      <div className="mt-1.5 flex justify-end gap-2">
        <Button
          variant="ghost"
          className="px-3"
          onClick={onCancel}
          disabled={pending}
        >
          Cancelar
        </Button>
        <Button variant="danger" onClick={onConfirm} disabled={pending}>
          {confirmLabel}
        </Button>
      </div>
    </Modal>
  )
}

/** Parágrafo do texto de uma confirmação (14px, entrelinha 1,6). */
export function ConfirmText({
  muted = false,
  children,
}: {
  muted?: boolean
  children: ReactNode
}) {
  return (
    <p className={`m-0 text-sm leading-[1.6] ${muted ? 'text-fg2' : ''}`}>
      {children}
    </p>
  )
}
