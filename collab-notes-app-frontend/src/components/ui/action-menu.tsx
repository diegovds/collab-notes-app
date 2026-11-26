'use client'

import type { ComponentProps, ReactNode, RefObject } from 'react'
import { createPortal } from 'react-dom'
import type { MenuPosition } from '@/hooks/use-anchored-menu'

type ActionMenuProps = {
  /** null: fechado */
  position: MenuPosition | null
  menuRef: RefObject<HTMLDivElement | null>
  /** Título do bottom sheet no celular (ex.: "📅 Planejamento Q1") */
  title: ReactNode
  onClose: () => void
  children: ReactNode
}

/**
 * Menu de ações de um item (handoff 2b; no celular, o bottom sheet das ações
 * da página, 6g).
 * - Desktop: caixa de 220px logo abaixo do botão que abriu, itens de 13,5px.
 * - Celular: folha presa embaixo, com o título e linhas de 52px.
 * Fica num portal, para não ser cortado pela rolagem da árvore nem preso à
 * gaveta de navegação.
 */
export function ActionMenu({
  position,
  menuRef,
  title,
  onClose,
  children,
}: ActionMenuProps) {
  if (!position) return null

  return createPortal(
    <>
      {/* Fundo escurecido só no celular; tocar nele fecha */}
      <button
        type="button"
        aria-label="Fechar menu"
        onClick={onClose}
        className="fixed inset-0 z-50 cursor-default bg-[rgba(8,18,18,.42)] md:hidden"
      />
      <div
        ref={menuRef}
        role="menu"
        style={{ top: position.top, left: position.left }}
        className={[
          // Fica fora do AppShell (portal): a altura de linha do protótipo vem aqui
          'bg-surface text-fg fixed z-50 flex flex-col leading-[normal]',
          // Celular: folha de baixo (vence o top/left do style)
          'max-md:top-auto! max-md:right-0 max-md:bottom-0 max-md:left-0! max-md:max-h-[85dvh] max-md:overflow-auto max-md:rounded-t-[18px] max-md:px-2 max-md:pt-2 max-md:pb-[max(30px,env(safe-area-inset-bottom))] max-md:text-base',
          // Desktop: caixa de 220px ancorada ao botão (top/left do style)
          'md:border-line md:w-[220px] md:gap-px md:rounded-[10px] md:border md:p-1.5 md:text-[13.5px] md:shadow-[0_16px_40px_rgba(0,0,0,.18)]',
        ].join(' ')}
      >
        <span
          aria-hidden="true"
          className="bg-line mb-2 h-1 w-9 self-center rounded-sm md:hidden"
        />
        <span className="text-fg2 truncate px-3.5 pt-1.5 pb-2.5 text-sm font-semibold md:hidden">
          {title}
        </span>
        {children}
      </div>
    </>,
    document.body,
  )
}

/** Item do menu: 52px no celular; padding 7×10 e raio 6 no desktop. */
export function ActionMenuItem({
  danger = false,
  className = '',
  ...props
}: ComponentProps<'button'> & { danger?: boolean }) {
  return (
    <button
      type="button"
      role="menuitem"
      {...props}
      className={`border-line hover:bg-hover flex h-13 w-full cursor-pointer items-center border-t px-3.5 text-left md:h-auto md:rounded-md md:border-t-0 md:px-2.5 md:py-1.75 ${danger ? 'text-danger' : ''} ${className}`}
    />
  )
}

export function ActionMenuDivider() {
  return (
    <div aria-hidden="true" className="bg-line my-1 hidden h-px md:block" />
  )
}
