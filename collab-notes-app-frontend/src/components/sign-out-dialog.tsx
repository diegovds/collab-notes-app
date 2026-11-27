'use client'

import { ConfirmDialog, ConfirmText } from '@/components/ui/confirm-dialog'

type SignOutDialogProps = {
  open: boolean
  onCancel: () => void
  onConfirm: () => void
}

/**
 * Aviso antes de sair com edições feitas sem conexão que ainda não chegaram
 * ao servidor: sair apaga o que ficou guardado no navegador.
 */
export function SignOutDialog({
  open,
  onCancel,
  onConfirm,
}: SignOutDialogProps) {
  return (
    <ConfirmDialog
      open={open}
      title="Sair e perder edições?"
      confirmLabel="Sair mesmo assim"
      onConfirm={onConfirm}
      onCancel={onCancel}
    >
      <ConfirmText>
        Algumas edições foram feitas sem conexão e ainda não chegaram ao
        servidor. Se você sair agora, elas serão perdidas.
      </ConfirmText>
      <ConfirmText muted>
        Para não perder, abra a página com a internet funcionando e espere
        aparecer “Sincronizado”.
      </ConfirmText>
    </ConfirmDialog>
  )
}
