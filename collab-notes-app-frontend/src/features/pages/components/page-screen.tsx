'use client'

import dynamic from 'next/dynamic'
import { notFound } from 'next/navigation'
import type { ReactNode } from 'react'
import { presenceHue } from '@/components/presence'
import { useCurrentUser } from '@/hooks/use-current-user'
import { useCurrentWorkspace } from '@/hooks/use-current-workspace'
import { usePageTree } from '@/hooks/use-page-tree'
import { useRestorePage } from '@/hooks/use-restore-page'
import { type CollabLock, useCollab } from '../hooks/use-collab'
import { usePage } from '../hooks/use-page'
import { usePresence } from '../hooks/use-presence'
import { AccessLostCard } from './access-lost-card'
import { PageHeader } from './page-header'
import { PageHeading } from './page-heading'
import { ReadOnlyBanner } from './read-only-banner'

// O BlockNote mexe no DOM: só no navegador, com o skeleton do texto antes
const PageEditor = dynamic(() => import('./page-editor'), {
  ssr: false,
  loading: () => <ContentSkeleton />,
})

/**
 * T6: a página (handoff 1b–1e, 6d). O topo, a faixa de modo leitura quando
 * houver, o ícone e o título, e o conteúdo no editor em tempo real.
 *
 * Quem edita: editor e owner, com a página fora da lixeira. O leitor e a
 * página na lixeira abrem o editor somente leitura, com a faixa do motivo.
 * Se o acesso acabar com a página aberta (removido do workspace, workspace
 * excluído), o editor trava e o cartão de perda de acesso cobre o conteúdo.
 */
export function PageScreen() {
  const { pageId, page, missing } = usePage()
  const { workspaceId, workspace, canEdit } = useCurrentWorkspace()
  const { tree } = usePageTree(workspaceId)
  const { user } = useCurrentUser()
  const collab = useCollab(pageId, user?.id)
  const people = usePresence(collab.session, user?.id)
  const restore = useRestorePage(workspaceId)

  // Página que não existe, ou a que a pessoa não tem acesso (T17)
  if (missing) notFound()

  const trashed = page?.archivedAt ?? null
  const lock = collab.lock
  const editable = canEdit && !trashed && !lock

  return (
    <PageFrame
      header={
        <PageHeader
          page={page}
          ancestors={tree && page ? tree.ancestorsOf(page.id) : []}
          status={lock ? null : collab.status}
          people={people}
          canEdit={canEdit && !lock}
        />
      }
      lock={lock}
      banner={
        // Só com o papel conhecido: antes dele, canEdit é false e a faixa de
        // leitor piscaria para quem edita
        !page || !workspace || lock ? null : trashed ? (
          <ReadOnlyBanner
            reason="trashed"
            archivedAt={trashed}
            onRestore={canEdit ? () => restore.mutate(pageId) : undefined}
            restoring={restore.isPending}
          />
        ) : !canEdit ? (
          <ReadOnlyBanner reason="viewer" />
        ) : null
      }
    >
      {page && workspace && user && collab.session ? (
        <>
          <PageHeading page={page} editable={editable} />
          <PageEditor
            session={collab.session}
            editable={editable}
            user={{
              id: user.id,
              name: user.name,
              hue: presenceHue(user.id),
            }}
          />
        </>
      ) : (
        <PageBodySkeleton />
      )}
    </PageFrame>
  )
}

/**
 * A mesma página antes de ler a URL (casca estática da pré-renderização):
 * o topo e o corpo em skeleton.
 */
export function PageScreenSkeleton() {
  return (
    <PageFrame
      header={<PageHeader ancestors={[]} status="connecting" people={[]} />}
      banner={null}
      lock={null}
    >
      <PageBodySkeleton />
    </PageFrame>
  )
}

type PageFrameProps = {
  header: ReactNode
  banner: ReactNode
  lock: CollabLock | null
  children: ReactNode
}

/**
 * A coluna de conteúdo: 720px, padding 56/48 (28/20 no celular). Travada,
 * fica com opacidade 0,28 e fora do alcance do mouse e do teclado (inert),
 * com o cartão por cima.
 */
function PageFrame({ header, banner, lock, children }: PageFrameProps) {
  return (
    <>
      {header}
      <div className="relative flex min-h-0 flex-1 flex-col">
        {banner}
        <div
          inert={lock !== null}
          className={`min-h-0 flex-1 overflow-auto ${lock ? 'opacity-28' : ''}`}
        >
          <article className="mx-auto box-content max-w-[720px] px-5 pt-7 pb-24 md:px-12 md:pt-14">
            {children}
          </article>
        </div>
        {lock && <AccessLostCard lock={lock} />}
      </div>
    </>
  )
}

// Skeleton do handoff (1h): ícone, título e parágrafos com as medidas reais
function PageBodySkeleton() {
  return (
    <div aria-hidden="true" className="flex flex-col">
      <div className="bg-hover mb-3.5 size-11 animate-pulse rounded-[10px]" />
      <div className="bg-hover mb-7 h-8.5 w-[55%] animate-pulse rounded-md md:h-11.5" />
      <ContentSkeleton />
    </div>
  )
}

function ContentSkeleton() {
  return (
    <div aria-hidden="true" className="flex flex-col gap-3.5">
      {['100%', '92%', '64%'].map((width) => (
        <div
          key={width}
          style={{ width }}
          className="bg-hover h-3.5 animate-pulse rounded"
        />
      ))}
      <div className="bg-hover mt-4.5 h-5 w-[30%] animate-pulse rounded" />
      {['80%', '72%'].map((width) => (
        <div
          key={width}
          style={{ width }}
          className="bg-hover h-3.5 animate-pulse rounded"
        />
      ))}
    </div>
  )
}
