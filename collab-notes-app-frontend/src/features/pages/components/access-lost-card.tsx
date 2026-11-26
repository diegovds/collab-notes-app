'use client'

import type { CollabLock } from '../hooks/use-collab'
import { useLeaveLostPage } from '../hooks/use-leave-lost-page'

const TITLES: Record<CollabLock, string> = {
  noaccess: 'Você não tem mais acesso a esta página',
  deleted: 'Esta página foi excluída',
}

/**
 * Perda de acesso durante o uso (brief, seção 3.2; handoff 1i e 1j): o
 * cartão no centro, sobre o conteúdo esmaecido, com o motivo e o Voltar.
 */
export function AccessLostCard({ lock }: { lock: CollabLock }) {
  const leave = useLeaveLostPage()

  return (
    <div className="absolute inset-0 z-10 grid place-items-center p-6">
      <div
        role="alertdialog"
        aria-labelledby="access-lost-title"
        className="bg-surface border-line flex w-full max-w-[380px] flex-col gap-2.5 rounded-xl border p-7 shadow-[0_12px_40px_rgba(0,0,0,.14)]"
      >
        <span className="text-fg3 font-mono text-[10.5px] tracking-[.06em] uppercase">
          Edição interrompida
        </span>
        <h2
          id="access-lost-title"
          className="m-0 text-xl leading-[1.3] font-[650]"
        >
          {TITLES[lock]}
        </h2>
        <div className="mt-2.5 flex">
          <button
            type="button"
            // O único caminho daqui: o foco vai direto para ele
            ref={(button) => button?.focus()}
            onClick={leave}
            className="bg-fg text-bg h-9 cursor-pointer rounded-lg px-4 text-sm font-semibold"
          >
            Voltar
          </button>
        </div>
      </div>
    </div>
  )
}
