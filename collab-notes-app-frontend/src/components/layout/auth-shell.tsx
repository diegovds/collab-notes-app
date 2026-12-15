import type { ReactNode } from 'react'
import { Brand } from '@/components/brand'

type AuthShellProps = {
  /** Texto ou nó (ex.: com um Skeleton no lugar do nome que carrega) */
  title: ReactNode
  /** Linha sob o título (ex.: boas-vindas) */
  lead?: string
  /** Topo à direita (ex.: email e Sair na boas-vindas) */
  aside?: ReactNode
  /** Coluna de 480px (boas-vindas) em vez de 400px */
  wide?: boolean
  children: ReactNode
}

/**
 * Moldura das telas fora do app (T1, T2, T3, T13, T17): marca no topo à
 * esquerda e uma coluna central de 400px (480 na boas-vindas). No desktop a
 * coluna fica centrada na vertical; no celular, no topo, com o título de 28px.
 */
export function AuthShell({
  title,
  lead,
  aside,
  wide = false,
  children,
}: AuthShellProps) {
  return (
    <div className="bg-bg text-fg flex min-h-full flex-1 flex-col">
      <header className="flex items-center justify-between gap-3 px-5 py-4 sm:px-8 sm:py-6">
        <Brand />
        {aside}
      </header>
      <main className="flex flex-1 items-start justify-center px-5 pt-6 pb-10 sm:items-center sm:px-8 sm:pb-24">
        <div
          className={`flex w-full flex-col gap-5 ${wide ? 'max-w-120' : 'max-w-100'}`}
        >
          <div className="flex flex-col gap-2">
            <h1 className="m-0 text-[28px] leading-[1.15] font-semibold tracking-[-0.02em] sm:text-[32px]">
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
