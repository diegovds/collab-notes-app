'use client'

import Link from 'next/link'
import type { ReactNode } from 'react'
import type { GetPagesId200 } from '@/api/generated/model'
import { ArchivePageDialog } from '@/components/archive-page-dialog'
import { ConnectionStatus } from '@/components/connection-status'
import { MovePageDialog } from '@/components/move-page-dialog'
import { PageIcon } from '@/components/page-icon'
import { PeopleOnPage } from '@/components/people-on-page'
import {
  ActionMenu,
  ActionMenuDivider,
  ActionMenuItem,
} from '@/components/ui/action-menu'
import { Skeleton } from '@/components/ui/skeleton'
import { useAnchoredMenu } from '@/hooks/use-anchored-menu'
import { useArchivePage } from '@/hooks/use-archive-page'
import { useCopyPageLink } from '@/hooks/use-copy-page-link'
import { useMovePageDialog } from '@/hooks/use-move-page'
import { useNavDrawer } from '@/hooks/use-nav-drawer'
import { type TreePage, usePageTree } from '@/hooks/use-page-tree'
import type { Collaborator } from '@/hooks/use-presence'
import type { ConnectionStatus as Status } from '@/lib/collab'
import { pagePath, trashPath } from '@/lib/routes'

type PageHeaderProps = {
  /** undefined enquanto carrega */
  page?: GetPagesId200
  /** Da raiz até o pai (vazio na raiz ou com a árvore ainda carregando) */
  ancestors: TreePage[]
  /** null com a página travada (perda de acesso): o estado some */
  status: Status | null
  /** Quem mais está na página (presença) */
  people: Collaborator[]
  /** Editor ou owner (pode arquivar) */
  canEdit?: boolean
  /** Abre o Histórico de versões (T10); undefined na casca estática */
  onOpenHistory?: () => void
  historyOpen?: boolean
  /** Abre o Compartilhar (T11; editor e owner, fora da lixeira) */
  onOpenShare?: () => void
}

/**
 * Topo da página (T6, handoff 1b e 6d).
 * - Desktop, 52px: os ancestrais clicáveis, o estado da conexão e o "⋯".
 *   Na lixeira, o caminho começa em "Lixeira".
 * - Celular: ☰, o pai em mono acima do título e o "⋯"; embaixo, uma faixa
 *   de 40px com a conexão.
 * Quem mais está na página aparece numa pilha de avatares (esmaecida sem
 * conexão). Histórico e Compartilhar abrem por botões (no celular, pela
 * folha do "⋯").
 */
export function PageHeader({
  page,
  ancestors,
  status,
  people,
  canEdit = false,
  onOpenHistory,
  historyOpen = false,
  onOpenShare,
}: PageHeaderProps) {
  const drawer = useNavDrawer()
  const dimmed = status === 'offline' || status === 'reconnecting'
  const parent = page?.archivedAt ? 'Lixeira' : ancestors.at(-1)?.title

  return (
    <>
      <header className="border-line flex h-13 shrink-0 items-center gap-0.5 border-b px-1 md:gap-4 md:pr-4 md:pl-6">
        <button
          type="button"
          aria-label="Abrir menu"
          aria-expanded={drawer.open}
          onClick={drawer.show}
          className="text-fg grid size-11 shrink-0 cursor-pointer place-items-center md:hidden"
        >
          <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true">
            <path
              d="M3 6h14M3 10h14M3 14h14"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
            />
          </svg>
        </button>

        {/* Celular: o pai em mono acima do título */}
        <div className="flex min-w-0 flex-1 flex-col gap-px md:hidden">
          {parent && (
            <span className="text-fg3 truncate font-mono text-[10px] tracking-wider uppercase">
              {parent}
            </span>
          )}
          <span className="flex min-w-0 items-center gap-1.5 text-[15px] font-semibold">
            {page ? (
              <>
                <PageIcon icon={page.icon} />
                <span className="truncate">{page.title}</span>
              </>
            ) : (
              <Skeleton width="12ch" />
            )}
          </span>
        </div>

        {/* Desktop: o caminho inteiro */}
        <nav
          aria-label="Caminho da página"
          className="text-fg2 hidden min-w-0 flex-1 md:block"
        >
          <ol className="flex min-w-0 items-center gap-2 text-sm">
            {page ? (
              <>
                {page.archivedAt ? (
                  <Crumb href={trashPath(page.workspaceId)}>Lixeira</Crumb>
                ) : (
                  ancestors.map((ancestor) => (
                    <Crumb
                      key={ancestor.id}
                      href={pagePath(ancestor.workspaceId, ancestor.id)}
                    >
                      <PageIcon icon={ancestor.icon} />
                      <span className="truncate">{ancestor.title}</span>
                    </Crumb>
                  ))
                )}
                <li
                  aria-current="page"
                  className="text-fg flex min-w-0 items-center gap-1.5 font-medium"
                >
                  <PageIcon icon={page.icon} />
                  <span className="truncate">{page.title}</span>
                </li>
              </>
            ) : (
              <li>
                <Skeleton width="18ch" />
              </li>
            )}
          </ol>
        </nav>

        {status && (
          <span className="hidden md:flex">
            <ConnectionStatus status={status} />
          </span>
        )}
        {status && (
          <span className="hidden md:flex">
            <PeopleOnPage people={people} dimmed={dimmed} size={28} />
          </span>
        )}
        {page && onOpenHistory && (
          <button
            type="button"
            onClick={onOpenHistory}
            aria-pressed={historyOpen}
            className={`border-line text-fg hidden h-8 shrink-0 cursor-pointer rounded-[7px] border px-3 text-[13px] font-medium md:block ${historyOpen ? 'bg-active' : 'bg-surface hover:bg-hover'}`}
          >
            Histórico
          </button>
        )}
        {page && onOpenShare && canEdit && !page.archivedAt && (
          <button
            type="button"
            onClick={onOpenShare}
            className="bg-accent text-accent-fg hidden h-8 shrink-0 cursor-pointer rounded-[7px] px-3.5 text-[13px] font-semibold md:block"
          >
            Compartilhar
          </button>
        )}
        {page && (
          <PageActions
            page={page}
            canEdit={canEdit && !page.archivedAt}
            onOpenHistory={onOpenHistory}
            onOpenShare={onOpenShare}
          />
        )}
      </header>

      {/* Celular: a faixa com a presença e a conexão */}
      <div className="border-line flex h-10 shrink-0 items-center justify-between gap-2.5 border-b px-4 md:hidden">
        {status && <PeopleOnPage people={people} dimmed={dimmed} size={24} />}
        <span className="flex-1" />
        {status && <ConnectionStatus status={status} compact />}
      </div>
      {status === 'offline' && (
        <div className="bg-warn-soft text-warn shrink-0 px-4 py-2 text-[12.5px] md:hidden">
          Pode continuar editando. As edições serão enviadas quando a conexão
          voltar.
        </div>
      )}
    </>
  )
}

