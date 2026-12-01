import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation } from '@tanstack/react-query'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { patchUsers } from '@/api/generated/endpoints/users/users'
import { ApiError } from '@/api/http'
import { useEndSession } from '@/hooks/use-sign-out'
import { errorMessage } from '@/lib/error-message'
import { type PasswordValues, passwordSchema } from '../schemas'

/**
 * Trocar a senha (T16): informa a atual e a nova. Encerra todas as sessões,
 * inclusive esta, então pede confirmação antes ("Trocar a senha?", 4f);
 * depois, vai para o login com "Senha alterada. Entre de novo." Senha atual
 * errada: "Senha atual incorreta" no campo (4e).
 *
 * O 401 da senha errada não derruba a sessão: o mutator renova e repete; se
 * a resposta continuar 401 com a sessão válida, o erro chega aqui.
 */
export function useChangePassword() {
  const endSession = useEndSession()
  const [confirming, setConfirming] = useState(false)
  const change = useMutation({
    mutationFn: (values: PasswordValues) => patchUsers(values),
  })

  const form = useForm<PasswordValues>({
    resolver: zodResolver(passwordSchema),
    mode: 'onSubmit',
    defaultValues: { currentPassword: '', newPassword: '' },
  })

  // "Trocar senha": confere os campos e só então pergunta
  const onSubmit = form.handleSubmit(() => setConfirming(true))

  const confirm = form.handleSubmit(async (values) => {
    try {
      await change.mutateAsync(values)
      // O back-end já apagou os cookies e revogou as sessões. Os documentos
      // offline ficam: é a mesma pessoa, que entra de novo e sincroniza
      endSession('/sign-in?reason=pwchanged', { clearOffline: false })
    } catch (error) {
      setConfirming(false)
      if (error instanceof ApiError && error.status === 401) {
        form.setError(
          'currentPassword',
          { message: error.message },
          { shouldFocus: true },
        )
        return
      }
      form.setError('root.server', { message: errorMessage(error) })
    }
  })

  const { errors, isSubmitting, isSubmitSuccessful } = form.formState
  return {
    register: form.register,
    errors,
    serverError: errors.root?.server?.message,
    onSubmit,
    confirming,
    confirm,
    cancel: () => setConfirming(false),
    pending:
      isSubmitting ||
      change.isPending ||
      (isSubmitSuccessful && change.isSuccess),
  }
}
