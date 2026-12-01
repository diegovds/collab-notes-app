import type { Metadata } from 'next'
import { ClientOnly } from '@/components/client-only'
import {
  ProfileScreen,
  ProfileScreenSkeleton,
} from '@/features/profile/components/profile-screen'

export const metadata: Metadata = {
  title: 'Perfil · Collab Notes',
}

export default function ProfilePage() {
  return (
    <ClientOnly fallback={<ProfileScreenSkeleton />}>
      <ProfileScreen />
    </ClientOnly>
  )
}
