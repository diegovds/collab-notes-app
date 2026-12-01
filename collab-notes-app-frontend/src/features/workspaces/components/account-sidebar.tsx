'use client'

import Link from 'next/link'
import { useGetWorkspaces } from '@/api/generated/endpoints/workspaces/workspaces'
import { WorkspaceIdContext } from '@/hooks/use-workspace-id'
import { getLastWorkspaceId } from '@/lib/last-workspace'
import { AccountMenu } from './account-menu'
import { WorkspaceSidebar, WorkspaceSidebarSkeleton } from './workspace-sidebar'

/**
 * A barra lateral das telas da conta (Perfil, T16), que ficam fora de
 * `/workspaces/:id`: a do último workspace usado (handoff 4d), ou a do
 * primeiro. Sem nenhum workspace, só a conta e o atalho para criar um.
 */
export function AccountSidebar() {
  const { data: workspaces } = useGetWorkspaces()
  if (!workspaces) return <WorkspaceSidebarSkeleton />

  // localStorage: a barra só monta no navegador (ClientOnly)
  const lastId = getLastWorkspaceId()
  const target =
    workspaces.find((workspace) => workspace.id === lastId) ?? workspaces[0]

  if (!target) {
    return (
      <>
        <div className="flex min-h-0 flex-1 flex-col gap-2 px-5 pt-5 text-sm">
          <span className="text-fg2">Você ainda não tem um workspace.</span>
          <Link href="/welcome" className="text-accent font-medium">
            Criar workspace
          </Link>
        </div>
        <AccountMenu />
      </>
    )
  }

  return (
    <WorkspaceIdContext.Provider value={target.id}>
      <WorkspaceSidebar />
    </WorkspaceIdContext.Provider>
  )
}
