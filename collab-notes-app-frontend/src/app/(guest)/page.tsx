import type { Metadata } from 'next'
import { CtaSection } from '@/features/landing/components/cta-section'
import { FeaturesSection } from '@/features/landing/components/features-section'
import { Hero } from '@/features/landing/components/hero'
import { LandingFooter } from '@/features/landing/components/landing-footer'
import { LandingHeader } from '@/features/landing/components/landing-header'

export const metadata: Metadata = {
  title: 'Collab Notes: páginas que a equipe escreve ao mesmo tempo',
  description:
    'Cada pessoa vê o cursor das outras enquanto edita, e as versões se gravam sozinhas. As páginas ficam numa árvore, separadas por workspace.',
}

// Landing (handoff 7a–7c). Só para visitantes: no grupo (guest), quem tem
// sessão vai ao último workspace usado ou à boas-vindas
export default function LandingPage() {
  return (
    <div className="bg-bg text-fg flex min-h-full flex-1 flex-col leading-[normal]">
      <LandingHeader />
      <main className="flex-1">
        <Hero />
        <FeaturesSection />
        <CtaSection />
      </main>
      <LandingFooter />
    </div>
  )
}
