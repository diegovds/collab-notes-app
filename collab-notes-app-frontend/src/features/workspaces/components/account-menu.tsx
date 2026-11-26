'use client'

import Link from 'next/link'
import { useCallback, useRef, useState } from 'react'
import { PresenceAvatar, presenceHue } from '@/components/presence'
import { SignOutDialog } from '@/components/sign-out-dialog'
import { Popover, popoverItemClass } from '@/components/ui/popover'
import { Skeleton } from '@/components/ui/skeleton'
import { useCurrentUser } from '@/hooks/use-current-user'
import { useDismiss } from '@/hooks/use-dismiss'
import { useNavDrawer } from '@/hooks/use-nav-drawer'
import { useSignOutFlow } from '@/hooks/use-sign-out'
import { PROFILE_PATH } from '@/lib/routes'

/**
 * Rodapé da barra lateral (T4): avatar, nome e email de quem está logado.
 * Abre a conta: Perfil (T16) e Sair deste dispositivo.
 */
export function AccountMenu() {
  const { user } = useCurrentUser()
  const signOut = useSignOutFlow()
  const drawer = useNavDrawer()
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const close = useCallback(() => setOpen(false), [])
  useDismiss(ref, open, close)

  return (
    <div ref={ref} className="border-line relative border-t">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label="Conta"
        disabled={!user}
        onClick={() => setOpen(!open)}
        className="hover:bg-hover flex w-full cursor-pointer items-center gap-2.5 px-5 pt-3.5 pb-[max(14px,env(safe-area-inset-bottom))] text-left disabled:cursor-default md:px-4.5 md:py-3"
      >
        {user ? (
          <PresenceAvatar
            name={user.name}
            hue={presenceHue(user.id)}
            ring={false}
          />
        ) : (
          <Skeleton width={28} height={28} className="rounded-full" />
        )}
        <span className="flex min-w-0 flex-col">
          <span className="truncate text-sm font-medium md:text-[13px]">
            {user?.name ?? <Skeleton width="10ch" />}
          </span>
          <span className="text-fg3 truncate text-xs">
            {user?.email ?? <Skeleton width="16ch" />}
          </span>
        </span>
      </button>

      {open && (
        <Popover
          role="menu"
          className="right-2.5 bottom-[calc(100%+6px)] left-2.5"
        >
          <Link
            role="menuitem"
            href={PROFILE_PATH}
            onClick={() => {
              close()
              drawer.close()
            }}
            className={popoverItemClass}
          >
            Perfil
          </Link>
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              close()
              signOut.request()
            }}
            disabled={signOut.isPending}
            className={`${popoverItemClass} disabled:opacity-60`}
          >
            Sair
          </button>
        </Popover>
      )}

      <SignOutDialog
        open={signOut.confirming}
        onCancel={signOut.cancel}
        onConfirm={signOut.confirm}
      />
    </div>
  )
}
