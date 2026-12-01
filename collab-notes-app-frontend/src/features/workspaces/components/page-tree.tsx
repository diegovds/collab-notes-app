'use client'

import Link from 'next/link'
import type { CSSProperties } from 'react'
import { ArchivePageDialog } from '@/components/archive-page-dialog'
import { MovePageDialog } from '@/components/move-page-dialog'
import { PageIcon } from '@/components/page-icon'
import { PERSON_BG, personStyle, presenceHue } from '@/components/presence'
import { Skeleton } from '@/components/ui/skeleton'
import { useAnchoredMenu } from '@/hooks/use-anchored-menu'
import {
  firstNameOf,
  type LiveChange,
  useLiveChange,
} from '@/hooks/use-live-changes'
import { useNavDrawer } from '@/hooks/use-nav-drawer'
import type { PageTree as Tree, TreePage } from '@/hooks/use-page-tree'
import { pagePath } from '@/lib/routes'
import type { PageTreeState } from '../hooks/use-page-tree-state'
import { PageRowMenu } from './page-row-menu'
import { RenamePageField } from './rename-page-field'

type PageTreeProps = {
  /** undefined na casca estática, antes de ler a URL */
  workspaceId?: string
  /** undefined enquanto carrega */
  tree?: Tree
  canEdit: boolean
  /** Expansão, página aberta, renomear e criar (undefined na casca) */
  state?: PageTreeState
}

/**
 * A árvore de páginas da barra lateral (T4, handoff 2a, 2b e 6f): o rótulo
 * PÁGINAS com o "+" (editor e owner) e as páginas, com ícone, título e o
 * chevron de quem tem subpáginas. Linhas de 30px com recuo de 18px por
 * nível; no celular, 44px (alvo de toque) e 20px. Cada linha tem o "⋯" com
 * as ações da página e, para editores, o "+" de nova subpágina.
 */
export function PageTree({ workspaceId, tree, canEdit, state }: PageTreeProps) {
  const empty = tree?.roots.length === 0

  return (
    <section
      aria-label="Páginas"
      className="border-line flex min-h-0 flex-1 flex-col border-t"
    >
      <div className="flex h-11 items-center justify-between pr-2 pl-5 md:h-auto md:pt-2.5 md:pr-4 md:pb-1.5">
        <span className="text-fg3 font-mono text-[10.5px] tracking-[.06em] uppercase">
          Páginas
        </span>
        {canEdit && state && (
          <button
            type="button"
            title="Nova página"
            aria-label="Nova página"
            onClick={() => state.createPage()}
            disabled={state.creating}
            className="text-fg2 hover:bg-hover grid size-11 cursor-pointer place-items-center rounded-[5px] text-xl leading-none disabled:cursor-wait disabled:opacity-60 md:size-5.5 md:text-base"
          >
            +
          </button>
        )}
      </div>

      <div className="text-fg2 min-h-0 flex-1 overflow-auto px-2 py-0.5 text-[15px] md:px-2.5 md:text-sm">
        {!tree || !workspaceId || !state ? (
          <TreeSkeleton />
        ) : empty ? (
          <div className="text-fg3 flex flex-col items-start gap-2 px-3 py-2 text-[13px] md:px-2.5">
            <span>Nenhuma página ainda.</span>
            {canEdit && (
              <button
                type="button"
                onClick={() => state.createPage()}
                disabled={state.creating}
                className="text-accent cursor-pointer font-medium disabled:cursor-wait disabled:opacity-60"
              >
                + Criar primeira página
              </button>
            )}
          </div>
        ) : (
          <TreeLevel
            pages={tree.roots}
            depth={0}
            tree={tree}
            workspaceId={workspaceId}
            canEdit={canEdit}
            state={state}
          />
        )}
      </div>
      {state && (
        <>
          <ArchivePageDialog archive={state.archive} />
          <MovePageDialog move={state.move} tree={tree} />
        </>
      )}
    </section>
  )
}

type TreeLevelProps = {
  pages: TreePage[]
  depth: number
  tree: Tree
  workspaceId: string
  canEdit: boolean
  state: PageTreeState
}

