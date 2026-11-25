'use client'

import { Modal } from '@/components/ui/modal'
import { CreateWorkspaceForm } from './create-workspace-form'

type CreateWorkspaceDialogProps = {
  open: boolean
  onClose: () => void
}

/** T7: criar workspace a partir do seletor (handoff 4a, modal de 440). */
export function CreateWorkspaceDialog({
  open,
  onClose,
}: CreateWorkspaceDialogProps) {
  return (
    <Modal open={open} onClose={onClose} title="Criar workspace" width={440}>
      <CreateWorkspaceForm variant="dialog" onCancel={onClose} />
    </Modal>
  )
}
