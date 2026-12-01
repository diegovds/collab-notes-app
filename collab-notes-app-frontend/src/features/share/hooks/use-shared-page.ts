import { useQuery } from '@tanstack/react-query'
import { useParams } from 'next/navigation'
import { postShareTokenTicket } from '@/api/generated/endpoints/share-links/share-links'
import { ApiError } from '@/api/http'

/**
 * O link aberto (T12): o token da URL vira os dados fixos da página (título,
 * ícone, papel do link). Link que não existe, venceu, foi revogado ou é de
 * página na lixeira: `invalid` (T13). O back-end responde igual nos quatro
 * casos, para não revelar qual é.
 */
export function useSharedPage() {
  const { token } = useParams<{ token: string }>()

  const query = useQuery({
    queryKey: ['share', token],
    queryFn: () => postShareTokenTicket(token),
    // Título, ícone e papel não mudam enquanto a página está aberta (brief)
    staleTime: Number.POSITIVE_INFINITY,
    retry: false,
  })

  return {
    token,
    page: query.data,
    invalid: query.error instanceof ApiError && query.error.status === 404,
  }
}
