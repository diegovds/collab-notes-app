'use client'

import { Button } from '@/components/ui/button'
import { Modal } from '@/components/ui/modal'

type SignOutDialogProps = {
  open: boolean
  onCancel: () => void
  onConfirm: () => void
}

/**
 * Aviso antes de sair com edições feitas sem conexão que ainda não chegaram
 * ao servidor: sair apaga o que ficou guardado no navegador. Confirmação
 * destrutiva de 420px, no padrão dos modais do handoff.
 */
export function SignOutDialog({
  open,
  onCancel,
  onConfirm,
}: SignOutDialogProps) {
  return (
    <Modal open={open} onClose={onCancel} title="Sair e perder edições?">
      <p className="m-0 text-sm leading-[1.6]">
        Algumas edições foram feitas sem conexão e ainda não chegaram ao
        servidor. Se você sair agora, elas serão perdidas.
      </p>
      <p className="text-fg2 m-0 text-sm leading-[1.6]">
        Para não perder, abra a página com a internet funcionando e espere
        aparecer “Sincronizado”.
      </p>
      <div className="mt-1.5 flex justify-end gap-2">
        <Button variant="ghost" className="px-3" onClick={onCancel}>
          Cancelar
        </Button>
        <Button variant="danger" onClick={onConfirm}>
          Sair mesmo assim
        </Button>
      </div>
    </Modal>
  )
}
