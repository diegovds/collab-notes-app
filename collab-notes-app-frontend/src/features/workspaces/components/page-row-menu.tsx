'use client'

import { useState } from 'react'
import { IconPicker } from '@/components/icon-picker'
import { PageIcon } from '@/components/page-icon'
import { ActionMenu, ActionMenuItem } from '@/components/ui/action-menu'
import type { useAnchoredMenu } from '@/hooks/use-anchored-menu'
import { useCopyPageLink } from '@/hooks/use-copy-page-link'
import type { TreePage } from '@/hooks/use-page-tree'
import { useUpdatePage } from '@/hooks/use-update-page'
import type { PageTreeState } from '../hooks/use-page-tree-state'

type PageRowMenuProps = {
  page: TreePage
  menu: ReturnType<typeof useAnchoredMenu>
  canEdit: boolean
  state: PageTreeState
}

/**
 * O "⋯" de uma página na árvore (handoff 2b): Nova subpágina, Renomear,
 * Trocar ícone e Remover ícone (editor e owner) e Copiar link (todos). Os
 * leitores só veem o Copiar link: as ações de edição somem (brief, T4).
 * "Trocar ícone" troca o menu pelo seletor de emoji, no mesmo lugar.
 */
export function PageRowMenu({ page, menu, canEdit, state }: PageRowMenuProps) {
  const [view, setView] = useState<'actions' | 'icon'>('actions')
  const updatePage = useUpdatePage(page.workspaceId)
  const copyLink = useCopyPageLink()

  const close = () => {
    setView('actions')
    menu.close()
  }
  const run = (action: () => void) => () => {
    close()
    action()
  }

  return (
    <ActionMenu
      position={menu.position}
      menuRef={menu.menuRef}
      onClose={close}
      title={
        <span className="flex items-center gap-2">
          <PageIcon icon={page.icon} />
          {view === 'icon' ? `Ícone de ${page.title}` : page.title}
        </span>
      }
    >
      {view === 'icon' ? (
        <IconPicker page={page} onDone={close} />
      ) : (
        <>
          {canEdit && (
            <>
              <ActionMenuItem onClick={run(() => state.createPage(page.id))}>
                Nova subpágina
              </ActionMenuItem>
              <ActionMenuItem onClick={run(() => state.startRename(page.id))}>
                Renomear
              </ActionMenuItem>
              <ActionMenuItem onClick={() => setView('icon')}>
                Trocar ícone
              </ActionMenuItem>
              {page.icon && (
                <ActionMenuItem
                  onClick={run(() =>
                    updatePage.mutate({
                      pageId: page.id,
                      data: { icon: null },
                    }),
                  )}
                >
                  Remover ícone
                </ActionMenuItem>
              )}
            </>
          )}
          <ActionMenuItem
            onClick={run(() => copyLink(page.workspaceId, page.id))}
          >
            Copiar link
          </ActionMenuItem>
          {/* Mover para… (passo 8) e, depois de uma divisória, Arquivar (T8, passo 7) */}
        </>
      )}
    </ActionMenu>
  )
}
