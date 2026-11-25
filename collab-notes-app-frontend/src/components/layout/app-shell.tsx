'use client'

import type { ReactNode } from 'react'
import { Toaster } from '@/components/ui/toaster'
import { NavDrawerContext, useNavDrawerState } from '@/hooks/use-nav-drawer'

type AppShellProps = {
  /** Barra lateral (navegação do workspace, T4) */
  sidebar: ReactNode
  children: ReactNode
}

/**
 * Moldura do app logado (handoff, "App desktop" e "Celular").
 * - Desktop: grid com a barra lateral de 256px e o conteúdo; cada coluna
 *   rola sozinha.
 * - Celular: só o conteúdo; a barra lateral vira a gaveta de 316px, aberta
 *   pelo ☰ do topo (AreaHeader), sobre um fundo escurecido.
 */
export function AppShell({ sidebar, children }: AppShellProps) {
  const drawer = useNavDrawerState()

  return (
    <NavDrawerContext value={drawer}>
      <div className="bg-bg text-fg grid h-dvh grid-cols-1 overflow-hidden leading-[normal] md:grid-cols-[256px_minmax(0,1fr)]">
        {drawer.open && (
          <button
            type="button"
            aria-label="Fechar menu"
            onClick={drawer.close}
            className="fixed inset-0 z-20 cursor-default bg-[rgba(8,18,18,.42)] md:hidden"
          />
        )}

        <aside
          aria-label="Navegação do workspace"
          className={[
            'bg-side border-line flex min-h-0 flex-col',
            // Celular: gaveta por cima do conteúdo; fechada, sai da tela e
            // do Tab (invisible)
            'fixed inset-y-0 left-0 z-30 w-[316px] max-w-[85vw] shadow-[12px_0_40px_rgba(0,0,0,.2)] transition-[translate,visibility] duration-200',
            drawer.open
              ? 'visible translate-x-0'
              : 'invisible -translate-x-full',
            // Desktop: coluna fixa do grid
            'md:visible md:static md:w-auto md:max-w-none md:translate-x-0 md:border-r md:shadow-none md:transition-none',
          ].join(' ')}
        >
          {sidebar}
        </aside>

        <main className="flex min-h-0 min-w-0 flex-col">{children}</main>
      </div>
      <Toaster />
    </NavDrawerContext>
  )
}
