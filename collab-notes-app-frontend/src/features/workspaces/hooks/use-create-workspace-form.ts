import { zodResolver } from '@hookform/resolvers/zod'
import { useRouter } from 'next/navigation'
import { useForm } from 'react-hook-form'
import { errorMessage } from '@/lib/error-message'
import { workspacePath } from '@/lib/routes'
import { type CreateWorkspaceValues, createWorkspaceSchema } from '../schemas'
import { useCreateWorkspace } from './use-create-workspace'

type Options = {
  /**
   * Boas-vindas (T3): troca a tela (`replace`), para o Voltar não levar de
   * novo a ela. Modal (T7): uma navegação comum (`push`).
   */
  navigation?: 'replace' | 'push'
  /** Chamado depois de criar, antes de navegar (ex.: fechar o modal) */
  onCreated?: () => void
}

/**
 * Formulário de criar workspace (T3 e T7). Depois de criar, vai para o
 * início do workspace novo (T5). Estado todo no React Hook Form.
 */
export function useCreateWorkspaceForm({
  navigation = 'replace',
  onCreated,
}: Options = {}) {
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
      onCreated?.()
      router[navigation](workspacePath(workspace.id))
    } catch (error) {
      form.setError('root.server', { message: errorMessage(error) })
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
