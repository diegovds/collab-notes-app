import { describe, expect, it } from 'vitest'
import { nameList } from './name-list'
import { timeAgo, timeFromNow } from './time-ago'
import { upsert } from './upsert'

/* Utilitários pequenos de lib/: tempo relativo, listas de nomes e upsert. */

const NOW = new Date(2026, 11, 1, 12, 0).getTime()
const MIN = 60_000
const DAY = 86_400_000

describe('timeAgo', () => {
  it('is "agora" under a minute', () => {
    expect(timeAgo(new Date(NOW - 30_000), NOW)).toBe('agora')
  })

  it('uses words where Portuguese has them ("ontem")', () => {
    expect(timeAgo(new Date(NOW - 5 * MIN), NOW)).toBe('há 5 minutos')
    expect(timeAgo(new Date(NOW - DAY), NOW)).toBe('ontem')
  })
})

describe('timeFromNow', () => {
  it('always uses a number', () => {
    expect(timeFromNow(new Date(NOW + DAY), NOW)).toBe('em 1 dia')
    expect(timeFromNow(new Date(NOW + 2 * DAY), NOW)).toBe('em 2 dias')
  })
})

describe('nameList', () => {
  it('joins up to three names with "e"', () => {
    expect(nameList(['Riscos'])).toBe('Riscos')
    expect(nameList(['Riscos', 'Métricas do trimestre'])).toBe(
      'Riscos e Métricas do trimestre',
    )
  })

  it('counts the rest past the limit', () => {
    expect(nameList(['S1', 'S2', 'S3', 'S4', 'S5'])).toBe('S1, S2, S3 e mais 2')
  })
})

describe('upsert', () => {
  const id = (item: { id: string }) => item.id

  it('appends a new item', () => {
    expect(upsert([{ id: 'a' }], { id: 'b' }, id)).toEqual([
      { id: 'a' },
      { id: 'b' },
    ])
  })

  it('replaces an item already there, in place (event before the API reply)', () => {
    const list = [
      { id: 'a', v: 1 },
      { id: 'b', v: 1 },
    ]
    expect(upsert(list, { id: 'a', v: 2 }, id)).toEqual([
      { id: 'a', v: 2 },
      { id: 'b', v: 1 },
    ])
  })

  it('leaves an empty cache alone', () => {
    expect(upsert(undefined, { id: 'a' }, id)).toBeUndefined()
  })
})
