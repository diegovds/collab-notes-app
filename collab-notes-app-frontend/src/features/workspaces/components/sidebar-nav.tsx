'use client'

import Link from 'next/link'
import { useNavDrawer } from '@/hooks/use-nav-drawer'
import {
  membersPath,
  settingsPath,
  trashPath,
  workspacePath,
} from '@/lib/routes'

type SidebarNavProps = {
  /** undefined na casca estática, antes de ler a URL */
  workspaceId?: string
  /** A URL atual, para marcar a área ativa */
  pathname?: string
  /** Configurações é só do owner: para os outros papéis, a área some */
  isOwner: boolean
}

const AREAS = [
  { label: 'Início', href: workspacePath },
  { label: 'Membros', href: membersPath },
  { label: 'Lixeira', href: trashPath },
] as const

/** As áreas do workspace na barra lateral (T4). */
export function SidebarNav({
  workspaceId,
  pathname,
  isOwner,
}: SidebarNavProps) {
  const drawer = useNavDrawer()

  const areas = isOwner
    ? [...AREAS, { label: 'Configurações', href: settingsPath }]
    : AREAS

  return (
    <nav aria-label="Áreas do workspace" className="px-2 pb-2.5 md:px-2.5">
      <ul className="text-fg2 flex flex-col gap-px text-[15px] md:text-sm/[normal]">
        {areas.map(({ label, href }) => {
          const itemClass =
            'flex h-11 items-center rounded-md px-3 md:h-auto md:px-2.5 md:py-1.5'

          if (!workspaceId) {
            return (
              <li key={label}>
                <span className={itemClass}>{label}</span>
              </li>
            )
          }

          const target = href(workspaceId)
          const active = pathname === target
          return (
            <li key={label}>
              <Link
                href={target}
                aria-current={active ? 'page' : undefined}
                onClick={drawer.close}
                className={`${itemClass} ${active ? 'bg-active text-fg' : 'hover:bg-hover'}`}
              >
                {label}
              </Link>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
