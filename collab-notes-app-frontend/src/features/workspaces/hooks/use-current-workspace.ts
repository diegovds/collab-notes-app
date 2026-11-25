import { useEffect } from 'react'
import { useGetWorkspaces } from '@/api/generated/endpoints/workspaces/workspaces'
import { setLastWorkspaceId } from '@/lib/last-workspace'
import { useWorkspaceId } from './use-workspace-id'

/**
 * O workspace aberto e o papel da pessoa nele, tirados da lista de
 * workspaces (o back-end não tem GET de um workspace só; a lista já traz o
 * papel). Também grava o último workspace usado, que o login lê (T2).
 *
 * `missing`: a lista chegou e o workspace não está nela. O back-end não
 * distingue "não existe" de "você não é membro"; os dois são "não encontrado".
 */
export function useCurrentWorkspace() {
  const workspaceId = useWorkspaceId()
  const { data: workspaces } = useGetWorkspaces()
  const workspace = workspaces?.find((item) => item.id === workspaceId)
  const role = workspace?.role

  // localStorage é uma API do navegador: efeito
  useEffect(() => {
    if (role) setLastWorkspaceId(workspaceId)
  }, [role, workspaceId])

  return {
    workspaceId,
    workspace,
    workspaces,
    missing: workspaces !== undefined && workspace === undefined,
    // Matriz de permissões do brief: editor e owner mexem nas páginas
    canEdit: role === 'owner' || role === 'editor',
    isOwner: role === 'owner',
  }
}
