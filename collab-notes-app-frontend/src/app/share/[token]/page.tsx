import type { Metadata } from 'next'
import { ClientOnly } from '@/components/client-only'
import {
  SharedPageScreen,
  SharedPageSkeleton,
} from '@/features/share/components/shared-page-screen'

export const metadata: Metadata = {
  title: 'Página compartilhada · Collab Notes',
  // Um link de compartilhamento não deve aparecer em buscadores
  robots: { index: false, follow: false },
}

// Fora dos grupos (guest) e (app): abre com ou sem sessão (CLAUDE.md)
export default function SharedPage() {
  return (
    <ClientOnly fallback={<SharedPageSkeleton />}>
      <SharedPageScreen />
    </ClientOnly>
  )
}