function Crumb({ href, children }: { href: string; children: ReactNode }) {
  return (
    <>
      <li className="flex min-w-0 shrink items-center">
        <Link
          href={href}
          className="hover:text-fg flex min-w-0 items-center gap-1.5"
        >
          {children}
        </Link>
      </li>
      <li aria-hidden="true" className="text-fg3">
        /
      </li>
    </>
  )
}

/**
 * O "⋯" da página: Copiar link (qualquer membro), Mover para… e Arquivar
 * (editor e owner, fora da lixeira; T4 e T8). Arquivar a página aberta sai
 * dela; movê-la só troca o caminho no topo.
 */
function PageActions({
  page,
  canEdit,
  onOpenHistory,
  onOpenShare,
}: {
  page: GetPagesId200
  canEdit: boolean
  onOpenHistory?: () => void
  onOpenShare?: () => void
}) {
  const menu = useAnchoredMenu()
  const copyLink = useCopyPageLink()
  const { tree } = usePageTree(page.workspaceId)
  const archive = useArchivePage(page.workspaceId, tree)
  const move = useMovePageDialog(page.workspaceId, tree)

  return (
    <>
      <button
        ref={menu.triggerRef}
        type="button"
        title="Mais ações"
        aria-label="Mais ações"
        aria-haspopup="menu"
        aria-expanded={menu.isOpen}
        onClick={menu.toggle}
        className="text-fg2 hover:bg-hover grid size-11 shrink-0 cursor-pointer place-items-center rounded-[7px] text-xl leading-none md:size-8 md:text-base"
      >
        ⋯
      </button>
      <ActionMenu
        position={menu.position}
        menuRef={menu.menuRef}
        onClose={menu.close}
        title={
          <span className="flex items-center gap-2">
            <PageIcon icon={page.icon} />
            {page.title}
          </span>
        }
      >
        {onOpenHistory && (
          // No celular o Histórico fica aqui (6g); no desktop, no botão do topo
          <ActionMenuItem
            className="md:hidden"
            onClick={() => {
              menu.close()
              onOpenHistory()
            }}
          >
            Histórico de versões
          </ActionMenuItem>
        )}
        {onOpenShare && canEdit && (
          <ActionMenuItem
            className="md:hidden"
            onClick={() => {
              menu.close()
              onOpenShare()
            }}
          >
            Compartilhar
          </ActionMenuItem>
        )}
        <ActionMenuItem
          onClick={() => {
            menu.close()
            copyLink(page.workspaceId, page.id)
          }}
        >
          Copiar link
        </ActionMenuItem>
        {canEdit && (
          <>
            <ActionMenuItem
              onClick={() => {
                menu.close()
                move.request(page)
              }}
            >
              Mover para…
            </ActionMenuItem>
            <ActionMenuDivider />
            <ActionMenuItem
              danger
              onClick={() => {
                menu.close()
                archive.request(page)
              }}
            >
              Arquivar
            </ActionMenuItem>
          </>
        )}
      </ActionMenu>
      <MovePageDialog move={move} tree={tree} />
      <ArchivePageDialog archive={archive} />
    </>
  )
}
