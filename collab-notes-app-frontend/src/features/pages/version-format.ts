/*
 * Como as versões aparecem no Histórico (handoff 3a): agrupadas por dia
 * ("Hoje · 24 nov", "Ontem · 23 nov", "Sáb · 22 nov"), com a hora e o
 * tamanho ("14:32", "12,4 KB"). A prévia diz "hoje, 11:47".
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
const WEEKDAYS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb']
const DAY_MS = 86_400_000

const startOfDay = (date: Date) =>
  new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime()

/** Quantos dias de calendário antes de hoje (0 = hoje). */
function daysAgo(date: Date, now: Date) {
  return Math.round((startOfDay(now) - startOfDay(date)) / DAY_MS)
}

function dayAndMonth(date: Date, now: Date) {
  const base = `${date.getDate()} ${MONTHS[date.getMonth()]}`
  return date.getFullYear() === now.getFullYear()
    ? base
    : `${base} ${date.getFullYear()}`
}

/** O nome curto do dia: hoje, ontem, o dia da semana (até 6 dias) ou a data. */
function relativeDay(date: Date, now: Date) {
  const days = daysAgo(date, now)
  if (days === 0) return 'hoje'
  if (days === 1) return 'ontem'
  if (days < 7) return WEEKDAYS[date.getDay()]
  return null
}

const capitalize = (text: string) => text[0].toUpperCase() + text.slice(1)

/** Cabeçalho do grupo: "Hoje · 24 nov", "Sáb · 22 nov", "3 nov". */
export function versionDay(iso: string, now = new Date()) {
  const date = new Date(iso)
  const day = relativeDay(date, now)
  const full = dayAndMonth(date, now)
  return day ? `${capitalize(day)} · ${full}` : full
}

/** A chave do dia, para agrupar. */
export const versionDayKey = (iso: string) => {
  const date = new Date(iso)
  return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`
}

/** "14:32" */
export function versionTime(iso: string) {
  const date = new Date(iso)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${pad(date.getHours())}:${pad(date.getMinutes())}`
}

/** "hoje, 11:47" / "sáb, 15:00" / "3 nov, 09:05" (prévia e confirmação). */
export function versionMoment(iso: string, now = new Date()) {
  const date = new Date(iso)
  const day = relativeDay(date, now) ?? dayAndMonth(date, now)
  return `${day}, ${versionTime(iso)}`
}

const decimal = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 })

/** "12,4 KB" (o tamanho do estado gravado). */
export function versionSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${decimal.format(bytes / 1024)} KB`
  return `${decimal.format(bytes / (1024 * 1024))} MB`
}
