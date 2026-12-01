/*
 * As contas de data do calendário (DateTimePicker). Tudo na hora local, com
 * o dia como texto "AAAA-MM-DD" e o valor completo como o de um
 * <input type="datetime-local">: "2026-12-20T18:00" (ou "" sem data).
 */

const WEEKDAY_NAMES = [
  'domingo',
  'segunda',
  'terça',
  'quarta',
  'quinta',
  'sexta',
  'sábado',
]

export const pad = (n: number) => String(n).padStart(2, '0')

/** O dia como texto ("2026-12-01"), na hora local. */
export const dayKey = (d: Date) =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`

export const fromKey = (key: string) => {
  const [y, m, d] = key.split('-').map(Number)
  return new Date(y, m - 1, d)
}

export const addDays = (d: Date, n: number) =>
  new Date(d.getFullYear(), d.getMonth(), d.getDate() + n)

/** Mantém o dia sem pular de mês: 31 de jan + 1 mês = 28 (ou 29) de fev. */
export const addMonths = (d: Date, n: number) => {
  const last = new Date(d.getFullYear(), d.getMonth() + n + 1, 0).getDate()
  return new Date(
    d.getFullYear(),
    d.getMonth() + n,
    Math.min(d.getDate(), last),
  )
}

export const startOfMonth = (d: Date) =>
  new Date(d.getFullYear(), d.getMonth(), 1)

/** "Dezembro de 2026" */
export const monthLabel = (d: Date) => {
  const text = d.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })
  return text.charAt(0).toUpperCase() + text.slice(1)
}

/** "terça, 1 de dezembro de 2026" (o nome de cada dia para leitor de tela) */
export const dayLabel = (d: Date) =>
  `${WEEKDAY_NAMES[d.getDay()]}, ${d.toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', year: 'numeric' })}`

/** "20/12/2026, 18:00" (o valor no campo fechado) */
export const displayDateTime = (value: string) =>
  new Date(value).toLocaleString('pt-BR', {
    dateStyle: 'short',
    timeStyle: 'short',
  })

/** "2026-12-20T18:00" → dia, hora e minutos (vazios se não houver). */
export function splitValue(value: string) {
  const [date = '', time = ''] = value.split('T')
  const [hour = '', minute = ''] = time.split(':')
  return { date, hour, minute }
}

/**
 * Junta dia, hora e minutos no valor ("2026-12-20T08:05"). Null se faltar o
 * dia ou se a hora não for válida (1 ou 2 dígitos, até 23:59).
 */
export function toValue(date: string, hour: string, minute: string) {
  if (!date || !/^\d{1,2}$/.test(hour) || !/^\d{1,2}$/.test(minute)) {
    return null
  }
  const h = Number(hour)
  const m = Number(minute)
  if (h > 23 || m > 59) return null
  return `${date}T${pad(h)}:${pad(m)}`
}

/** O dia para onde uma tecla leva o foco no calendário (null: não anda). */
export function dayForKey(key: string, current: Date) {
  switch (key) {
    case 'ArrowLeft':
      return addDays(current, -1)
    case 'ArrowRight':
      return addDays(current, 1)
    case 'ArrowUp':
      return addDays(current, -7)
    case 'ArrowDown':
      return addDays(current, 7)
    case 'PageUp':
      return addMonths(current, -1)
    case 'PageDown':
      return addMonths(current, 1)
    case 'Home':
      return addDays(current, -current.getDay())
    case 'End':
      return addDays(current, 6 - current.getDay())
    default:
      return null
  }
}

/** Os dias do mês na grade (domingo primeiro), com vãos antes do dia 1. */
export function monthCells(month: Date) {
  const cells: (Date | null)[] = Array(month.getDay()).fill(null)
  const days = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate()
  for (let day = 1; day <= days; day++) {
    cells.push(new Date(month.getFullYear(), month.getMonth(), day))
  }
  return cells
}
