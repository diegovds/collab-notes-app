import { describe, expect, it } from 'vitest'
import {
  createdOn,
  expiryLabel,
  isActive,
  linkSummary,
  type ShareLink,
} from './share-format'

const NOW = new Date(2026, 11, 1, 12, 0) // 1 de dezembro de 2026, 12:00
const DAY = 86_400_000

const link = (expiresAt: string | null): ShareLink => ({
  id: 'l1',
  pageId: 'p1',
  role: 'viewer',
  expiresAt,
  createdBy: null,
  createdAt: NOW.toISOString(),
})

describe('isActive', () => {
  it('keeps links without expiry and those expiring in the future', () => {
    const now = NOW.getTime()
    expect(isActive(link(null), now)).toBe(true)
    expect(isActive(link(new Date(now + 1000).toISOString()), now)).toBe(true)
  })

  it('drops expired links (the API still returns them)', () => {
    const now = NOW.getTime()
    expect(isActive(link(new Date(now - 1000).toISOString()), now)).toBe(false)
  })
})

describe('expiryLabel and linkSummary', () => {
  it('says "Sem validade" without expiry', () => {
    expect(expiryLabel(null)).toBe('Sem validade')
    expect(linkSummary({ role: 'editor', expiresAt: null })).toBe(
      'Editor · sem validade',
    )
  })

  it('always uses a number for the expiry ("em 2 dias", never "depois de amanhã")', () => {
    const expiresAt = new Date(Date.now() + 2 * DAY + 60_000).toISOString()
    expect(expiryLabel(expiresAt)).toBe('Expira em 2 dias')
    expect(linkSummary({ role: 'viewer', expiresAt })).toBe(
      'Leitor · expira em 2 dias',
    )
  })
})

describe('createdOn', () => {
  it('is "agora" in the first minute', () => {
    expect(createdOn(new Date(NOW.getTime() - 30_000).toISOString(), NOW)).toBe(
      'agora',
    )
  })

  it('is day and month this year, with the year otherwise', () => {
    expect(createdOn(new Date(2026, 10, 12, 9).toISOString(), NOW)).toBe(
      '12 nov',
    )
    expect(createdOn(new Date(2025, 2, 3, 9).toISOString(), NOW)).toBe(
      '3 mar 2025',
    )
  })
})
