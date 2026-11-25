'use client'

import type { ReactNode } from 'react'
import { useNavDrawer } from '@/hooks/use-nav-drawer'

type AreaHeaderProps = {
  /** O que vem antes da barra: o nome do workspace, ou "Conta" */
  prefix: ReactNode
  /** O nome da área: Início, Membros, Lixeira… */
  title: string
}

/**
 * Topo das telas de área (Início, Lixeira, Membros, Configurações, Perfil),
 * com 52px e borda inferior.
 * - Desktop: "Produto Atlas / Início".
 * - Celular: o ☰ que abre a gaveta de navegação e só o nome da área.
 */
export function AreaHeader({ prefix, title }: AreaHeaderProps) {
  const drawer = useNavDrawer()

  return (
    <header className="border-line flex h-13 shrink-0 items-center gap-1 border-b px-1 text-sm md:gap-2 md:px-6">
      <button
        type="button"
        aria-label="Abrir menu"
        aria-expanded={drawer.open}
        onClick={drawer.show}
        className="text-fg grid size-11 cursor-pointer place-items-center md:hidden"
      >
        <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true">
          <path
            d="M3 6h14M3 10h14M3 14h14"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
        </svg>
      </button>

      <span className="text-fg2 hidden min-w-0 truncate md:inline">
        {prefix}
      </span>
      <span aria-hidden="true" className="text-fg3 hidden md:inline">
        /
      </span>
      {/* Não é o título da tela: o h1 fica no conteúdo de cada área */}
      <span className="truncate text-base font-semibold md:text-sm md:font-medium">
        {title}
      </span>
    </header>
  )
}
