import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useRouter } from 'next/navigation'
import { postUsersLogout } from '@/api/generated/endpoints/users/users'
import { clearSession } from '@/lib/session'

/**
 * Sair deste dispositivo: o back-end revoga o refresh token e apaga os
 * cookies de sessão; aqui some a marca de sessão e o cache, e volta ao login.
 * Sai mesmo se a chamada falhar (sem rede): para a pessoa, o importante é
 * sair daqui.
 */
export function useSignOut() {
  const queryClient = useQueryClient()
  const router = useRouter()

  return useMutation({
    mutationFn: () => postUsersLogout().catch(() => null),
    onSettled: () => {
      clearSession()
      queryClient.clear()
      router.replace('/sign-in')
    },
  })
}
