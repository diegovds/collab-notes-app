import Link from 'next/link'
import { PageIcon } from '@/components/page-icon'
import { Skeleton } from '@/components/ui/skeleton'
import { nameList } from '@/lib/name-list'
import { pagePath } from '@/lib/routes'
import { timeAgo } from '@/lib/time-ago'
import type { TrashItem as Item } from '../trash-items'

// Desktop: linha da caixa (ícone, texto, ações). Celular (6o): um cartão por
// página, com as ações embaixo, ocupando a largura
const ITEM =
  'bg-surface border-line flex flex-col gap-1.5 rounded-xl border p-3.5 md:grid md:grid-cols-[28px_minmax(0,1fr)_auto] md:items-start md:gap-3.5 md:rounded-none md:border-0 md:border-t md:bg-transparent md:px-4.5 md:py-4 md:first:border-t-0'

const BUTTON =
  'h-10.5 flex-1 cursor-pointer rounded-lg text-sm md:h-8 md:flex-none md:rounded-[7px] md:text-[13px]'

type TrashItemProps = {
  workspaceId: string
  item: Item
  /** Editor e owner restauram; o leitor vê o botão desabilitado */
  canRestore: boolean
  restoring: boolean
  onRestore: () => void
}

/**
 * Uma página na Lixeira (T9, handoff 2k e 2l): ícone, título, há quanto
 * tempo foi arquivada, as subpáginas que foram junto e, se o pai também está
 * na lixeira, o aviso de que ela volta para a raiz (antes de restaurar).
 */
export function TrashItem({
  workspaceId,
  item,
  canRestore,
  restoring,
  onRestore,
}: TrashItemProps) {
  const { page, together, parentInTrash } = item

  return (
    <li className={ITEM}>
      <span className="hidden h-7 items-center justify-center md:flex">
        <PageIcon icon={page.icon} size="md" />
      </span>

      <div className="flex min-w-0 flex-col gap-1.5 md:gap-0.75">
        <span className="flex min-w-0 items-center gap-2 text-base font-semibold md:text-[15px]/7">
          <span className="md:hidden">
            <PageIcon icon={page.icon} />
          </span>
          <span className="truncate">{page.title}</span>
        </span>
        <span className="text-fg3 text-[13px]">
          Arquivada {page.archivedAt && timeAgo(page.archivedAt)}
        </span>
        {together.length > 0 && (
          <span className="text-fg2 text-[13px]">
            Arquivadas junto: {nameList(together.map((sub) => sub.title))}
          </span>
        )}
        {parentInTrash && (
          <span className="bg-warn-soft text-warn mt-0.5 self-start rounded-lg px-2.5 py-2 text-[12.5px] leading-[1.45] md:mt-1.5 md:rounded-md md:py-1.5 md:leading-normal">
            A página de origem está na lixeira: esta voltará para a raiz
          </span>
        )}
      </div>

      <div className="mt-1.5 flex gap-2 md:mt-0 md:gap-1.5">
        <Link
          href={pagePath(workspaceId, page.id)}
          className={`${BUTTON} border-line bg-surface text-fg inline-flex items-center justify-center border px-3 font-medium`}
        >
          Abrir
        </Link>
        {canRestore ? (
          <button
            type="button"
            onClick={onRestore}
            disabled={restoring}
            className={`${BUTTON} bg-accent text-accent-fg px-3.5 font-semibold disabled:cursor-wait disabled:opacity-60`}
          >
            Restaurar
          </button>
        ) : (
          <button
            type="button"
            disabled
            title="Somente editores podem restaurar"
            className={`${BUTTON} border-fg3 text-fg3 cursor-not-allowed! border border-dashed bg-transparent px-3 font-medium`}
          >
            Restaurar
          </button>
        )}
      </div>
    </li>
  )
}

/** Um item carregando, com as mesmas medidas. */
export function TrashItemSkeleton() {
  return (
    <li aria-hidden="true" className={ITEM}>
      <span className="hidden h-7 items-center md:flex">
        <Skeleton width={20} height={20} />
      </span>
      <div className="flex min-w-0 flex-col gap-1.5 md:gap-0.75">
        <span className="text-base md:text-[15px]/7">
          <Skeleton width="16ch" />
        </span>
        <span className="text-[13px]">
          <Skeleton width="20ch" />
        </span>
      </div>
      <div className="mt-1.5 flex gap-2 md:mt-0 md:gap-1.5">
        <Skeleton width={58} className="h-10.5! flex-1 md:h-8! md:flex-none" />
        <Skeleton width={90} className="h-10.5! flex-1 md:h-8! md:flex-none" />
      </div>
    </li>
  )
}
