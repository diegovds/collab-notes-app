'use client'

import { Banner } from '@/components/ui/banner'
import { Button } from '@/components/ui/button'
import { TextField } from '@/components/ui/text-field'
import { useCreateWorkspaceForm } from '../hooks/use-create-workspace-form'
import { WORKSPACE_NAME_HINT } from '../schemas'

type CreateWorkspaceFormProps =
  /**
   * Boas-vindas (T3): campo grande e botão de largura total. `onNameChange`
   * avisa a cada tecla (a prévia da barra lateral acompanha o nome)
   */
  | {
      variant?: 'page'
      onCancel?: never
      onNameChange?: (name: string) => void
    }
  /** Modal (T7): campo de modal, Cancelar e Criar à direita */
  | { variant: 'dialog'; onCancel: () => void; onNameChange?: never }

/** Criar workspace: o campo de nome e o botão (T3 e T7). */
export function CreateWorkspaceForm({
  variant = 'page',
  onCancel,
  onNameChange,
}: CreateWorkspaceFormProps) {
  const dialog = variant === 'dialog'
  const { register, errors, onSubmit, isSubmitting } = useCreateWorkspaceForm(
    dialog ? { navigation: 'push', onCreated: onCancel } : {},
  )
  const nameField = register('name')
  const serverError = errors.root?.server?.message
  const submitLabel = isSubmitting ? 'Criando workspace…' : 'Criar workspace'

  return (
    <>
      {serverError && <Banner tone="error">{serverError}</Banner>}

      <form
        noValidate
        onSubmit={onSubmit}
        aria-busy={isSubmitting}
        className={`flex flex-col ${dialog ? 'gap-3.5' : 'gap-4'} ${isSubmitting ? 'opacity-60' : ''}`}
      >
        <TextField
          label={dialog ? 'Nome' : 'Nome do workspace'}
          autoComplete="off"
          // O modal abre para digitar o nome
          autoFocus={dialog}
          compact={dialog}
          readOnly={isSubmitting}
          hint={
            dialog
              ? `${WORKSPACE_NAME_HINT}. Você será owner.`
              : WORKSPACE_NAME_HINT
          }
          error={errors.name?.message}
          {...nameField}
          onChange={(event) => {
            onNameChange?.(event.target.value)
            return nameField.onChange(event)
          }}
        />

        {dialog ? (
          <div className="mt-1.5 flex justify-end gap-2">
            <Button variant="ghost" className="px-3" onClick={onCancel}>
              Cancelar
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {submitLabel}
            </Button>
          </div>
        ) : (
          <Button type="submit" size="lg" block disabled={isSubmitting}>
            {submitLabel}
          </Button>
        )}
      </form>
    </>
  )
}
