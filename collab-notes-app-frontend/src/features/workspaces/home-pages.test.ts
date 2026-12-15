import { describe, expect, it } from 'vitest'
import type { TreePage } from '@/hooks/use-page-tree'
import { changedLabel, recentPages, subpagesLabel } from './home-pages'

describe('changedLabel', () => {
  // 14 dez 2026, 15:00 em São Paulo (fuso fixo nos testes)
  const now = new Date('2026-12-14T15:00:00-03:00').getTime()
  const at = (local: string) => new Date(`${local}-03:00`).toISOString()

  it('says "agora" under a minute', () => {
    expect(changedLabel(at('2026-12-14T14:59:30'), now)).toBe('agora')
  })

  it('counts minutes under an hour', () => {
    expect(changedLabel(at('2026-12-14T14:55:00'), now)).toBe('há 5 min')
  })

  it('counts hours on the same day', () => {
    expect(changedLabel(at('2026-12-14T12:10:00'), now)).toBe('há 2 h')
  })

  it('says "ontem" for the previous calendar day, even a few hours ago', () => {
    expect(changedLabel(at('2026-12-13T23:30:00'), now)).toBe('ontem')
  })

  it('counts days up to six', () => {
    expect(changedLabel(at('2026-12-10T09:00:00'), now)).toBe('há 4 dias')
  })

  it('shows the date from a week on', () => {
    expect(changedLabel(at('2026-12-05T09:00:00'), now)).toBe('5 dez')
  })

  it('adds the year when it is not the current one', () => {
    expect(changedLabel(at('2025-11-20T09:00:00'), now)).toBe('20 nov 2025')
  })
})

function page(id: string, updatedAt: string): TreePage {
  return {
    id,
    workspaceId: 'w1',
    parentId: null,
    title: id,
    icon: null,
    position: 0,
    archivedAt: null,
    createdAt: '2026-12-01T10:00:00.000Z',
    updatedAt,
  } as TreePage
}

describe('subpagesLabel', () => {
  it('is empty without subpages', () => {
    expect(subpagesLabel(0)).toBe('')
  })

  it('uses the singular for one subpage', () => {
    expect(subpagesLabel(1)).toBe('1 subpágina')
  })

  it('uses the plural with the count', () => {
    expect(subpagesLabel(3)).toBe('3 subpáginas')
  })
})

describe('recentPages', () => {
  const pages = [
    page('a', '2026-12-10T10:00:00.000Z'),
    page('b', '2026-12-12T09:00:00.000Z'),
    page('c', '2026-12-11T10:00:00.000Z'),
    page('d', '2026-12-12T15:30:00.000Z'),
    page('e', '2026-12-01T10:00:00.000Z'),
  ]

  it('returns the most recently changed pages first', () => {
    expect(recentPages(pages).map((p) => p.id)).toEqual(['d', 'b', 'c', 'a'])
  })

  it('respects the limit', () => {
    expect(recentPages(pages, 2).map((p) => p.id)).toEqual(['d', 'b'])
  })

  it('is empty when every page would fit, so it never repeats the whole list', () => {
    expect(recentPages(pages.slice(0, 4))).toEqual([])
  })

  it('does not reorder the original list', () => {
    recentPages(pages)
    expect(pages.map((p) => p.id)).toEqual(['a', 'b', 'c', 'd', 'e'])
  })
})
