'use client'

import { notFound, usePathname } from 'next/navigation'
import { useClaimOfflinePages } from '@/hooks/use-claim-offline-pages'
import { useCurrentWorkspace } from '@/hooks/use-current-workspace'
import { usePageTree } from '@/hooks/use-page-tree'
import { useWorkspaceEvents } from '@/hooks/use-workspace-events'
import { pageIdFromPath } from '@/lib/routes'
import { usePageTreeState } from '../hooks/use-page-tree-state'
import { AccountMenu } from './account-menu'
import { PageTree } from './page-tree'
import { SidebarNav } from './sidebar-nav'
import { WorkspaceSwitcher } from './workspace-switcher'

/**
 * Navegação do workspace (T4), na barra lateral de todas as telas logadas
 * fora a boas-vindas: o seletor de workspace, as áreas, a árvore de páginas
 * e a conta.
 */
export function WorkspaceSidebar() {
  const { workspaceId, workspace, workspaces, missing, canEdit, isOwner } =
    useCurrentWorkspace()
  const { tree } = usePageTree(workspaceId)
  // A URL só se lê aqui, dentro do Suspense; o skeleton não pode lê-la
  const pathname = usePathname()
  // Dados offline de outra pessoa neste navegador saem logo na entrada
  useClaimOfflinePages()
  // O que outras pessoas mudam (árvore, lixeira, membros, nome) chega ao vivo
  useWorkspaceEvents(workspaceId)
  const treeState = usePageTreeState(
    workspaceId,
    tree,
    pageIdFromPath(pathname),
  )

  // Workspace que não existe ou de que a pessoa não é membro (T17)
  if (missing) notFound()

  return (
    <>
      <WorkspaceSwitcher current={workspace} workspaces={workspaces} />
      <SidebarNav
        workspaceId={workspaceId}
        pathname={pathname}
        isOwner={isOwner}
      />
      <PageTree
        workspaceId={workspaceId}
        tree={tree}
        canEdit={canEdit}
        state={treeState}
      />
      <AccountMenu />
    </>
  )
}

/**
 * A mesma barra antes de ler a URL (casca estática da pré-renderização):
 * as mesmas partes, com skeletons onde entra o dado.
 */
export function WorkspaceSidebarSkeleton() {
  return (
    <>
      <WorkspaceSwitcher />
      <SidebarNav isOwner={false} />
      <PageTree canEdit={false} />
      <AccountMenu />
    </>
  )
}
