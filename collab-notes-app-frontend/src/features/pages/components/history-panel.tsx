'use client'

import { Fragment } from 'react'
import type { GetPagesIdSnapshots200ItemsItem as Version } from '@/api/generated/model'
import { Skeleton } from '@/components/ui/skeleton'
import type { VersionHistory } from '../hooks/use-version-history'
import {
  versionCharacters,
  versionDay,
  versionDayKey,
  versionSize,
  versionTextChange,
  versionTime,
} from '../version-format'

const EXPLANATION =
  'Versões gravadas automaticamente: todas das últimas 24 h, depois uma por hora até 7 dias, uma por dia até 30 dias e uma por semana.'

// No celular, escolher uma versão fecha a lista e mostra a prévia na página
const isPhone = () => window.matchMedia('(width < 48rem)').matches

/**
 * O Histórico de versões (T10). Desktop (3a): painel de 360px à direita,
 * sobre a página (que ganha a margem). Celular (6j): tela cheia, com ‹.
 * As versões vêm agrupadas por dia, das mais recentes para as mais antigas;
 * a escolhida fica marcada como PRÉVIA.
 */
export function HistoryPanel({ history }: { history: VersionHistory }) {
  const { items } = history

  return (
    <aside
      aria-label="Histórico de versões"
      className="bg-bg md:border-line md:bg-surface fixed inset-0 z-40 flex flex-col leading-[normal] md:absolute md:inset-auto md:inset-y-0 md:right-0 md:z-10 md:w-90 md:border-l md:shadow-[-12px_0_32px_rgba(0,0,0,.06)]"
    >
      {/* Celular: ‹ e o título no meio */}
      <div className="border-line flex h-13 shrink-0 items-center gap-1 border-b px-1 md:hidden">
        <button
          type="button"
          aria-label="Voltar"
          onClick={history.close}
          className="text-fg2 h-11 min-w-11 cursor-pointer px-3 text-[15px] font-medium"
        >
          ‹
        </button>
        <span className="flex-1 text-center text-base font-semibold">
          Histórico de versões
        </span>
        <span aria-hidden="true" className="invisible min-w-11 px-3">
          ‹
        </span>
      </div>
      {/* Desktop: título e × */}
      <div className="hidden items-center justify-between pt-3.5 pr-3 pb-2 pl-5 md:flex">
        <span className="text-[15px] font-semibold">Histórico de versões</span>
        <button
          type="button"
          title="Fechar"
          aria-label="Fechar o histórico"
          onClick={history.close}
          className="text-fg2 hover:bg-hover grid size-7 cursor-pointer place-items-center rounded-md text-lg leading-none"
        >
          ×
        </button>
      </div>
      <p className="text-fg2 border-line m-0 border-b px-5 py-3 text-[13px] leading-[1.55] md:pt-0 md:pb-3.5 md:text-[12.5px]">
        {EXPLANATION}
      </p>

      {items && items.length === 0 ? (
        <div className="flex flex-col gap-1.5 px-6 py-8">
          <span className="text-[15px] font-semibold">
            Ainda não há versões
          </span>
          <span className="text-fg2 text-[13.5px] leading-[1.55]">
            A primeira é gravada automaticamente depois das próximas edições.
          </span>
        </div>
      ) : (
        <div className="flex min-h-0 flex-1 flex-col gap-0.5 overflow-auto px-2 pt-1 pb-4 md:px-2.5">
          {items ? (
            <VersionList
              items={items}
              isComplete={!history.hasMore}
              selectedId={history.preview?.id ?? null}
              onSelect={(id) => {
                history.select(id)
                if (isPhone()) history.close()
              }}
            />
          ) : (
            <LoadingVersions first />
          )}
          {history.loadingMore && <LoadingVersions />}
          {history.hasMore && !history.loadingMore && (
            <button
              type="button"
              onClick={history.loadMore}
              className="border-line bg-surface text-fg mx-1 mt-2.5 h-11.5 shrink-0 cursor-pointer rounded-[10px] border text-[15px] font-medium md:mx-2.5 md:mt-3 md:h-8 md:rounded-[7px] md:text-[13px]"
            >
              Carregar mais
            </button>
          )}
        </div>
      )}
    </aside>
  )
}

function VersionList({
  items,
  isComplete,
  selectedId,
  onSelect,
}: {
  items: Version[]
  // Sem mais páginas: a última da lista é a mais antiga de todas
  isComplete: boolean
  selectedId: string | null
  onSelect: (id: string) => void
}) {
  return items.map((version, index) => {
    const day = versionDayKey(version.createdAt)
    const newDay =
      index === 0 || versionDayKey(items[index - 1].createdAt) !== day
    const selected = version.id === selectedId
    const change = versionTextChange(
      version.characters,
      items[index + 1]?.characters,
      isComplete,
    )
    return (
      <Fragment key={version.id}>
        {newDay && (
          <span
            className={`text-fg3 px-3 pb-1 text-[12.5px] md:px-2.5 ${index === 0 ? 'pt-3 md:pt-2.5' : 'pt-6 md:pt-5'}`}
          >
            {versionDay(version.createdAt)}
          </span>
        )}
        <button
          type="button"
          aria-pressed={selected}
          onClick={() => onSelect(version.id)}
          className={`flex h-12 shrink-0 cursor-pointer items-center justify-between gap-3 rounded-lg px-3 text-left md:h-auto md:rounded-[7px] md:px-2.5 md:py-2.25 ${selected ? 'bg-active' : 'hover:bg-hover'}`}
        >
          <span className="flex min-w-0 items-baseline gap-2.5">
            <span
              className={`text-[15.5px] tabular-nums md:text-sm ${selected ? 'font-semibold' : ''}`}
            >
              {versionTime(version.createdAt)}
            </span>
            {change && (
              <span
                title={
                  version.characters === null
                    ? undefined
                    : `${versionCharacters(version.characters)} no texto`
                }
                className="text-fg3 truncate text-[13px] tabular-nums md:text-[12.5px]"
              >
                {change}
              </span>
            )}
          </span>
          <span className="flex shrink-0 items-center gap-2.5">
            {selected && (
              <span className="text-accent text-[12px] font-medium">
                Prévia
              </span>
            )}
            <span className="text-fg3 font-mono text-[11.5px] md:text-[11px]">
              {versionSize(version.size)}
              <span aria-hidden="true" className="md:hidden">
                {'  ›'}
              </span>
            </span>
          </span>
        </button>
      </Fragment>
    )
  })
}

/** Carregando: a primeira leva (linhas) ou mais versões (3f). */
function LoadingVersions({ first = false }: { first?: boolean }) {
  if (first) {
    return (
      <div aria-hidden="true" className="flex flex-col gap-0.5">
        <span className="px-3 pt-3 pb-1 text-[12.5px] md:px-2.5 md:pt-2.5">
          <Skeleton width="12ch" />
        </span>
        {['18%', '16%', '17%', '15%', '19%'].map((width) => (
          <div
            key={width}
            className="flex h-12 items-center justify-between px-3 md:h-9.5 md:px-2.5"
          >
            <span className="flex items-center gap-2.5">
              <Skeleton width="5ch" height={14} />
              <Skeleton width={width} height={12} />
            </span>
            <Skeleton width="8ch" height={11} />
          </div>
        ))}
      </div>
    )
  }
  return (
    <div className="flex flex-col gap-3.5 px-2.5 py-3.5">
      <Skeleton width="40%" height={12} />
      <Skeleton width="55%" height={12} />
      <span className="text-fg3 font-mono text-[11px]">
        Carregando versões…
      </span>
    </div>
  )
}
