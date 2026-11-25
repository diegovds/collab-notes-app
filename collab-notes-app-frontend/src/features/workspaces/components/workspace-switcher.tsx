'use client'

import Link from 'next/link'
import { useCallback, useRef, useState } from 'react'
import type { GetWorkspaces200Item } from '@/api/generated/model'
import { initials } from '@/components/presence'
import { RoleLabel } from '@/components/role-label'
import {
  Popover,
  PopoverDivider,
  PopoverLabel,
  popoverItemClass,
} from '@/components/ui/popover'
import { Skeleton } from '@/components/ui/skeleton'
import { useDismiss } from '@/hooks/use-dismiss'
import { useNavDrawer } from '@/hooks/use-nav-drawer'
import { workspacePath } from '@/lib/routes'
import { CreateWorkspaceDialog } from './create-workspace-dialog'

type WorkspaceSwitcherProps = {
  /** undefined enquanto a lista carrega */
  current?: GetWorkspaces200Item
  workspaces?: GetWorkspaces200Item[]
}

/**
 * Topo da barra lateral (T4, handoff 2a): o workspace atual e o papel da
 * pessoa nele. Abre a lista de todos os workspaces dela, cada um com o
 * papel, e o Criar workspace (T7).
 */
export function WorkspaceSwitcher({
  current,
  workspaces,
}: WorkspaceSwitcherProps) {
  const drawer = useNavDrawer()
  const [open, setOpen] = useState(false)
  const [creating, setCreating] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const close = useCallback(() => setOpen(false), [])
  useDismiss(ref, open, close)

  return (
    <div ref={ref} className="relative px-2 pt-3 pb-1.5 md:px-2.5">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        disabled={!current}
        onClick={() => setOpen(!open)}
        className="text-fg hover:bg-hover flex w-full cursor-pointer items-center gap-2.5 rounded-lg p-2 text-left disabled:cursor-default"
      >
        {current ? (
          <Monogram name={current.name} selected large />
        ) : (
          <Skeleton width={30} height={30} className="rounded-lg" />
        )}
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="truncate text-[15px] font-semibold md:text-sm">
            {current?.name ?? <Skeleton width="11ch" />}
          </span>
          <span className="flex">
            {current ? (
              <RoleLabel role={current.role} />
            ) : (
              <Skeleton width="6ch" height="10.5px" />
            )}
            {/* No celular não há o ícone de trocar: o texto diz (6f) */}
            <span className="text-fg3 font-mono text-[10px] tracking-[.05em] uppercase md:hidden">
              &nbsp;· trocar
            </span>
          </span>
        </span>
        <svg
          aria-hidden="true"
          width="12"
          height="12"
          viewBox="0 0 12 12"
          className="text-fg3 hidden shrink-0 md:block"
        >
          <path
            d="M3.5 4.5L6 2l2.5 2.5M3.5 7.5L6 10l2.5-2.5"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </button>

      {open && current && workspaces && (
        <Popover
          role="menu"
          className="top-[calc(100%-4px)] left-2.5 w-[290px]"
        >
          <PopoverLabel>Seus workspaces</PopoverLabel>
          {workspaces.map((workspace) => {
            const selected = workspace.id === current.id
            return (
              <Link
                key={workspace.id}
                role="menuitem"
                href={workspacePath(workspace.id)}
                aria-current={selected ? 'page' : undefined}
                onClick={() => {
                  close()
                  drawer.close()
                }}
                className={`${popoverItemClass} ${selected ? 'bg-hover' : ''}`}
              >
                <Monogram name={workspace.name} selected={selected} />
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate font-medium">{workspace.name}</span>
                  <RoleLabel role={workspace.role} className="text-[10px]" />
                </span>
                {selected && (
                  <span aria-hidden="true" className="text-accent font-bold">
                    ✓
                  </span>
                )}
              </Link>
            )
          })}
          <PopoverDivider />
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              close()
              setCreating(true)
            }}
            className={`${popoverItemClass} text-fg2`}
          >
            <span aria-hidden="true" className="w-7 text-center text-base">
              +
            </span>
            Criar workspace
          </button>
        </Popover>
      )}

      <CreateWorkspaceDialog
        open={creating}
        onClose={() => {
          setCreating(false)
          drawer.close()
        }}
      />
    </div>
  )
}

type MonogramProps = {
  name: string
  /** O workspace atual: preenchido; os outros, contornados */
  selected?: boolean
  /** 30px no topo da barra (32 no celular); 28 na lista */
  large?: boolean
}

function Monogram({ name, selected = false, large = false }: MonogramProps) {
  return (
    <span
      aria-hidden="true"
      className={[
        'grid shrink-0 place-items-center font-bold',
        large
          ? 'size-8 rounded-lg text-xs md:size-7.5 md:text-[13px]'
          : 'size-7 rounded-[7px] text-[11px]',
        selected ? 'bg-fg text-bg' : 'border-line bg-side text-fg border',
      ].join(' ')}
    >
      {initials(name)}
    </span>
  )
}
