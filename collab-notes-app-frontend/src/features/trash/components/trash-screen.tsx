'use client'

import type { ReactNode } from 'react'
import { AreaHeader } from '@/components/layout/area-header'
import { Skeleton } from '@/components/ui/skeleton'
import { useCurrentWorkspace } from '@/hooks/use-current-workspace'
import { useRestoreFromTrash } from '../hooks/use-restore-from-trash'
import { useTrash } from '../hooks/use-trash'
import { TrashItem, TrashItemSkeleton } from './trash-item'

const SKELETON_ITEMS = 3

/**
 * T9: a Lixeira do workspace (handoff 2k–2n; celular 6o). As páginas
 * arquivadas, das mais recentes para as mais antigas. Qualquer membro vê e
 * abre (em modo leitura); só editor e owner restauram. Não existe excluir de
 * vez nem esvaziar a lixeira.
 */
export function TrashScreen() {
  const { workspaceId, workspace, canEdit } = useCurrentWorkspace()
  const { items } = useTrash(workspaceId)
  const { restore, restoringId } = useRestoreFromTrash(workspaceId)

  if (!items || !workspace) {
    return (
      <TrashFrame workspaceName={workspace?.name}>
        <TrashListSkeleton />
      </TrashFrame>
    )
  }

  return (
    <TrashFrame workspaceName={workspace.name}>
      {!canEdit && <ViewerNotice />}
      {items.length === 0 ? (
        <EmptyTrash />
      ) : (
        <ul className="md:border-line md:bg-surface m-0 flex list-none flex-col gap-3.5 p-0 md:gap-0 md:overflow-hidden md:rounded-[10px] md:border">
          {items.map((item) => (
            <TrashItem
              key={item.page.id}
              workspaceId={workspaceId}
              item={item}
              canRestore={canEdit}
              restoring={restoringId === item.page.id}
              onRestore={() => restore(item)}
            />
          ))}
        </ul>
      )}
    </TrashFrame>
  )
}

/** A Lixeira antes de ler a URL (casca estática): itens carregando. */
export function TrashScreenSkeleton() {
  return (
    <TrashFrame>
      <TrashListSkeleton />
    </TrashFrame>
  )
}

function TrashListSkeleton() {
  return (
    <ul className="md:border-line md:bg-surface m-0 flex list-none flex-col gap-3.5 p-0 md:gap-0 md:overflow-hidden md:rounded-[10px] md:border">
      {Array.from({ length: SKELETON_ITEMS }, (_, index) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: itens fixos, sem dado
        <TrashItemSkeleton key={index} />
      ))}
    </ul>
  )
}

/** O leitor vê a lista e abre as páginas, mas não restaura (2l). */
function ViewerNotice() {
  return (
    <p className="bg-side border-line text-fg2 m-0 flex items-center gap-2.5 rounded-lg border px-3.5 py-2.5 text-[13.5px]">
      <svg
        width="14"
        height="14"
        viewBox="0 0 14 14"
        aria-hidden="true"
        className="text-fg3 shrink-0"
      >
        <rect
          x="3"
          y="6"
          width="8"
          height="6"
          rx="1.2"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.3"
        />
        <path
          d="M4.8 6V4.6a2.2 2.2 0 014.4 0V6"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.3"
        />
      </svg>
      Somente editores podem restaurar. Você pode abrir as páginas em modo
      leitura.
    </p>
  )
}

function EmptyTrash() {
  return (
    <div className="border-line flex flex-col items-center gap-2 rounded-xl border-[1.5px] border-dashed px-6 py-18 text-center">
      <span className="text-[17px] font-semibold">A lixeira está vazia</span>
      <span className="text-fg2 text-sm/[normal]">
        Páginas arquivadas aparecem aqui e podem ser restauradas.
      </span>
    </div>
  )
}

function TrashFrame({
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
        title="Lixeira"
      />
      <div className="min-h-0 flex-1 overflow-auto">
        <div className="mx-auto box-content flex max-w-215 flex-col gap-3.5 p-4 md:gap-6 md:p-12">
          <div className="flex flex-col gap-2">
            {/* No celular o topo já diz "Lixeira" (6o) */}
            <h1 className="m-0 text-[30px] font-semibold tracking-[-0.02em] max-md:sr-only">
              Lixeira
            </h1>
            <p className="text-fg2 m-0 max-w-150 text-sm leading-[1.55] md:leading-[1.6]">
              <span className="max-md:hidden">
                Páginas arquivadas, das mais recentes para as mais antigas.{' '}
              </span>
              Restaurar traz de volta a página e as subpáginas arquivadas com
              ela.
            </p>
          </div>
          {children}
        </div>
      </div>
    </>
  )
}
