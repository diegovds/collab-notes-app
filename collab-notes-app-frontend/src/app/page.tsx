import type { Metadata } from 'next'
import { AccessSection } from '@/features/landing/components/access-section'
import { FaqSection } from '@/features/landing/components/faq-section'
import { Hero } from '@/features/landing/components/hero'
import { LandingFooter } from '@/features/landing/components/landing-footer'
import { LandingHeader } from '@/features/landing/components/landing-header'
import { PagesSection } from '@/features/landing/components/pages-section'
import { VersionsSection } from '@/features/landing/components/versions-section'

export const metadata: Metadata = {
  title: 'Collab Notes: editor de documentos em blocos para equipes',
  description:
    'Escreva com a equipe na mesma página, ao mesmo tempo, vendo o cursor de cada pessoa. Versões automáticas, lixeira e links de página.',
}

export default function Home() {
  return (
    <div className="bg-bg text-fg flex min-h-full flex-1 flex-col">
      <LandingHeader />
      <main className="flex-1">
        <Hero />
        <PagesSection />
        <AccessSection />
        <VersionsSection />
        <FaqSection />
      </main>
      <LandingFooter />
    </div>
  )
}
