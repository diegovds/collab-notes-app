import type { Metadata } from 'next'
import { Schibsted_Grotesk, Space_Mono } from 'next/font/google'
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

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html
      lang="pt-BR"
      className={`${schibstedGrotesk.variable} ${spaceMono.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col">
        <Providers>{children}</Providers>
      </body>
    </html>
  )
}
