'use client'

import { type ReactNode, useState } from 'react'
import { AreaHeader } from '@/components/layout/area-header'
import { ConfirmDialog, ConfirmText } from '@/components/ui/confirm-dialog'
import { Skeleton } from '@/components/ui/skeleton'
import { useCurrentWorkspace } from '@/hooks/use-current-workspace'
import { useChangeMemberRole } from '../hooks/use-change-member-role'
import { useMembers } from '../hooks/use-members'
import { useRemoveMember } from '../hooks/use-remove-member'
import { firstName, type Member, memberRowRules } from '../member-rules'
import { AddMemberForm } from './add-member-form'
import { MemberRow, MemberRowSkeleton } from './member-row'
import { MembersList } from './members-list'

const SKELETON_ROWS = 4

/**
 * T14: Membros do workspace (handoff 3l–3q; celular 6n). Todos veem quem
 * está no workspace; só o owner adiciona, muda papéis e remove. O próprio
 * owner sai pela linha dele, se houver outro owner.
 */
export function MembersScreen() {
  const { workspaceId, workspace, isOwner } = useCurrentWorkspace()
  const { members, meId, ownerCount } = useMembers(workspaceId)
  const changeRole = useChangeMemberRole(workspaceId, meId)
  const remove = useRemoveMember(workspaceId, meId)
  // Quem está para sair ou ser removido (a confirmação aberta)
  const [confirming, setConfirming] = useState<Member | null>(null)

  const ready = members && workspace
  const leaving = confirming?.userId === meId

  return (
    <MembersFrame
      workspaceName={workspace?.name}
      count={ready ? members.length : undefined}
    >
      {isOwner && <AddMemberForm workspaceId={workspaceId} />}

      <MembersList>
        {ready
          ? members.map((member) => (
              <MemberRow
                key={member.userId}
                member={member}
                isMe={member.userId === meId}
                rules={memberRowRules(member, { isOwner, meId, ownerCount })}
                onChangeRole={(role) =>
                  changeRole.mutate({ userId: member.userId, role })
                }
                onAction={() => setConfirming(member)}
              />
            ))
          : Array.from({ length: SKELETON_ROWS }, (_, index) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: linhas fixas, sem dado
              <MemberRowSkeleton key={index} />
            ))}
      </MembersList>

      <ConfirmDialog
        open={confirming !== null}
        title={
          leaving
            ? `Sair de ${workspace?.name}?`
            : `Remover ${confirming?.name}?`
        }
        confirmLabel={leaving ? 'Sair do workspace' : 'Remover'}
        pending={remove.isPending}
        onCancel={() => setConfirming(null)}
        onConfirm={() => {
          if (!confirming) return
          remove.mutate(confirming, { onSettled: () => setConfirming(null) })
        }}
      >
        <ConfirmText>
          {leaving
            ? 'Você perde acesso a todas as páginas na hora. Para voltar, um owner precisa adicionar você de novo.'
            : `${firstName(confirming?.name ?? '')} perde o acesso a todas as páginas de ${workspace?.name} na hora, inclusive as que estiver editando agora.`}
        </ConfirmText>
      </ConfirmDialog>
    </MembersFrame>
  )
}

/**
 * A mesma tela antes de ler a URL (casca estática da pré-renderização):
 * o cabeçalho e linhas carregando. O papel ainda não é conhecido, então o
 * Adicionar membro (só owner) entra quando ele chega.
 */
export function MembersScreenSkeleton() {
  return (
    <MembersFrame>
      <MembersList>
        {Array.from({ length: SKELETON_ROWS }, (_, index) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: linhas fixas, sem dado
          <MemberRowSkeleton key={index} />
        ))}
      </MembersList>
    </MembersFrame>
  )
}

function MembersFrame({
  workspaceName,
  count,
  children,
}: {
  workspaceName?: string
  /** undefined enquanto carrega */
  count?: number
  children: ReactNode
}) {
  return (
    <>
      <AreaHeader
        prefix={workspaceName ?? <Skeleton width="12ch" />}
        title="Membros"
      />
      <div className="min-h-0 flex-1 overflow-auto">
        <div className="mx-auto box-content flex max-w-230 flex-col gap-3.5 p-4 md:gap-6 md:p-12">
          {/* No celular o topo já diz "Membros" (6n): o título fica só para leitores de tela */}
          <div className="flex flex-col gap-2 max-md:sr-only">
            <h1 className="m-0 text-[30px] font-semibold tracking-[-0.02em]">
              Membros
            </h1>
            <p className="text-fg2 m-0 text-sm/[normal]">
              {count !== undefined && workspaceName ? (
                `${count} ${count === 1 ? 'pessoa tem' : 'pessoas têm'} acesso a todas as páginas de ${workspaceName}.`
              ) : (
                <Skeleton width="42ch" />
              )}
            </p>
          </div>
          {children}
        </div>
      </div>
    </>
  )
}
