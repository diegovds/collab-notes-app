import { zodResolver } from '@hookform/resolvers/zod'
import { useRouter } from 'next/navigation'
import { useForm } from 'react-hook-form'
import { ApiError } from '@/api/http'
import { type SignInValues, signInSchema } from '../schemas'
import { useSignIn } from './use-sign-in'

const INVALID_CREDENTIALS = 'Email ou senha inválidos'

/**
 * Estado e ações do formulário de login (T2). O componente só exibe.
 * O estado fica todo no React Hook Form (ver CLAUDE.md, Formulários).
 * Credencial errada é sempre a mesma mensagem, sem dizer se o erro está no
 * email ou na senha (tela 5f).
 */
export function useSignInForm(defaultEmail = '') {
  const router = useRouter()
  const signIn = useSignIn()

  const form = useForm<SignInValues>({
    resolver: zodResolver(signInSchema),
    mode: 'onSubmit',
    defaultValues: { email: defaultEmail, password: '' },
  })

  const onSubmit = form.handleSubmit(async (values) => {
    try {
      router.replace(await signIn.mutateAsync(values))
    } catch (error) {
      // 401: credencial errada. 400: formato que o back-end recusa (ex.:
      // senha curta demais), o que também só pode ser credencial errada
      const isCredentials =
        error instanceof ApiError &&
        (error.status === 401 || error.status === 400)
      form.setError('root.server', {
        message: isCredentials
          ? INVALID_CREDENTIALS
          : error instanceof ApiError
            ? error.message
            : 'Não foi possível conectar. Verifique a internet e tente de novo.',
      })
    }
  })

  const { errors, isSubmitting, isSubmitted, isSubmitSuccessful } =
    form.formState

  return {
    register: form.register,
    errors,
    onSubmit,
    /** Já tentou enviar: o aviso de chegada (sessão expirada…) sai de cena */
    isSubmitted,
    isSubmitting: isSubmitting || isSubmitSuccessful,
  }
}
