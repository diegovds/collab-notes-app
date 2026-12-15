'use client'

import { notFound } from 'next/navigation'
import type { ReactNode } from 'react'
import { AreaHeader } from '@/components/layout/area-header'
import { Button } from '@/components/ui/button'
import { ConfirmDialog, ConfirmText } from '@/components/ui/confirm-dialog'
import { Skeleton } from '@/components/ui/skeleton'
import { useCurrentWorkspace } from '@/hooks/use-current-workspace'
import { useDeleteWorkspace } from '../hooks/use-delete-workspace'
import { useRenameWorkspaceForm } from '../hooks/use-rename-workspace-form'
import { WORKSPACE_NAME_HINT } from '../schemas'

/**
 * T15: Configurações do workspace (handoff 4b e 4c), só para owner: para os
 * outros papéis a área nem aparece na navegação, e o endereço direto cai no
 * "não encontrado" (como o resto do que a pessoa não pode ver).
 */
export function WorkspaceSettings() {
  const { workspace, isOwner } = useCurrentWorkspace()

  if (!workspace) return <WorkspaceSettingsSkeleton />
  if (!isOwner) notFound()

  return (
    <SettingsFrame workspaceName={workspace.name}>
      <RenameCard workspace={workspace} />
      <DeleteCard workspace={workspace} />
    </SettingsFrame>
  )
}

export function WorkspaceSettingsSkeleton() {
  return (
    <SettingsFrame>
      <Card>
        <span className="text-[15px]">
          <Skeleton width="5ch" />
        </span>
        <Skeleton width="100%" height={38} className="rounded-[7px]" />
        <span className="text-[12.5px]">
          <Skeleton width="40ch" />
        </span>
      </Card>
      <div className="border-line h-24 rounded-[10px] border" />
    </SettingsFrame>
  )
}

function SettingsFrame({
  workspaceName,
  children,
}: {
  workspaceName?: string
  children: ReactNode
}) {
  return (
    <>
      <AreaHeader
        prefix={workspaceName ?? <Skeleton width="12ch" />}
        title="Configurações"
      />
      <div className="min-h-0 flex-1 overflow-auto">
        <div className="mx-auto box-content flex max-w-180 flex-col gap-4 p-4 md:gap-6 md:p-12">
          {/* No celular o topo já diz "Configurações" */}
          <h1 className="m-0 mb-1 text-[30px] font-semibold tracking-[-0.02em] max-md:sr-only">
            Configurações do workspace
          </h1>
          {children}
        </div>
      </div>
    </>
  )
}

function Card({ children }: { children: ReactNode }) {
  return (
    <div className="bg-surface border-line flex flex-col gap-2.5 rounded-[10px] border p-4 md:p-5">
      {children}
    </div>
  )
}

/** Nome (4b): 1 a 120 caracteres; todos veem o novo na hora. */
function RenameCard({
  workspace,
}: {
  workspace: { id: string; name: string }
}) {
  const { register, error, onSubmit, isSubmitting } =
    useRenameWorkspaceForm(workspace)

  return (
    <form noValidate onSubmit={onSubmit}>
      <Card>
        <label htmlFor="workspace-name" className="text-[15px] font-semibold">
          Nome
        </label>
        <div className="flex gap-2">
          <input
            id="workspace-name"
            autoComplete="off"
            aria-invalid={error ? true : undefined}
            aria-describedby="workspace-name-hint"
            readOnly={isSubmitting}
            {...register('name')}
            className={`bg-bg text-fg h-11 min-w-0 flex-1 rounded-[7px] border px-3 text-sm outline-none md:h-9.5 ${error ? 'border-danger' : 'border-line focus:border-accent'}`}
          />
          <Button
            type="submit"
            disabled={isSubmitting}
            className="h-11 shrink-0 md:h-9.5"
          >
            Salvar
          </Button>
        </div>
        <span
          id="workspace-name-hint"
          className={`text-[12.5px] ${error ? 'text-danger' : 'text-fg3'}`}
        >
          {error ??
            `${WORKSPACE_NAME_HINT}. Todos os membros veem o nome novo na hora.`}
        </span>
      </Card>
    </form>
  )
}

/** Excluir (4b e 4c): definitivo, confirmado digitando o nome. */
function DeleteCard({
  workspace,
}: {
  workspace: { id: string; name: string }
}) {
  const remove = useDeleteWorkspace(workspace)

  return (
    <div className="flex flex-col gap-4 rounded-[10px] border border-[color-mix(in_oklch,var(--danger)_45%,transparent)] p-4 md:flex-row md:items-center md:gap-5 md:p-5">
      <div className="flex flex-1 flex-col gap-1.5">
        <span className="text-[15px] font-semibold">Excluir workspace</span>
        <span className="text-fg2 text-[13.5px] leading-[1.55]">
          Exclui de forma definitiva todas as páginas, versões e links. Quem
          estiver com páginas abertas é desconectado.
        </span>
      </div>
      <Button
        variant="danger"
        onClick={remove.open}
        className="h-11 shrink-0 whitespace-nowrap md:h-9"
      >
        Excluir workspace…
      </Button>

      <ConfirmDialog
        open={remove.confirming}
        title={`Excluir “${workspace.name}”?`}
        confirmLabel="Excluir workspace"
        width={440}
        confirmDisabled={!remove.matches}
        pending={remove.pending}
        onConfirm={remove.confirm}
        onCancel={remove.cancel}
      >
        <ConfirmText>
          Isso apaga de forma definitiva todas as páginas, versões e links.
          Todos os membros perdem o acesso, e quem estiver com uma página aberta
          é desconectado.
        </ConfirmText>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="delete-confirmation" className="text-[13px]">
            Digite <strong className="font-semibold">{workspace.name}</strong>{' '}
            para confirmar
          </label>
          <input
            id="delete-confirmation"
            autoComplete="off"
            spellCheck={false}
            {...remove.register('confirmation')}
            className="bg-bg text-fg border-line focus:border-accent h-9.5 rounded-[7px] border px-3 text-sm outline-none"
          />
        </div>
      </ConfirmDialog>
    </div>
  )
}
