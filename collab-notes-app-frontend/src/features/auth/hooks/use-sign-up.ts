import { useMutation } from '@tanstack/react-query'
import {
  postUsers,
  postUsersLogin,
} from '@/api/generated/endpoints/users/users'
import { setTokens } from '@/lib/auth-tokens'
import type { SignUpValues } from '../schemas'

/**
 * Cria a conta e já entra (T1: a pessoa não passa pelo login).
 * Se a conta foi criada mas o login automático falhou (ex.: a rede caiu entre
 * as duas chamadas), devolve signedIn: false. Tentar de novo daria "Email já
 * cadastrado", então quem chama manda a pessoa para o login.
 */
export function useSignUp() {
  return useMutation({
    mutationFn: async (values: SignUpValues) => {
      const user = await postUsers(values)
      try {
        setTokens(
          await postUsersLogin({
            email: values.email,
            password: values.password,
          }),
        )
        return { user, signedIn: true as const }
      } catch {
        return { user, signedIn: false as const }
      }
    },
  })
}
