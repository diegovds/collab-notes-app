import type { Metadata } from 'next'
import { ClientOnly } from '@/components/client-only'
import {
  WorkspaceHome,
  WorkspaceHomeSkeleton,
} from '@/features/workspaces/components/workspace-home'

export const metadata: Metadata = {
  title: 'Início · Collab Notes',
}

export default function WorkspaceHomePage() {
  return (
    <ClientOnly fallback={<WorkspaceHomeSkeleton />}>
      <WorkspaceHome />
    </ClientOnly>
  )
}
