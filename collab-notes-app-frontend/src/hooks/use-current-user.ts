import { useGetUsers } from '@/api/generated/endpoints/users/users'

/**
 * O usuário logado (GET /users). Sem sessão, o mutator manda para o login
 * sozinho (setOnSessionLost em providers.tsx), então quem usa este hook só
 * precisa tratar o carregamento.
 */
export function useCurrentUser() {
  const { data: user, isPending } = useGetUsers()
  return { user, isPending }
}
