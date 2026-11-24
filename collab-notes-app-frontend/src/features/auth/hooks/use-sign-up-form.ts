import { zodResolver } from '@hookform/resolvers/zod'
import { useRouter } from 'next/navigation'
import { useForm } from 'react-hook-form'
import { ApiError } from '@/api/http'
import { type SignUpValues, signUpSchema } from '../schemas'
import { useSignUp } from './use-sign-up'

/**
 * Estado e ações do formulário de cadastro (T1). O componente só exibe.
 * Todo o estado do formulário fica no React Hook Form:
 * - validação ao enviar (tela 5b); depois, cada campo se corrige ao digitar;
 * - "enviando": o handleSubmit aguarda a mutação, então isSubmitting cobre
 *   o envio inteiro (tela 5c);
 * - "Email já cadastrado" vai para o campo de email (tela 5d); qualquer outra
 *   falha vai para errors.root.server, a faixa acima do formulário. Erros de
 *   root somem sozinhos no próximo envio.
 */
export function useSignUpForm() {
  const router = useRouter()
  const signUp = useSignUp()

  const form = useForm<SignUpValues>({
    resolver: zodResolver(signUpSchema),
    mode: 'onSubmit',
    defaultValues: { name: '', email: '', password: '' },
  })

  const onSubmit = form.handleSubmit(async (values) => {
    try {
      const { signedIn } = await signUp.mutateAsync(values)
      // T1 → T3. Se só a criação deu certo, a conta existe: vai ao login
      router.replace(
        signedIn
          ? '/welcome'
          : `/sign-in?email=${encodeURIComponent(values.email)}`,
      )
    } catch (error) {
      if (error instanceof ApiError && error.status === 409) {
        form.setError(
          'email',
          { type: 'conflict', message: error.message },
          { shouldFocus: true },
        )
        return
      }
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
    /** Email digitado, para o atalho "Entrar com este email" */
    email: form.watch('email'),
    onSubmit,
    // Depois do sucesso o formulário continua travado até a navegação acabar
    isSubmitting: isSubmitting || isSubmitSuccessful,
  }
}
