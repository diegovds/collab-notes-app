import type { Metadata } from 'next'
import { ClientOnly } from '@/components/client-only'
import {
  TrashScreen,
  TrashScreenSkeleton,
} from '@/features/trash/components/trash-screen'

export const metadata: Metadata = {
  title: 'Lixeira · Collab Notes',
}

export default function TrashPage() {
  return (
    <ClientOnly fallback={<TrashScreenSkeleton />}>
      <TrashScreen />
    </ClientOnly>
  )
}
