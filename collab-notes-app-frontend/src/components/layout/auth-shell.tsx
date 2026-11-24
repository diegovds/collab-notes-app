import type { ReactNode } from 'react'
import { Brand } from '@/components/brand'

type AuthShellProps = {
  title: string
  /** Linha sob o título (ex.: boas-vindas) */
  lead?: string
  children: ReactNode
}

/**
 * Moldura das telas fora do app (T1, T2, T3, T13, T17): marca no topo à
 * esquerda e uma coluna central de 400px. No desktop a coluna fica centrada
 * na vertical; no celular, no topo, com o título de 28px.
 */
export function AuthShell({ title, lead, children }: AuthShellProps) {
  return (
    <div className="bg-bg text-fg flex min-h-full flex-1 flex-col">
      <header className="px-5 py-4 sm:px-8 sm:py-6">
        <Brand />
      </header>
      <main className="flex flex-1 items-start justify-center px-5 pt-6 pb-10 sm:items-center sm:px-8 sm:pb-24">
        <div className="flex w-full max-w-100 flex-col gap-5">
          <div className="flex flex-col gap-2">
            <h1 className="m-0 text-[28px] leading-[1.15] font-bold tracking-[-0.02em] sm:text-[32px]">
              {title}
            </h1>
            {lead && (
              <p className="text-fg2 m-0 text-[15px] leading-[1.6]">{lead}</p>
            )}
          </div>
          {children}
        </div>
      </main>
    </div>
  )
}
