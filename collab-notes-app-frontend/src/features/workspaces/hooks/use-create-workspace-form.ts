import { zodResolver } from '@hookform/resolvers/zod'
import { useRouter } from 'next/navigation'
import { useForm } from 'react-hook-form'
import { ApiError } from '@/api/http'
import { type CreateWorkspaceValues, createWorkspaceSchema } from '../schemas'
import { useCreateWorkspace } from './use-create-workspace'

/**
 * Formulário de criar workspace (T3 e T7). Depois de criar, vai para o
 * início do workspace novo (T5). Estado todo no React Hook Form.
 */
export function useCreateWorkspaceForm() {
  const router = useRouter()
  const createWorkspace = useCreateWorkspace()

  const form = useForm<CreateWorkspaceValues>({
    resolver: zodResolver(createWorkspaceSchema),
    mode: 'onSubmit',
    defaultValues: { name: '' },
  })

  const onSubmit = form.handleSubmit(async (values) => {
    try {
      const workspace = await createWorkspace.mutateAsync(values)
      router.replace(`/workspaces/${workspace.id}`)
    } catch (error) {
      form.setError('root.server', {
        message:
          error instanceof ApiError
            ? error.message
            : 'Não foi possível conectar. Verifique a internet e tente de novo.',
      })
    }
  })

  const { errors, isSubmitting, isSubmitSuccessful } = form.formState

  return {
    register: form.register,
    errors,
    onSubmit,
    isSubmitting: isSubmitting || isSubmitSuccessful,
  }
}
