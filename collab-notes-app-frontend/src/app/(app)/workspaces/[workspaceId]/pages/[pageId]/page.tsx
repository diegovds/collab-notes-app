import type { Metadata } from 'next'
import { ClientOnly } from '@/components/client-only'
import {
  PageScreen,
  PageScreenSkeleton,
} from '@/features/pages/components/page-screen'

export const metadata: Metadata = {
  title: 'Página · Collab Notes',
}

export default function Page() {
  return (
    <ClientOnly fallback={<PageScreenSkeleton />}>
      <PageScreen />
    </ClientOnly>
  )
}
