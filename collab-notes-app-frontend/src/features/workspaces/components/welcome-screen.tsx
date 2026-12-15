'use client'

import { useState } from 'react'
import { AuthShell } from '@/components/layout/auth-shell'
import { SignOutDialog } from '@/components/sign-out-dialog'
import { Skeleton } from '@/components/ui/skeleton'
import { useClaimOfflinePages } from '@/hooks/use-claim-offline-pages'
import { useCurrentUser } from '@/hooks/use-current-user'
import { useSignOutFlow } from '@/hooks/use-sign-out'
import { useWelcomeGuard } from '../hooks/use-welcome-guard'
import { CreateWorkspaceForm } from './create-workspace-form'
import { WorkspacePreview } from './workspace-preview'

/**
 * T3: primeiro workspace de quem ainda não tem nenhum. No desktop, a barra
 * lateral do workspace aparece à direita e acompanha o nome digitado.
 */
export function WelcomeScreen() {
  const { user } = useCurrentUser()
  const signOut = useSignOutFlow()
  // Dados offline de outra pessoa neste navegador saem logo na entrada
  useClaimOfflinePages()
  const { redirecting } = useWelcomeGuard()
  // Só para a prévia: o valor do formulário continua no React Hook Form
  const [previewName, setPreviewName] = useState('')

  const email = user ? user.email : <Skeleton width="16ch" />

  return (
    <AuthShell
      wide
      title="Seu primeiro workspace"
      lead="É onde ficam as páginas da equipe. Você será owner: dá nome, chama as pessoas pelo email e escolhe o papel de cada uma."
      visual={<WorkspacePreview name={previewName} user={user} />}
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
          <CreateWorkspaceForm onNameChange={setPreviewName} />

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
