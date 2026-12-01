import type { GetPagesIdShareLinks200Item } from '@/api/generated/model'
import { ROLE_LABELS } from '@/components/role-label'
import { timeFromNow } from '@/lib/time-ago'

export type ShareLink = GetPagesIdShareLinks200Item

const MONTHS = [
  'jan',
  'fev',
  'mar',
  'abr',
  'mai',
  'jun',
  'jul',
  'ago',
  'set',
  'out',
  'nov',
  'dez',
]

/** Ativo: sem validade ou com a validade no futuro (a API manda os vencidos). */
export const isActive = (link: ShareLink, now = Date.now()) =>
  !link.expiresAt || new Date(link.expiresAt).getTime() > now

/** "Sem validade" / "Expira em 3 dias" (handoff 3h). */
export function expiryLabel(expiresAt: string | null) {
  return expiresAt ? `Expira ${timeFromNow(expiresAt)}` : 'Sem validade'
}

/** "12 nov" (ou "agora", no primeiro minuto); com o ano, se não for este. */
export function createdOn(iso: string, now = new Date()) {
  const date = new Date(iso)
  if (now.getTime() - date.getTime() < 60_000) return 'agora'
  const base = `${date.getDate()} ${MONTHS[date.getMonth()]}`
  return date.getFullYear() === now.getFullYear()
    ? base
    : `${base} ${date.getFullYear()}`
}

/** "Leitor · expira em 7 dias" (o link recém-criado e as linhas no celular). */
export function linkSummary(link: Pick<ShareLink, 'role' | 'expiresAt'>) {
  const expiry = expiryLabel(link.expiresAt)
  return `${ROLE_LABELS[link.role]} · ${expiry[0].toLowerCase()}${expiry.slice(1)}`
}
