import type { ComponentProps } from 'react'

/**
 * Caixa de menu do handoff (seletor de workspace, menu da conta, ⋯ da
 * página): fundo surface, borda, raio 10, padding 6 e a sombra de menus.
 * Quem usa posiciona (`className`) e controla a abertura (useDismiss).
 */
export function Popover({ className = '', ...props }: ComponentProps<'div'>) {
  return (
    <div
      {...props}
      className={`bg-surface border-line absolute z-40 flex flex-col gap-0.5 rounded-[10px] border p-1.5 shadow-[0_16px_40px_rgba(0,0,0,.18)] ${className}`}
    />
  )
}

/** Rótulo de seção dentro do menu ("Seus workspaces"), em mono. */
export function PopoverLabel({ children }: { children: string }) {
  return (
    <span className="text-fg3 px-2.5 pt-2 pb-1.5 font-mono text-[10.5px] tracking-[.06em] uppercase">
      {children}
    </span>
  )
}

export function PopoverDivider() {
  return <div aria-hidden="true" className="bg-line mx-0 my-1 h-px" />
}

/** Classes de um item do menu (link ou botão): 14px, raio 7, hover. */
export const popoverItemClass =
  'flex w-full cursor-pointer items-center gap-2.5 rounded-[7px] px-2.5 py-2 text-left text-sm text-fg hover:bg-hover'
