import type { TreePage } from '@/hooks/use-page-tree'
import { dayAndMonth, daysAgo } from '@/lib/calendar-day'

/** Quantas páginas entram em "Alteradas recentemente" no Início. */
export const RECENT_LIMIT = 4

/** "3 subpáginas", "1 subpágina"; sem subpáginas, nada. */
export function subpagesLabel(count: number) {
  if (count <= 0) return ''
  return count === 1 ? '1 subpágina' : `${count} subpáginas`
}

const MINUTE = 60 * 1000
const HOUR = 60 * MINUTE

/**
 * Quando a página mudou, curto para caber numa coluna da lista: "agora",
 * "há 5 min", "há 2 h", "ontem", "há 3 dias" (até 6 dias) e, depois disso,
 * a data ("5 dez", com o ano se não for o atual, como no Histórico). O
 * `timeAgo` diria "semana passada" para tudo entre 7 e 13 dias, o que não
 * ajuda a comparar as linhas.
 */
export function changedLabel(iso: string, now = Date.now()) {
  const date = new Date(iso)
  const today = new Date(now)
  const diff = now - date.getTime()
  if (diff < MINUTE) return 'agora'
  if (diff < HOUR) return `há ${Math.floor(diff / MINUTE)} min`

  const days = daysAgo(date, today)
  if (days === 0) return `há ${Math.floor(diff / HOUR)} h`
  if (days === 1) return 'ontem'
  if (days < 7) return `há ${days} dias`
  return dayAndMonth(date, today)
}

/**
 * As páginas alteradas por último no workspace inteiro (subpáginas
 * incluídas), da mais recente para a mais antiga. `updatedAt` muda ao
 * renomear, mover ou trocar o ícone, e o conteúdo conta quando o servidor o
 * grava numa versão (a cada 200 edições ou quando a última pessoa sai da
 * página). Com poucas páginas a seção repetiria a lista toda, então volta
 * vazia: só aparece quando há mais páginas do que cabem nela.
 */
export function recentPages(pages: TreePage[], limit = RECENT_LIMIT) {
  if (pages.length <= limit) return []
  return [...pages]
    .sort(
      (a, b) =>
        new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime(),
    )
    .slice(0, limit)
}
