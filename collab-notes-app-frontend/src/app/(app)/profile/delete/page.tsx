import type { Metadata } from 'next'
import { ClientOnly } from '@/components/client-only'
import {
  DeleteAccountScreen,
  DeleteAccountSkeleton,
} from '@/features/profile/components/delete-account-screen'

export const metadata: Metadata = {
  title: 'Excluir conta · Collab Notes',
}

export default function DeleteAccountPage() {
  return (
    <ClientOnly fallback={<DeleteAccountSkeleton />}>
      <DeleteAccountScreen />
    </ClientOnly>
  )
}
