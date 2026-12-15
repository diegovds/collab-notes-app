import Link from 'next/link'
import type { ReactNode } from 'react'
import { PageIcon } from '@/components/page-icon'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import type { PageTree, TreePage } from '@/hooks/use-page-tree'
import { pagePath } from '@/lib/routes'
import { changedLabel, recentPages, subpagesLabel } from '../home-pages'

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

/**
 * As páginas no Início (T5). Primeiro, as alteradas por último no workspace
 * inteiro (só quando há mais páginas do que cabem ali). Depois, as de
 * primeiro nível, na ordem da árvore, com quantas subpáginas têm e quando
 * mudaram. Sem páginas, uma mensagem para cada papel: convite a criar para
 * editores (2g) e "Ainda não há páginas aqui" para leitores (2h).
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
      <Section id="home-pages" title="Páginas">
        <List>
          <RowSkeleton />
          <RowSkeleton />
          <RowSkeleton />
        </List>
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

  const all = tree.roots.flatMap((root) => [
    root,
    ...tree.descendantsOf(root.id),
  ])
  const recent = recentPages(all)
  const now = Date.now()

  return (
    <>
      {recent.length > 0 && (
        <Section id="home-recent" title="Alteradas recentemente">
          <List>
            {recent.map((page) => (
              <PageRow
                key={page.id}
                href={pagePath(workspaceId, page.id)}
                page={page}
                context={tree.ancestorsOf(page.id).at(-1)?.title}
                now={now}
              />
            ))}
          </List>
        </Section>
      )}
      <Section id="home-pages" title="Páginas">
        <List>
          {tree.roots.map((page) => (
            <PageRow
              key={page.id}
              href={pagePath(workspaceId, page.id)}
              page={page}
              meta={subpagesLabel(tree.childrenOf(page.id).length)}
              now={now}
            />
          ))}
        </List>
      </Section>
    </>
  )
}

type PageRowProps = {
  href: string
  page: TreePage
  /** O pai, ao lado do título (recentes: a página pode ser de qualquer nível) */
  context?: string
  /** Texto discreto antes da data (ex.: "3 subpáginas") */
  meta?: string
  now: number
}

const changedAt = new Intl.DateTimeFormat('pt-BR', {
  dateStyle: 'medium',
  timeStyle: 'short',
})

function PageRow({ href, page, context, meta, now }: PageRowProps) {
  return (
    <li>
      <Link
        href={href}
        className="hover:bg-hover flex h-12 items-center gap-3 px-4"
      >
        {/* Caixa fixa: emoji e o ícone padrão têm larguras diferentes */}
        <span className="grid w-6 shrink-0 place-items-center">
          <PageIcon icon={page.icon} size="md" />
        </span>
        <span className="flex min-w-0 flex-1 items-baseline gap-2">
          <span className="truncate text-[15px] font-medium">{page.title}</span>
          {context && (
            <span className="text-fg3 hidden shrink-0 truncate text-[13px] sm:inline">
              em {context}
            </span>
          )}
        </span>
        {meta && (
          <span className="text-fg3 hidden w-28 shrink-0 text-[13px] sm:block">
            {meta}
          </span>
        )}
        <span
          title={`Alterada em ${changedAt.format(new Date(page.updatedAt))}`}
          className="text-fg3 w-20 shrink-0 text-right text-[13px] whitespace-nowrap tabular-nums"
        >
          {changedLabel(page.updatedAt, now)}
        </span>
      </Link>
    </li>
  )
}

function List({ children }: { children: ReactNode }) {
  return (
    <ul className="bg-surface border-line divide-line m-0 list-none divide-y overflow-hidden rounded-[10px] border p-0">
      {children}
    </ul>
  )
}

function Section({
  id,
  title,
  children,
}: {
  id: string
  title: string
  children: ReactNode
}) {
  return (
    <section aria-labelledby={id} className="flex flex-col gap-2">
      <h2 id={id} className="text-fg3 m-0 text-[12.5px] font-normal">
        {title}
      </h2>
      {children}
    </section>
  )
}

function RowSkeleton() {
  return (
    <li aria-hidden="true" className="flex h-12 items-center gap-3 px-4">
      <Skeleton width={20} height={20} />
      <span className="flex-1 text-[15px]">
        <Skeleton width="14ch" />
      </span>
      <span className="text-[13px]">
        <Skeleton width="9ch" />
      </span>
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
