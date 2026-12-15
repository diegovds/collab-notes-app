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
  /**
   * Peça do produto num painel à direita, só a partir de 1024px (login,
   * cadastro e boas-vindas). No celular fica só o formulário.
   */
  visual?: ReactNode
  children: ReactNode
}

/**
 * Moldura das telas fora do app (T1, T2, T3, T13, T17): marca no topo à
 * esquerda e uma coluna central de 400px (480 na boas-vindas). No desktop a
 * coluna fica centrada na vertical; no celular, no topo, com o título de 28px.
 * Com `visual`, a tela se divide em duas metades no desktop: o formulário à
 * esquerda e o painel (fundo --side) à direita, com a altura toda.
 */
export function AuthShell({
  title,
  lead,
  aside,
  wide = false,
  visual,
  children,
}: AuthShellProps) {
  return (
    <div
      className={`bg-bg text-fg flex min-h-full flex-1 ${visual ? 'lg:grid lg:grid-cols-2' : ''}`}
    >
      <div className="flex min-w-0 flex-1 flex-col">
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
      {visual && (
        <div
          aria-hidden="true"
          className="bg-side border-line hidden items-center justify-center border-l p-12 lg:flex"
        >
          {visual}
        </div>
      )}
    </div>
  )
}
