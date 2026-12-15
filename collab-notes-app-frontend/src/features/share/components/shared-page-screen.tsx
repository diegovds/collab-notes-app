'use client'

import dynamic from 'next/dynamic'
import type { ReactNode } from 'react'
import { usePresence } from '@/hooks/use-presence'
import { useGuest } from '../hooks/use-guest'
import { useSharedCollab } from '../hooks/use-shared-collab'
import { useSharedPage } from '../hooks/use-shared-page'
import { InvalidLink } from './invalid-link'
import { SharedPageHeader } from './shared-page-header'

// O BlockNote mexe no DOM: só no navegador, com o skeleton do texto antes
const PageEditor = dynamic(() => import('@/components/editor/page-editor'), {
  ssr: false,
  loading: () => <TextSkeleton />,
})

/**
 * T12: a página aberta por um link (`/share/:token`), sem conta (handoff
 * 5j–5n; celular 6m e 6n). O título e o ícone são fixos; o conteúdo vem em
 * tempo real, e com link de Editor dá para editar junto. Quem entra é um
 * convidado, com apelido opcional na presença.
 *
 * - Link que não vale: T13 (`InvalidLink`).
 * - Link revogado, vencido ou página na lixeira durante o uso: o conteúdo
 *   fica, só para ler, com "Este link não está mais ativo" (sem o motivo).
 * - Página excluída: "Esta página foi excluída".
 */
export function SharedPageScreen() {
  const { token, page, invalid } = useSharedPage()
  const guest = useGuest()
  const collab = useSharedCollab(token, page?.pageId)
  const people = usePresence(collab.session, guest.user.id)

  if (invalid) return <InvalidLink />

  const ended = collab.ended
  const editable = page?.role === 'editor' && !ended

  return (
    <SharedFrame
      header={
        <SharedPageHeader
          page={page}
          live={ended ? null : { status: collab.status, people, guest }}
        />
      }
      banner={
        ended === 'inactive' && (
          <p className="bg-warn-soft border-line text-warn m-0 shrink-0 border-b px-5 py-2.5 text-[13.5px]">
            <strong className="font-semibold">
              Este link não está mais ativo
            </strong>{' '}
            · o conteúdo ficou somente leitura
          </p>
        )
      }
    >
      {ended === 'deleted' ? (
        <PageDeleted />
      ) : (
        <Article>
          {page && collab.session ? (
            <>
              <Heading title={page.title} icon={page.icon} />
              <PageEditor
                session={collab.session}
                editable={editable}
                user={guest.user}
              />
            </>
          ) : (
            <BodySkeleton />
          )}
          <p className="border-line text-fg3 mt-10 mb-0 border-t pt-4 text-[13px] leading-[1.55]">
            Você está vendo esta página por um link. Criar uma conta não dá
            acesso ao restante do workspace: para isso, um owner precisa
            adicionar você.
          </p>
        </Article>
      )}
    </SharedFrame>
  )
}

/** A mesma tela antes de ler a URL (casca estática): tudo em skeleton. */
export function SharedPageSkeleton() {
  return (
    <SharedFrame header={<SharedPageHeader live={null} />} banner={null}>
      <Article>
        <BodySkeleton />
      </Article>
    </SharedFrame>
  )
}

function SharedFrame({
  header,
  banner,
  children,
}: {
  header: ReactNode
  banner: ReactNode
  children: ReactNode
}) {
  return (
    <div className="bg-bg text-fg flex h-dvh flex-col leading-[normal]">
      {header}
      {banner}
      {children}
    </div>
  )
}

function Article({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-0 flex-1 overflow-auto">
      <article className="mx-auto box-content max-w-180 px-5 pt-7 pb-24 md:px-12 md:pt-12">
        {children}
      </article>
    </div>
  )
}

/** Ícone e título fixos: quem entra por link não renomeia (nem com Editor). */
function Heading({ title, icon }: { title: string; icon: string | null }) {
  return (
    <div className="mb-5 flex flex-col md:mb-6">
      {icon && (
        <span className="mb-2.5 text-[40px] leading-none md:mb-3 md:text-[44px]">
          {icon}
        </span>
      )}
      <h1 className="m-0 text-[30px] leading-[1.15] font-semibold tracking-[-0.02em] text-pretty break-words md:text-[40px]">
        {title}
      </h1>
    </div>
  )
}

function PageDeleted() {
  return (
    <div className="grid flex-1 place-items-center p-6 text-center">
      <div className="flex max-w-95 flex-col gap-2">
        <span className="text-[22px] font-semibold">
          Esta página foi excluída
        </span>
        <span className="text-fg2 text-sm leading-[1.55]">
          O conteúdo não está mais disponível por este link.
        </span>
      </div>
    </div>
  )
}

function BodySkeleton() {
  return (
    <div aria-hidden="true" className="flex flex-col">
      <div className="bg-hover mb-3 size-11 rounded-[10px] motion-safe:animate-pulse" />
      <div className="bg-hover mb-6 h-8.5 w-[55%] rounded-md motion-safe:animate-pulse md:h-11.5" />
      <TextSkeleton />
    </div>
  )
}

function TextSkeleton() {
  return (
    <div aria-hidden="true" className="flex flex-col gap-3.5">
      {['100%', '92%', '64%', '80%'].map((width) => (
        <div
          key={width}
          style={{ width }}
          className="bg-hover h-3.5 rounded motion-safe:animate-pulse"
        />
      ))}
    </div>
  )
}
