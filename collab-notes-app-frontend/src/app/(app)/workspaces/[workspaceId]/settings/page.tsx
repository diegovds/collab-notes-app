import type { Metadata } from 'next'
import { ClientOnly } from '@/components/client-only'
import {
  WorkspaceSettings,
  WorkspaceSettingsSkeleton,
} from '@/features/workspaces/components/workspace-settings'

export const metadata: Metadata = {
  title: 'Configurações · Collab Notes',
}

export default function SettingsPage() {
  return (
    <ClientOnly fallback={<WorkspaceSettingsSkeleton />}>
      <WorkspaceSettings />
    </ClientOnly>
  )
}
