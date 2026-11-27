import type { Metadata } from 'next'
import { ClientOnly } from '@/components/client-only'
import {
  MembersScreen,
  MembersScreenSkeleton,
} from '@/features/members/components/members-screen'

export const metadata: Metadata = {
  title: 'Membros · Collab Notes',
}

export default function MembersPage() {
  return (
    <ClientOnly fallback={<MembersScreenSkeleton />}>
      <MembersScreen />
    </ClientOnly>
  )
}
