import { useParams } from 'next/navigation'

/**
 * O workspace da URL (`/workspaces/[workspaceId]/...`). Com cacheComponents,
 * o `useParams` de uma rota dinâmica suspende na pré-renderização: quem usa
 * fica dentro de um <Suspense> com o skeleton da tela.
 */
export function useWorkspaceId() {
  const { workspaceId } = useParams<{ workspaceId: string }>()
  return workspaceId
}
