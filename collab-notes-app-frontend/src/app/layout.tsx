import type { Metadata, Viewport } from 'next'
import { Schibsted_Grotesk, Space_Mono } from 'next/font/google'
import { THEME_SCRIPT } from '@/lib/theme'
import './globals.css'
import { Providers } from './providers'

// Tipografia do handoff: Schibsted Grotesk na interface e no texto,
// Space Mono em metadados, estados, papéis e código
const schibstedGrotesk = Schibsted_Grotesk({
  variable: '--font-schibsted-grotesk',
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
})

const spaceMono = Space_Mono({
  variable: '--font-space-mono',
  subsets: ['latin'],
  weight: ['400', '700'],
})

export const metadata: Metadata = {
  title: 'Collab Notes',
  description: 'Editor de documentos colaborativo em blocos',
}

// O teclado do celular encolhe a página em vez de cobrir o texto (o
// BlockNote pede isso para os menus e o cursor ficarem visíveis)
export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  interactiveWidget: 'resizes-content',
}

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    // O THEME_SCRIPT grava data-theme e color-scheme no <html> antes do
    // React; suppressHydrationWarning aceita essa diferença (só neste nó)
    <html
      lang="pt-BR"
      className={`${schibstedGrotesk.variable} ${spaceMono.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <head>
        {/* biome-ignore lint/security/noDangerouslySetInnerHtml: script fixo do próprio app (lib/theme.ts), sem dado de usuário */}
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body className="flex min-h-full flex-col">
        <Providers>{children}</Providers>
      </body>
    </html>
  )
}
