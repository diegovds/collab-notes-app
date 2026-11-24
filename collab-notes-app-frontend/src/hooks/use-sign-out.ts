import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useRouter } from 'next/navigation'
import { postUsersLogout } from '@/api/generated/endpoints/users/users'
import { clearTokens, getRefreshToken } from '@/lib/auth-tokens'

/**
 * Sair deste dispositivo: revoga o refresh token no back-end, apaga os
 * tokens e o cache, e volta ao login. Sai mesmo se a revogação falhar (sem
 * rede, token já vencido): para a pessoa, o importante é sair daqui.
 */
export function useSignOut() {
  const queryClient = useQueryClient()
  const router = useRouter()

  return useMutation({
    mutationFn: async () => {
      const refreshToken = getRefreshToken()
      if (refreshToken) {
        await postUsersLogout({ refreshToken }).catch(() => {})
      }
    },
    onSettled: () => {
      clearTokens()
      queryClient.clear()
      router.replace('/sign-in')
    },
  })
}
