import type { ReactNode } from 'react'
import { MEMBER_COLUMNS } from './member-row'

/**
 * A caixa da lista de Membros (handoff 3l): cabeçalho em mono no desktop
 * (Pessoa, Papel, Desde) e uma pessoa por linha. No celular não há
 * cabeçalho: cada pessoa é um bloco (6n).
 */
export function MembersList({ children }: { children: ReactNode }) {
  return (
    <div className="bg-surface border-line overflow-hidden rounded-xl border md:rounded-[10px]">
      <div
        aria-hidden="true"
        className={`${MEMBER_COLUMNS} text-fg3 hidden px-4.5 py-2.5 font-mono text-[10.5px] tracking-[.06em] uppercase`}
      >
        <span>Pessoa</span>
        <span>Papel</span>
        <span>Desde</span>
        <span />
      </div>
      <ul className="m-0 list-none p-0">{children}</ul>
    </div>
  )
}
