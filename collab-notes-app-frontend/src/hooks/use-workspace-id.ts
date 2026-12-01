import { useParams } from 'next/navigation'
import { createContext, useContext } from 'react'

/**
 * O workspace de uma tela fora de `/workspaces/[workspaceId]` que mostra a
 * barra lateral mesmo assim (o Perfil, T16: o último workspace usado).
 */
export const WorkspaceIdContext = createContext<string | null>(null)

/**
 * O workspace da URL (`/workspaces/[workspaceId]/...`). Com cacheComponents,
 * o `useParams` de uma rota dinâmica suspende na pré-renderização: quem usa
 * fica dentro de um <Suspense> com o skeleton da tela.
 */
export function useWorkspaceId() {
  const { workspaceId } = useParams<{ workspaceId?: string }>()
  const fromContext = useContext(WorkspaceIdContext)
  return workspaceId ?? fromContext ?? ''
}
