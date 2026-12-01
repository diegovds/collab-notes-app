const UNITS: [Intl.RelativeTimeFormatUnit, number][] = [
  ['year', 365 * 24 * 60 * 60],
  ['month', 30 * 24 * 60 * 60],
  ['week', 7 * 24 * 60 * 60],
  ['day', 24 * 60 * 60],
  ['hour', 60 * 60],
  ['minute', 60],
]

const format = new Intl.RelativeTimeFormat('pt-BR', { numeric: 'auto' })

/**
 * Há quanto tempo, em português ("há 2 dias", "ontem", "há 5 minutos").
 * Menos de um minuto vira "agora".
 */
export function timeAgo(date: string | Date, now = Date.now()) {
  return relative(format, date, now)
}

const numeric = new Intl.RelativeTimeFormat('pt-BR', { numeric: 'always' })

/**
 * O mesmo, sempre com número ("em 2 dias", "em 1 dia"), para prazos no
 * futuro como a validade de um link (handoff 3h: "Expira em 3 dias").
 */
export function timeFromNow(date: string | Date, now = Date.now()) {
  return relative(numeric, date, now)
}

function relative(
  formatter: Intl.RelativeTimeFormat,
  date: string | Date,
  now: number,
) {
  const seconds = Math.round((new Date(date).getTime() - now) / 1000)
  for (const [unit, size] of UNITS) {
    if (Math.abs(seconds) >= size) {
      return formatter.format(Math.round(seconds / size), unit)
    }
  }
  return 'agora'
}
