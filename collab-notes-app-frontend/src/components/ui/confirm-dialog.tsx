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
  /** danger: o botão vermelho (padrão); primary: ação que não destrói nada */
  tone?: 'danger' | 'primary'
  /** Confirmar travado (ex.: até digitar o nome do workspace, T15) */
  confirmDisabled?: boolean
  /** 420 (padrão) ou 440, a das confirmações com campo (T15) */
  width?: 420 | 440
}

/**
 * Confirmação de 420px do handoff (remover membro, sair do workspace,
 * arquivar, sair com edições pendentes, restaurar uma versão como cópia…):
 * título, texto, Cancelar e o botão de confirmar (vermelho, se destrói algo).
 */
export function ConfirmDialog({
  open,
  title,
  children,
  confirmLabel,
  onConfirm,
  onCancel,
  pending = false,
  tone = 'danger',
  confirmDisabled = false,
  width = 420,
}: ConfirmDialogProps) {
  return (
    <Modal open={open} onClose={onCancel} title={title} width={width}>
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
        <Button
          variant={tone}
          onClick={onConfirm}
          disabled={pending || confirmDisabled}
          className="disabled:opacity-40"
        >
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
