'use client'

import { Banner } from '@/components/ui/banner'
import { Button } from '@/components/ui/button'
import { TextField } from '@/components/ui/text-field'
import { useCreateWorkspaceForm } from '../hooks/use-create-workspace-form'
import { WORKSPACE_NAME_HINT } from '../schemas'

/** Criar workspace: o campo de nome e o botão (T3; a T7 reaproveita). */
export function CreateWorkspaceForm() {
  const { register, errors, onSubmit, isSubmitting } = useCreateWorkspaceForm()
  const serverError = errors.root?.server?.message

  return (
    <>
      {serverError && <Banner tone="error">{serverError}</Banner>}

      <form
        noValidate
        onSubmit={onSubmit}
        aria-busy={isSubmitting}
        className={`flex flex-col gap-4 ${isSubmitting ? 'opacity-60' : ''}`}
      >
        <TextField
          label="Nome do workspace"
          autoComplete="off"
          readOnly={isSubmitting}
          hint={WORKSPACE_NAME_HINT}
          error={errors.name?.message}
          {...register('name')}
        />

        <Button type="submit" size="lg" block disabled={isSubmitting}>
          {isSubmitting ? 'Criando workspace…' : 'Criar workspace'}
        </Button>
      </form>
    </>
  )
}
