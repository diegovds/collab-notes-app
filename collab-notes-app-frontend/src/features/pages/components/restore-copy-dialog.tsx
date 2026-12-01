import { ConfirmDialog, ConfirmText } from '@/components/ui/confirm-dialog'
import { versionMoment } from '../version-format'

type RestoreCopyDialogProps = {
  open: boolean
  title: string
  /** Quando a versão foi gravada */
  createdAt?: string
  /** O pai de agora (a cópia nasce dentro dele); null: a raiz */
  parentTitle: string | null
  pending: boolean
  onConfirm: () => void
  onCancel: () => void
}

/**
 * "Restaurar como cópia?" (T10, handoff 3c): deixa explícito que nasce uma
 * página nova, onde ela fica e que a atual não muda. A cópia fica sob o mesmo
 * pai; sem pai, ou com o pai na lixeira, na raiz (regra do back-end).
 */
export function RestoreCopyDialog({
  open,
  title,
  createdAt,
  parentTitle,
  pending,
  onConfirm,
  onCancel,
}: RestoreCopyDialogProps) {
  return (
    <ConfirmDialog
      open={open}
      title="Restaurar como cópia?"
      confirmLabel="Criar cópia"
      tone="primary"
      pending={pending}
      onConfirm={onConfirm}
      onCancel={onCancel}
    >
      <ConfirmText>
        Isso cria uma página nova,{' '}
        <strong className="font-semibold">“{title} (restaurada)”</strong>
        {createdAt ? `, com o conteúdo de ${versionMoment(createdAt)}.` : '.'}
      </ConfirmText>
      <ConfirmText muted>
        {parentTitle
          ? `Ela fica ao lado da original, dentro de ${parentTitle}.`
          : 'Ela fica na raiz do workspace.'}{' '}
        A página atual não muda.
      </ConfirmText>
    </ConfirmDialog>
  )
}
