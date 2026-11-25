import { Suspense } from 'react'
import { AppShell } from '@/components/layout/app-shell'
import {
  WorkspaceSidebar,
  WorkspaceSidebarSkeleton,
} from '@/features/workspaces/components/workspace-sidebar'

// O id do workspace só se conhece na requisição: a barra que lê a URL fica
// num Suspense, e a casca estática leva a mesma barra com skeletons
export default function WorkspaceLayout({
  children,
}: LayoutProps<'/workspaces/[workspaceId]'>) {
  return (
    <AppShell
      sidebar={
        <Suspense fallback={<WorkspaceSidebarSkeleton />}>
          <WorkspaceSidebar />
        </Suspense>
      }
    >
      {children}
    </AppShell>
  )
}
