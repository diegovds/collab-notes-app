import { ClientOnly } from '@/components/client-only'
import { AppShell } from '@/components/layout/app-shell'
import {
  WorkspaceSidebar,
  WorkspaceSidebarSkeleton,
} from '@/features/workspaces/components/workspace-sidebar'

// A barra depende da URL e dos dados da sessão: no servidor e na hidratação
// sai a mesma barra com skeletons (ClientOnly); a de verdade vem depois
export default function WorkspaceLayout({
  children,
}: LayoutProps<'/workspaces/[workspaceId]'>) {
  return (
    <AppShell
      sidebar={
        <ClientOnly fallback={<WorkspaceSidebarSkeleton />}>
          <WorkspaceSidebar />
        </ClientOnly>
      }
    >
      {children}
    </AppShell>
  )
}
