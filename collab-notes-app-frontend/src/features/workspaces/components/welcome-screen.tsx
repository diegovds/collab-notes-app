'use client'

import { AuthShell } from '@/components/layout/auth-shell'
import { SignOutDialog } from '@/components/sign-out-dialog'
import { Skeleton } from '@/components/ui/skeleton'
import { useClaimOfflinePages } from '@/hooks/use-claim-offline-pages'
import { useCurrentUser } from '@/hooks/use-current-user'
import { useSignOutFlow } from '@/hooks/use-sign-out'
import { useWelcomeGuard } from '../hooks/use-welcome-guard'
import { CreateWorkspaceForm } from './create-workspace-form'

/** T3: boas-vindas de quem ainda não tem workspace (handoff 5i e 6c). */
export function WelcomeScreen() {
  const { user } = useCurrentUser()
  const signOut = useSignOutFlow()
  // Dados offline de outra pessoa neste navegador saem logo na entrada
  useClaimOfflinePages()
  const { redirecting } = useWelcomeGuard()

  const firstName = user?.name.split(' ')[0]
  const email = user ? user.email : <Skeleton width="16ch" />

  return (
    <AuthShell
      wide
      title={
        <>
          Boas-vindas, {firstName ?? <Skeleton width="3.5ch" height="0.9em" />}
        </>
      }
      lead="Para começar, crie seu primeiro workspace. Você será owner dele."
      aside={
        <span className="text-fg2 flex items-center gap-3.5 text-[13px]">
          {/* No celular só aparece o Sair (6c) */}
          <span className="hidden sm:inline">{email}</span>
          <button
            type="button"
            onClick={signOut.request}
            disabled={signOut.isPending}
            className="text-fg cursor-pointer font-medium disabled:opacity-60"
          >
            Sair
          </button>
        </span>
      }
    >
      {redirecting ? null : (
        <>
          <CreateWorkspaceForm />

          <div className="bg-side border-line flex flex-col gap-1.5 rounded-[10px] border px-4.5 py-4">
            <span className="text-sm font-semibold">
              Vai trabalhar no workspace de outra pessoa?
            </span>
            <span className="text-fg2 text-[13.5px] leading-[1.55]">
              Passe seu email,{' '}
              <strong className="text-fg font-semibold">{email}</strong>, para
              quem é owner dele. Não existe convite por link: o owner adiciona
              você direto.
            </span>
          </div>
        </>
      )}
      <SignOutDialog
        open={signOut.confirming}
        onCancel={signOut.cancel}
        onConfirm={signOut.confirm}
      />
    </AuthShell>
  )
}
