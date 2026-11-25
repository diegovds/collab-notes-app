'use client'

import Link from 'next/link'
import type { CSSProperties } from 'react'
import { Skeleton } from '@/components/ui/skeleton'
import { useNavDrawer } from '@/hooks/use-nav-drawer'
import { pagePath } from '@/lib/routes'
import type { PageTree as Tree, TreePage } from '../hooks/use-page-tree'
import { useTreeExpansion } from '../hooks/use-tree-expansion'
import { PageIcon } from './page-icon'

type PageTreeProps = {
  /** undefined na casca estática, antes de ler a URL */
  workspaceId?: string
  /** undefined enquanto carrega */
  tree?: Tree
  /** A página aberta (pela URL), destacada e com os ancestrais expandidos */
  activePageId?: string | null
  canEdit: boolean
  onCreatePage: () => void
  creating: boolean
}

/**
 * A árvore de páginas da barra lateral (T4, handoff 2a e 6f): o rótulo
 * PÁGINAS com o "+" (editor e owner) e as páginas, com ícone, título e o
 * chevron de quem tem subpáginas. Linhas de 30px com recuo de 18px por
 * nível; no celular, 44px (alvo de toque) e 20px.
 */
export function PageTree({
  workspaceId,
  tree,
  activePageId = null,
  canEdit,
  onCreatePage,
  creating,
}: PageTreeProps) {
  const expansion = { ...useTreeExpansion(tree, activePageId), activePageId }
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
        {canEdit && (
          <button
            type="button"
            title="Nova página"
            aria-label="Nova página"
            onClick={onCreatePage}
            disabled={creating}
            className="text-fg2 hover:bg-hover grid size-11 cursor-pointer place-items-center rounded-[5px] text-xl leading-none disabled:cursor-wait disabled:opacity-60 md:size-5.5 md:text-base"
          >
            +
          </button>
        )}
      </div>

      <div className="text-fg2 min-h-0 flex-1 overflow-auto px-2 py-0.5 text-[15px] md:px-2.5 md:text-sm">
        {!tree || !workspaceId ? (
          <TreeSkeleton />
        ) : empty ? (
          <div className="text-fg3 flex flex-col items-start gap-2 px-3 py-2 text-[13px] md:px-2.5">
            <span>Nenhuma página ainda.</span>
            {canEdit && (
              <button
                type="button"
                onClick={onCreatePage}
                disabled={creating}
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
            expansion={expansion}
          />
        )}
      </div>
    </section>
  )
}

type TreeLevelProps = {
  pages: TreePage[]
  depth: number
  tree: Tree
  workspaceId: string
  expansion: ReturnType<typeof useTreeExpansion> & {
    activePageId: string | null
  }
}

function TreeLevel({
  pages,
  depth,
  tree,
  workspaceId,
  expansion,
}: TreeLevelProps) {
  return (
    <ul className="flex flex-col gap-px">
      {pages.map((page) => {
        const children = tree.childrenOf(page.id)
        const expanded = children.length > 0 && expansion.isExpanded(page.id)
        return (
          <li key={page.id}>
            <TreeRow
              page={page}
              depth={depth}
              workspaceId={workspaceId}
              hasChildren={children.length > 0}
              expanded={expanded}
              active={page.id === expansion.activePageId}
              onToggle={() => expansion.toggle(page.id)}
            />
            {expanded && (
              <TreeLevel
                pages={children}
                depth={depth + 1}
                tree={tree}
                workspaceId={workspaceId}
                expansion={expansion}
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
  active: boolean
  onToggle: () => void
}

function TreeRow({
  page,
  depth,
  workspaceId,
  hasChildren,
  expanded,
  active,
  onToggle,
}: TreeRowProps) {
  const drawer = useNavDrawer()

  return (
    <div
      style={{ '--depth': depth } as CSSProperties}
      className={[
        'flex h-11 items-center gap-1 rounded-md pr-2 md:h-7.5 md:gap-1.5',
        'pl-[calc(4px+var(--depth)*20px)] md:pl-[calc(8px+var(--depth)*18px)]',
        active ? 'bg-active text-fg font-medium' : 'hover:bg-hover',
      ].join(' ')}
    >
      {hasChildren ? (
        <button
          type="button"
          aria-expanded={expanded}
          aria-label={`${expanded ? 'Recolher' : 'Expandir'} ${page.title}`}
          onClick={onToggle}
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
      <Link
        href={pagePath(workspaceId, page.id)}
        aria-current={active ? 'page' : undefined}
        onClick={drawer.close}
        className="flex h-full min-w-0 flex-1 items-center gap-2 md:gap-1.5"
      >
        <PageIcon icon={page.icon} />
        <span className="truncate">{page.title}</span>
      </Link>
    </div>
  )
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
