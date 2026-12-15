/*
 * Datas curtas em português, contadas por dia de calendário no fuso local:
 * usadas pelo Histórico ("Hoje · 24 nov") e pelo Início ("ontem", "5 dez").
 */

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
const DAY_MS = 86_400_000

const startOfDay = (date: Date) =>
  new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime()

/** Quantos dias de calendário antes de hoje (0 = hoje, 1 = ontem). */
export function daysAgo(date: Date, now: Date) {
  return Math.round((startOfDay(now) - startOfDay(date)) / DAY_MS)
}

/** "24 nov", com o ano quando não é o atual ("3 nov 2025"). */
export function dayAndMonth(date: Date, now: Date) {
  const base = `${date.getDate()} ${MONTHS[date.getMonth()]}`
  return date.getFullYear() === now.getFullYear()
    ? base
    : `${base} ${date.getFullYear()}`
}
