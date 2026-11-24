import type { Metadata } from 'next'
import { WelcomeScreen } from '@/features/workspaces/components/welcome-screen'

export const metadata: Metadata = {
  title: 'Boas-vindas · Collab Notes',
}

export default function WelcomePage() {
  return <WelcomeScreen />
}
