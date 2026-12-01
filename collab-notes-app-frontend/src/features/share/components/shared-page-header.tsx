'use client'

import Link from 'next/link'
import { useRef } from 'react'
import { ConnectionStatus } from '@/components/connection-status'
import { PageIcon } from '@/components/page-icon'
import { PeopleOnPage } from '@/components/people-on-page'
import { PresenceAvatar } from '@/components/presence'
import { RoleBadge } from '@/components/role-label'
import { Skeleton } from '@/components/ui/skeleton'
import type { Collaborator } from '@/hooks/use-presence'
import type { ConnectionStatus as Status } from '@/lib/collab'
import { GUEST_LABEL } from '../guest'
import type { Guest } from '../hooks/use-guest'
import { NicknamePopover } from './nickname-popover'

type SharedPageHeaderProps = {
  /** undefined enquanto carrega */
  page?: { title: string; icon: string | null; role: 'viewer' | 'editor' }
  /** A conexão ao vivo; null quando o link deixou de valer (some o estado) */
  live: {
    status: Status
    people: Collaborator[]
    guest: Guest
  } | null
}

/**
 * O topo da página pública (T12, handoff 5j e 6m): ícone, título e o papel
 * do link (fixos). Ao vivo: o estado da conexão, quem está na página e o
 * apelido do convidado, que abre "Como você quer aparecer?". Sempre:
 * "Criar conta". Sem árvore, navegação ou ações de página.
 */
export function SharedPageHeader({ page, live }: SharedPageHeaderProps) {
  const triggerRef = useRef<HTMLButtonElement>(null)
  const dimmed = live?.status === 'offline' || live?.status === 'reconnecting'

  return (
    <header className="border-line relative flex shrink-0 flex-wrap items-center gap-x-3.5 gap-y-2.5 border-b px-5 py-3 md:px-7 md:py-3.5">
      <div className="flex min-w-0 flex-[1_1_220px] items-center gap-2.5">
        {page ? (
          <>
            <PageIcon icon={page.icon} size="md" />
            <span className="truncate text-[15px] font-semibold">
              {page.title}
            </span>
            <RoleBadge value={page.role} className="shrink-0" />
          </>
        ) : (
          <Skeleton width="16ch" height={18} />
        )}
      </div>

      <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-2">
        {live && (
          <>
            <ConnectionStatus status={live.status} compact dotOnlyOnPhone />
            <PeopleOnPage people={live.people} dimmed={dimmed} size={28} />
            <button
              ref={triggerRef}
              type="button"
              aria-haspopup="dialog"
              aria-expanded={live.guest.editing}
              title="Escolher como você aparece"
              onClick={
                live.guest.editing
                  ? live.guest.cancelEditing
                  : live.guest.startEditing
              }
              className="border-line bg-surface text-fg flex h-8 shrink-0 cursor-pointer items-center gap-2 rounded-full border py-0 pr-2.5 pl-1 text-[13px] font-medium whitespace-nowrap"
            >
              <PresenceAvatar
                name={live.guest.user.name}
                hue={live.guest.user.hue}
                size={24}
                ring={false}
              />
              {live.guest.nickname ? (
                <>
                  <span className="max-w-32 truncate">
                    {live.guest.nickname}
                  </span>
                  <span className="text-fg3 font-mono text-[10.5px] font-normal">
                    · {GUEST_LABEL}
                  </span>
                </>
              ) : (
                <span className="text-fg3 font-mono text-[10.5px] font-normal">
                  {GUEST_LABEL}
                </span>
              )}
            </button>
          </>
        )}
        <Link
          href="/sign-up"
          className="text-accent text-[13.5px] font-medium whitespace-nowrap"
        >
          Criar conta
        </Link>
      </div>

      {live?.guest.editing && (
        <NicknamePopover guest={live.guest} triggerRef={triggerRef} />
      )}
    </header>
  )
}
