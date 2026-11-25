import type { Metadata } from 'next'
import { Suspense } from 'react'
import {
  WorkspaceHome,
  WorkspaceHomeSkeleton,
} from '@/features/workspaces/components/workspace-home'

export const metadata: Metadata = {
  title: 'Início · Collab Notes',
}

export default function WorkspaceHomePage() {
  return (
    <Suspense fallback={<WorkspaceHomeSkeleton />}>
      <WorkspaceHome />
    </Suspense>
  )
}
