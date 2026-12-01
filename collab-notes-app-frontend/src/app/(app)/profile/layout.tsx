import type { ReactNode } from 'react'
import { ClientOnly } from '@/components/client-only'
import { AppShell } from '@/components/layout/app-shell'
import { AccountSidebar } from '@/features/workspaces/components/account-sidebar'
import { WorkspaceSidebarSkeleton } from '@/features/workspaces/components/workspace-sidebar'

// As telas da conta (T16) ficam fora de um workspace, mas com a barra
// lateral do último usado (handoff 4d)
export default function ProfileLayout({ children }: { children: ReactNode }) {
  return (
    <AppShell
      sidebar={
        <ClientOnly fallback={<WorkspaceSidebarSkeleton />}>
          <AccountSidebar />
        </ClientOnly>
      }
    >
      {children}
    </AppShell>
  )
}
