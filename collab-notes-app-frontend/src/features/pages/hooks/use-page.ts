import { useParams } from 'next/navigation'
import { useGetPagesId } from '@/api/generated/endpoints/pages/pages'
import { ApiError } from '@/api/http'

/**
 * A página aberta (`/workspaces/[workspaceId]/pages/[pageId]`): título,
 * ícone, ancestral e se está na lixeira. O conteúdo não vem daqui, vem do
 * Yjs (useCollab).
 *
 * `missing`: a página não existe ou a pessoa não tem acesso; o back-end
 * responde 404 nos dois casos (T17, "Não encontrado").
 */
export function usePage() {
  const { pageId } = useParams<{ pageId: string }>()
  const { data: page, error } = useGetPagesId(pageId)

  return {
    pageId,
    page,
    missing: error instanceof ApiError && error.status === 404,
  }
}