function TreeLevel({ pages, depth, tree, ...rest }: TreeLevelProps) {
  return (
    <ul className="flex flex-col gap-px">
      {pages.map((page) => {
        const children = tree.childrenOf(page.id)
        const expanded = children.length > 0 && rest.state.isExpanded(page.id)
        return (
          <li key={page.id}>
            <TreeRow
              page={page}
              depth={depth}
              hasChildren={children.length > 0}
              expanded={expanded}
              {...rest}
            />
            {expanded && (
              <TreeLevel
                pages={children}
                depth={depth + 1}
                tree={tree}
                {...rest}
              />
            )}
          </li>
        )
      })}
    </ul>
  )
}

type TreeRowProps = {
  page: TreePage
  depth: number
  workspaceId: string
  hasChildren: boolean
  expanded: boolean
  canEdit: boolean
  state: PageTreeState
}

function TreeRow({
  page,
  depth,
  workspaceId,
  hasChildren,
  expanded,
  canEdit,
  state,
}: TreeRowProps) {
  const drawer = useNavDrawer()
  const menu = useAnchoredMenu()
  const active = page.id === state.activePageId
  const renaming = page.id === state.renamingId
  const { drag } = state
  // Durante um arrasto (2d): a origem tracejada, as subpáginas dela
  // inválidas e o destino marcado (dentro: caixa; antes/depois: uma linha)
  const isSource = drag.draggingId === page.id
  const isInvalid = !isSource && drag.isInvalid(page.id)
  const dropSide = drag.over?.id === page.id ? drag.over.side : null
  // Criada, alterada ou restaurada por outra pessoa agora (2e): fundo a 14%
  // da cor dela e a etiqueta com o nome, por alguns segundos
  const live = useLiveChange(`page:${page.id}`)
  const liveHue = live && presenceHue(live.actorId)
  const highlight =
    live && !active && !menu.isOpen && !drag.draggingId && liveHue

  return (
    <div
      {...(canEdit && !renaming ? drag.rowProps(page) : {})}
      title={
        live ? `${LIVE_VERB[live.kind]} por ${live.actorName} agora` : undefined
      }
      style={
        {
          '--depth': depth,
          ...(liveHue ? personStyle(liveHue) : {}),
          ...(highlight
            ? {
                background:
                  'color-mix(in oklch, var(--person) 14%, transparent)',
              }
            : {}),
        } as CSSProperties
      }
      className={[
        'group flex h-11 items-center gap-1 rounded-md pr-1 md:h-7.5 md:gap-1.5 md:pr-1.5',
        'pl-[calc(4px+var(--depth)*20px)] md:pl-[calc(8px+var(--depth)*18px)]',
        isSource
          ? 'outline-fg3 cursor-not-allowed opacity-45 outline-1 -outline-offset-1 outline-dashed'
          : isInvalid
            ? 'cursor-not-allowed opacity-40'
            : dropSide === 'inside'
              ? 'bg-accent-soft outline-accent text-fg outline-[1.5px] outline-offset-[-1.5px]'
              : active || menu.isOpen
                ? 'bg-active text-fg font-medium'
                : 'hover:bg-hover',
        dropSide === 'before' ? 'shadow-[inset_0_2px_0_var(--accent)]' : '',
        dropSide === 'after' ? 'shadow-[inset_0_-2px_0_var(--accent)]' : '',
      ].join(' ')}
    >
      {hasChildren ? (
        <button
          type="button"
          aria-expanded={expanded}
          aria-label={`${expanded ? 'Recolher' : 'Expandir'} ${page.title}`}
          onClick={() => state.toggle(page.id)}
          className="text-fg3 grid h-full w-7 shrink-0 cursor-pointer place-items-center md:w-3.5"
        >
          <svg aria-hidden="true" width="14" height="14" viewBox="0 0 14 14">
            <path
              d={expanded ? 'M4 5.5l3 3 3-3' : 'M5.5 4l3 3-3 3'}
              fill="none"
              stroke="currentColor"
              strokeWidth="1.4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </button>
      ) : (
        <span aria-hidden="true" className="w-7 shrink-0 md:w-3.5" />
      )}

      {renaming ? (
        <span className="flex min-w-0 flex-1 items-center gap-2 md:gap-1.5">
          <PageIcon icon={page.icon} />
          <RenamePageField page={page} onDone={state.stopRename} />
        </span>
      ) : (
        <Link
          href={pagePath(workspaceId, page.id)}
          aria-current={active ? 'page' : undefined}
          onClick={drawer.close}
          // Quem arrasta é a linha, não o link (que arrastaria o endereço)
          draggable={false}
          className="flex h-full min-w-0 flex-1 items-center gap-2 md:gap-1.5"
        >
          <PageIcon icon={page.icon} />
          <span className="truncate">{page.title}</span>
        </Link>
      )}

      {isInvalid && (
        <span className="shrink-0 font-mono text-[9.5px] uppercase">
          inválido
        </span>
      )}

      {live && !drag.draggingId && (
        <span
          className={`${PERSON_BG} shrink-0 rounded-full px-1.5 py-0.5 text-[10.5px] leading-none font-semibold`}
        >
          {firstNameOf(live.actorName)}
        </span>
      )}

      {!renaming && (
        // No desktop as ações aparecem ao passar o mouse, no foco do teclado
        // ou na linha aberta; no toque (celular), o "⋯" fica sempre à mostra
        <span
          className={`text-fg3 flex shrink-0 items-center gap-0.5 ${
            // Arrastando, somem (sem sair do DOM: o arrasto não pode perder a linha)
            drag.draggingId
              ? 'invisible'
              : active || menu.isOpen
                ? ''
                : 'md:opacity-0 md:group-focus-within:opacity-100 md:group-hover:opacity-100'
          }`}
        >
          <button
            ref={menu.triggerRef}
            type="button"
            aria-label={`Ações de ${page.title}`}
            aria-haspopup="menu"
            aria-expanded={menu.isOpen}
            onClick={menu.toggle}
            className="hover:bg-hover hover:text-fg grid size-10 cursor-pointer place-items-center rounded-sm text-lg leading-none md:size-5 md:text-sm"
          >
            ⋯
          </button>
          {canEdit && (
            <button
              type="button"
              title="Nova subpágina"
              aria-label={`Nova subpágina em ${page.title}`}
              onClick={() => state.createPage(page.id)}
              disabled={state.creating}
              className="hover:bg-hover hover:text-fg hidden size-5 cursor-pointer place-items-center rounded-sm text-sm leading-none disabled:cursor-wait md:grid"
            >
              +
            </button>
          )}
        </span>
      )}

      <PageRowMenu page={page} menu={menu} canEdit={canEdit} state={state} />
    </div>
  )
}

const LIVE_VERB: Record<LiveChange['kind'], string> = {
  created: 'Criada',
  updated: 'Alterada',
  restored: 'Restaurada',
  added: 'Adicionada',
  role: 'Alterada',
}

// Linhas de mesmo tamanho das que vão chegar, com larguras variadas
const SKELETON_ROWS = [
  { depth: 0, width: '62%' },
  { depth: 0, width: '50%' },
  { depth: 1, width: '58%' },
  { depth: 0, width: '44%' },
  { depth: 0, width: '54%' },
]

function TreeSkeleton() {
  return (
    <ul aria-hidden="true" className="flex flex-col gap-px">
      {SKELETON_ROWS.map(({ depth, width }, index) => (
        <li
          // biome-ignore lint/suspicious/noArrayIndexKey: lista fixa, nunca reordena
          key={index}
          style={{ '--depth': depth } as CSSProperties}
          className="flex h-11 items-center gap-2 pr-2 pl-[calc(4px+var(--depth)*20px+28px)] md:h-7.5 md:gap-1.5 md:pl-[calc(8px+var(--depth)*18px+20px)]"
        >
          <Skeleton width={14} height={14} />
          <Skeleton width={width} height={12} />
        </li>
      ))}
    </ul>
  )
}
