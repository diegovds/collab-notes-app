'use client'

import type { CSSProperties } from 'react'
import { Modal } from '@/components/ui/modal'
import {
  invalidTargets,
  type MovePageDialog as Move,
} from '@/hooks/use-move-page'
import type { PageTree, TreePage } from '@/hooks/use-page-tree'

type Destination = {
  key: string
  /** O pai novo: null é a raiz do workspace */
  value: string | null
  label: string
  icon: string | null
  depth: number
  note?: string
  invalid: boolean
}

/** A árvore inteira, aberta, com a raiz do workspace em primeiro (2c). */
function destinations(tree: PageTree, page: TreePage): Destination[] {
  const invalid = invalidTargets(tree, page.id)
  const rows: Destination[] = [
    {
      key: 'root',
      value: null,
      label: 'Raiz do workspace',
      icon: null,
      depth: 0,
      note: page.parentId === null ? 'Local atual' : undefined,
      invalid: false,
    },
  ]
  const walk = (pages: TreePage[], depth: number) => {
    for (const item of pages) {
      const note =
        item.id === page.id
          ? 'A própria página'
          : invalid.has(item.id)
            ? 'Subpágina dela'
            : item.id === page.parentId
              ? 'Local atual'
              : undefined
      rows.push({
        key: item.id,
        value: item.id,
        label: item.title,
        icon: item.icon,
        depth,
        note,
        invalid: invalid.has(item.id),
      })
      walk(tree.childrenOf(item.id), depth + 1)
    }
  }
  walk(tree.roots, 0)
  return rows
}

type MovePageDialogProps = {
  move: Move
  tree: PageTree | undefined
}

/**
 * "Mover para…" (T4; handoff 2c, e 6h no celular, em tela cheia): a árvore
 * inteira como lista de destinos. A própria página e as subpáginas dela
 * aparecem esmaecidas e não podem ser escolhidas (inválidas antes de tentar,
 * não só depois). A página entra no fim das subpáginas do destino.
 */
export function MovePageDialog({ move, tree }: MovePageDialogProps) {
  const { page, destination } = move
  const rows = page && tree ? destinations(tree, page) : []
  const chosen = rows.find((row) => row.value === destination)
  const label = !chosen
    ? 'Mover'
    : chosen.value === null
      ? 'Mover para a raiz'
      : `Mover para ${chosen.label}`

  return (
    <Modal
      open={page !== null}
      onClose={move.cancel}
      title={`Mover “${page?.title}”`}
      width={460}
      fullScreenOnMobile
      header={(titleId) => (
        <>
          {/* Celular (6h): Cancelar à esquerda e o título no meio */}
          <div className="border-line flex h-13 shrink-0 items-center gap-1 border-b px-1 md:hidden">
            <button
              type="button"
              onClick={move.cancel}
              className="text-fg2 h-11 min-w-11 cursor-pointer px-3 text-[15px] font-medium"
            >
              Cancelar
            </button>
            <span className="flex-1 text-center text-base font-semibold">
              Mover para…
            </span>
            <span aria-hidden="true" className="invisible px-3 text-[15px]">
              Cancelar
            </span>
          </div>
          <p className="text-fg2 m-0 px-5 py-3.5 text-sm leading-normal md:hidden">
            Onde “{page?.title}” vai ficar? Ela entra no fim das subpáginas do
            destino.
          </p>

          <div className="hidden flex-col gap-1 md:flex">
            <h2
              id={titleId}
              className="m-0 text-[19px] leading-[1.3] font-[650]"
            >
              Mover “{page?.title}”
            </h2>
            <p className="text-fg2 m-0 text-[13.5px] leading-[1.55]">
              Escolha o destino. A página entra no fim das subpáginas dele.
            </p>
          </div>
        </>
      )}
    >
      <ul
        aria-label="Destinos"
        className="md:border-line m-0 flex min-h-0 flex-1 list-none flex-col gap-px overflow-auto px-2 md:max-h-[min(420px,calc(100dvh-260px))] md:flex-none md:rounded-[10px] md:border md:p-1.5"
      >
        {rows.map((row) => {
          const selected = row.value === destination && !row.invalid
          return (
            <li key={row.key}>
              <button
                type="button"
                disabled={row.invalid}
                aria-pressed={selected}
                onClick={() => move.choose(row.value)}
                style={{ '--depth': row.depth } as CSSProperties}
                className={[
                  'flex min-h-12 w-full items-center gap-2 rounded-lg pr-3 pl-[calc(12px+var(--depth)*20px)] text-left text-[15.5px]',
                  'md:h-8.5 md:min-h-0 md:rounded-[7px] md:pr-2.5 md:pl-[calc(10px+var(--depth)*20px)] md:text-sm',
                  row.invalid
                    ? 'cursor-not-allowed opacity-42'
                    : 'cursor-pointer',
                  selected
                    ? 'bg-accent-soft outline-accent font-semibold outline-[1.5px] outline-offset-[-1.5px]'
                    : row.invalid
                      ? ''
                      : 'hover:bg-hover',
                ].join(' ')}
              >
                {row.icon ? (
                  <span
                    aria-hidden="true"
                    className="w-4.5 shrink-0 text-center"
                  >
                    {row.icon}
                  </span>
                ) : (
                  <span
                    aria-hidden="true"
                    className="w-4.5 shrink-0 text-center max-md:hidden"
                  >
                    ·
                  </span>
                )}
                <span className="min-w-0 flex-1 truncate">{row.label}</span>
                {row.note && (
                  <span className="text-fg3 shrink-0 font-mono text-[10px] font-normal uppercase">
                    {row.note}
                  </span>
                )}
              </button>
            </li>
          )
        })}
      </ul>

      <div className="border-line flex shrink-0 justify-end gap-2 border-t px-4 pt-3 pb-[max(30px,env(safe-area-inset-bottom))] md:border-t-0 md:p-0">
        <button
          type="button"
          onClick={move.cancel}
          className="text-fg2 hover:bg-hover hidden h-8.5 cursor-pointer rounded-[7px] px-3 text-[13px] font-medium md:block"
        >
          Cancelar
        </button>
        <button
          type="button"
          onClick={move.confirm}
          disabled={!chosen || move.pending}
          className="bg-accent text-accent-fg h-12 w-full cursor-pointer rounded-[10px] px-4 text-[15px] font-semibold disabled:cursor-not-allowed disabled:opacity-40 md:h-8.5 md:w-auto md:rounded-[7px] md:text-[13px]"
        >
          {label}
        </button>
      </div>
    </Modal>
  )
}
