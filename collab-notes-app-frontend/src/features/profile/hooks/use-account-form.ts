import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import {
  getGetUsersQueryKey,
  patchUsers,
} from '@/api/generated/endpoints/users/users'
import type { GetUsers200, PatchUsersBody } from '@/api/generated/model'
import { ApiError } from '@/api/http'
import { toast } from '@/hooks/use-toast'
import { errorMessage } from '@/lib/error-message'
import { type AccountValues, accountSchema } from '../schemas'

/**
 * "Dados da conta" (T16): nome e email. Trocar o email não encerra sessões;
 * o próximo login já usa o novo. Email de outra conta: "Email já
 * cadastrado" no campo (handoff 4e). Estado todo no React Hook Form.
 */
export function useAccountForm(user: GetUsers200) {
  const queryClient = useQueryClient()
  const update = useMutation({
    mutationFn: (data: PatchUsersBody) => patchUsers(data),
  })

  const form = useForm<AccountValues>({
    resolver: zodResolver(accountSchema),
    mode: 'onSubmit',
    defaultValues: { name: user.name, email: user.email },
  })

  const onSubmit = form.handleSubmit(async ({ name, email }) => {
    // Só o que mudou (o email igual não precisa passar pela checagem)
    const data: PatchUsersBody = {}
    if (name !== user.name) data.name = name
    if (email.toLowerCase() !== user.email) data.email = email
    if (!data.name && !data.email) return

    try {
      const saved = await update.mutateAsync(data)
      queryClient.setQueryData(getGetUsersQueryKey(), saved)
      form.reset({ name: saved.name, email: saved.email })
      toast.success('Dados da conta salvos')
    } catch (error) {
      if (error instanceof ApiError && error.status === 409) {
        form.setError(
          'email',
          { type: 'conflict', message: error.message },
          { shouldFocus: true },
        )
        return
      }
      form.setError('root.server', { message: errorMessage(error) })
    }
  })

  const { errors, isSubmitting } = form.formState
  return {
    register: form.register,
    errors,
    serverError: errors.root?.server?.message,
    onSubmit,
    isSubmitting,
  }
}
