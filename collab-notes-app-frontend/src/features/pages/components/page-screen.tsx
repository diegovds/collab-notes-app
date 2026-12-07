'use client'

import dynamic from 'next/dynamic'
import { notFound } from 'next/navigation'
import { type ReactNode, useState } from 'react'
import { presenceHue } from '@/components/presence'
import { useCurrentUser } from '@/hooks/use-current-user'
import { useCurrentWorkspace } from '@/hooks/use-current-workspace'
import { usePageTree } from '@/hooks/use-page-tree'
import { usePresence } from '@/hooks/use-presence'
import { useRestorePage } from '@/hooks/use-restore-page'
import { type CollabLock, useCollab } from '../hooks/use-collab'
import { usePage } from '../hooks/use-page'
import { useVersionHistory } from '../hooks/use-version-history'
import { AccessLostCard } from './access-lost-card'
import { HistoryPanel } from './history-panel'
import { PageHeader } from './page-header'
import { PageHeading } from './page-heading'
import { PreviewBar } from './preview-bar'
import { ReadOnlyBanner } from './read-only-banner'
import { RestoreCopyDialog } from './restore-copy-dialog'
import { ShareDialog } from './share-dialog'

// O BlockNote mexe no DOM: só no navegador, com o skeleton do texto antes
const PageEditor = dynamic(() => import('@/components/editor/page-editor'), {
  ssr: false,
  loading: () => <ContentSkeleton />,
})
const VersionPreview = dynamic(() => import('./version-preview'), {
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
 *
 * T10: o Histórico de versões abre ao lado (no celular, por cima); com uma
 * versão em prévia, o conteúdo dela toma o lugar do editor, só para ler.
 */
export function PageScreen() {
  const { pageId, page, missing } = usePage()
  const { workspaceId, workspace, canEdit } = useCurrentWorkspace()
  const { tree } = usePageTree(workspaceId)
  const { user } = useCurrentUser()
  const collab = useCollab(pageId, user?.id)
  const people = usePresence(collab.session, user?.id)
  const restore = useRestorePage(workspaceId)
  const history = useVersionHistory(workspaceId, pageId)
  // O Compartilhar (T11) só existe aberto: fechar descarta o link criado
  const [sharing, setSharing] = useState(false)

  // Página que não existe, ou a que a pessoa não tem acesso (T17)
  if (missing) notFound()

  const trashed = page?.archivedAt ?? null
  const lock = collab.lock
  const editable = canEdit && !trashed && !lock
  const { preview } = history
  // A cópia nasce sob o mesmo pai (se ele não está na lixeira) ou na raiz
  const parentTitle =
    (page?.parentId && tree?.get(page.parentId)?.title) || null

  return (
    <PageFrame
      header={
        <PageHeader
          page={page}
          ancestors={tree && page ? tree.ancestorsOf(page.id) : []}
          status={lock ? null : collab.status}
          people={people}
          canEdit={canEdit && !lock}
          onOpenHistory={history.show}
          historyOpen={history.open}
          onOpenShare={() => setSharing(true)}
        />
      }
      lock={lock}
      banner={
        <>
          {
            // Só com o papel conhecido: antes dele, canEdit é false e a faixa
            // de leitor piscaria para quem edita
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
          {preview && workspace && !lock && (
            <PreviewBar
              createdAt={preview.createdAt}
              // Restaurar uma versão não tira a original da lixeira: vale
              // também para página arquivada (brief, T10)
              canRestore={canEdit}
              onBack={history.backToCurrent}
              onRestore={history.askRestore}
            />
          )}
        </>
      }
      panel={history.open && !lock ? <HistoryPanel history={history} /> : null}
    >
      {page && workspace && user && collab.session ? (
        preview ? (
          <>
            <PageHeading page={page} editable={false} />
            {preview.state ? (
              <VersionPreview key={preview.id} state={preview.state} />
            ) : (
              <ContentSkeleton />
            )}
          </>
        ) : (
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
        )
      ) : (
        <PageBodySkeleton />
      )}

      {sharing && page && (
        <ShareDialog page={page} onClose={() => setSharing(false)} />
      )}
      {page && (
        <RestoreCopyDialog
          open={history.confirming}
          title={page.title}
          createdAt={preview?.createdAt}
          parentTitle={parentTitle}
          pending={history.restoring}
          onConfirm={history.restore}
          onCancel={history.cancelRestore}
        />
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
      panel={null}
    >
      <PageBodySkeleton />
    </PageFrame>
  )
}

type PageFrameProps = {
  header: ReactNode
  banner: ReactNode
  lock: CollabLock | null
  /** O Histórico, aberto à direita (o conteúdo ganha a margem dele) */
  panel: ReactNode
  children: ReactNode
}

/**
 * A coluna de conteúdo: 720px, padding 56/48 (28/20 no celular). Travada,
 * fica com opacidade 0,28 e fora do alcance do mouse e do teclado (inert),
 * com o cartão por cima. Com o Histórico aberto, o conteúdo dá 360px de
 * margem para o painel (handoff, "Painel de histórico").
 */
function PageFrame({ header, banner, lock, panel, children }: PageFrameProps) {
  return (
    <>
      {header}
      <div className="relative flex min-h-0 flex-1 flex-col">
        <div
          className={`flex min-h-0 flex-1 flex-col ${panel ? 'md:mr-90' : ''}`}
        >
          {banner}
          <div
            inert={lock !== null}
            className={`min-h-0 flex-1 overflow-auto ${lock ? 'opacity-28' : ''}`}
          >
            <article className="mx-auto box-content max-w-180 px-5 pt-7 pb-24 md:px-12 md:pt-14">
              {children}
            </article>
          </div>
        </div>
        {panel}
        {lock && <AccessLostCard lock={lock} />}
      </div>
    </>
  )
}

// Skeleton do handoff (1h): ícone, título e parágrafos com as medidas reais
function PageBodySkeleton() {
  return (
    <div aria-hidden="true" className="flex flex-col">
      <div className="bg-hover mb-3.5 size-11 rounded-[10px] motion-safe:animate-pulse" />
      <div className="bg-hover mb-7 h-8.5 w-[55%] rounded-md motion-safe:animate-pulse md:h-11.5" />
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
          className="bg-hover h-3.5 rounded motion-safe:animate-pulse"
        />
      ))}
      <div className="bg-hover mt-4.5 h-5 w-[30%] rounded motion-safe:animate-pulse" />
      {['80%', '72%'].map((width) => (
        <div
          key={width}
          style={{ width }}
          className="bg-hover h-3.5 rounded motion-safe:animate-pulse"
        />
      ))}
    </div>
  )
}
