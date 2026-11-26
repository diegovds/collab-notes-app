import Link from 'next/link'
import type { ReactNode } from 'react'
import { PageIcon } from '@/components/page-icon'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import type { PageTree } from '@/hooks/use-page-tree'
import { pagePath } from '@/lib/routes'

type HomePagesProps = {
  /** undefined na casca estática, antes de ler a URL */
  workspaceId?: string
  /** undefined enquanto carrega */
  tree?: PageTree
  /** undefined enquanto o papel não chega */
  canEdit?: boolean
  onCreatePage: () => void
  creating: boolean
}

const GRID = 'grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3'

/**
 * As páginas de primeiro nível no Início (T5, handoff 2f), em cartões. Sem
 * páginas, uma mensagem para cada papel: convite a criar para editores
 * (2g) e "Ainda não há páginas aqui" para leitores (2h).
 */
export function HomePages({
  workspaceId,
  tree,
  canEdit,
  onCreatePage,
  creating,
}: HomePagesProps) {
  if (!tree || !workspaceId || canEdit === undefined) {
    return (
      <Section>
        <ul aria-hidden="true" className={GRID}>
          <PageCardSkeleton />
          <PageCardSkeleton />
          <PageCardSkeleton />
        </ul>
      </Section>
    )
  }

  if (tree.roots.length === 0) {
    return canEdit ? (
      <EmptyState
        title="Este workspace ainda não tem páginas"
        text="Crie a primeira página. Ela aparece na árvore para todos os membros."
      >
        <Button onClick={onCreatePage} disabled={creating} className="mt-2">
          Criar primeira página
        </Button>
      </EmptyState>
    ) : (
      <EmptyState
        title="Ainda não há páginas aqui"
        text="Quando um editor criar a primeira página, ela aparece aqui e na árvore."
      />
    )
  }

  return (
    <Section>
      <ul className={GRID}>
        {tree.roots.map((page) => (
          <li key={page.id} className="flex">
            <Link
              href={pagePath(workspaceId, page.id)}
              className={`${CARD} hover:border-fg3`}
            >
              <PageIcon icon={page.icon} size="lg" />
              <span className="flex min-w-0 flex-col gap-0.75">
                <span className="truncate text-[15px] font-semibold">
                  {page.title}
                </span>
                <span className="text-fg3 text-[12.5px]">
                  {tree.childrenOf(page.id).length > 0
                    ? 'Tem subpáginas'
                    : 'Sem subpáginas'}
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </Section>
  )
}

const CARD =
  'border-line bg-surface text-fg flex w-full flex-col gap-4 rounded-[10px] border p-4.5'

function Section({ children }: { children: ReactNode }) {
  return (
    <section aria-labelledby="home-pages" className="flex flex-col gap-3">
      <h2
        id="home-pages"
        className="text-fg3 m-0 font-mono text-[10.5px] font-normal tracking-[.06em] uppercase"
      >
        Páginas
      </h2>
      {children}
    </section>
  )
}

function PageCardSkeleton() {
  return (
    <li className="flex">
      <div className={CARD}>
        <Skeleton width={28} height={28} />
        <span className="flex flex-col gap-0.75">
          <span className="text-[15px]">
            <Skeleton width="10ch" />
          </span>
          <span className="text-[12.5px]">
            <Skeleton width="12ch" />
          </span>
        </span>
      </div>
    </li>
  )
}

type EmptyStateProps = {
  title: string
  text: string
  children?: ReactNode
}

function EmptyState({ title, text, children }: EmptyStateProps) {
  return (
    <div className="border-line flex flex-col items-start gap-2.5 rounded-xl border-[1.5px] border-dashed p-6 md:p-10">
      <h2 className="m-0 text-lg/[normal] font-semibold">{title}</h2>
      <p className="text-fg2 m-0 text-sm/[normal]">{text}</p>
      {children}
    </div>
  )
}
