import { describe, expect, it } from 'vitest'
import {
  versionDay,
  versionDayKey,
  versionMoment,
  versionSize,
  versionTextChange,
  versionTime,
} from './version-format'

// Terça, 1 de dezembro de 2026, à tarde
const NOW = new Date(2026, 11, 1, 15, 0)
const at = (day: number, hour: number, minute = 0, month = 11, year = 2026) =>
  new Date(year, month, day, hour, minute).toISOString()

describe('versionDay', () => {
  it('names today, yesterday and the last week', () => {
    expect(versionDay(at(1, 9), NOW)).toBe('Hoje · 1 dez')
    expect(versionDay(at(30, 22, 0, 10), NOW)).toBe('Ontem · 30 nov')
    expect(versionDay(at(28, 10, 0, 10), NOW)).toBe('Sáb · 28 nov')
  })

  it('shows only the date from a week back, with the year when it differs', () => {
    expect(versionDay(at(3, 10, 0, 10), NOW)).toBe('3 nov')
    expect(versionDay(at(20, 10, 0, 11, 2025), NOW)).toBe('20 dez 2025')
  })
})

describe('versionMoment and versionTime', () => {
  it('pads hours and minutes', () => {
    expect(versionTime(at(1, 9, 5))).toBe('09:05')
  })

  it('combines the short day and the time', () => {
    expect(versionMoment(at(1, 11, 47), NOW)).toBe('hoje, 11:47')
    expect(versionMoment(at(28, 15, 0, 10), NOW)).toBe('sáb, 15:00')
    expect(versionMoment(at(3, 9, 5, 10), NOW)).toBe('3 nov, 09:05')
  })
})

describe('versionDayKey', () => {
  it('groups versions of the same local day', () => {
    expect(versionDayKey(at(1, 0, 5))).toBe(versionDayKey(at(1, 23, 55)))
    expect(versionDayKey(at(1, 0, 5))).not.toBe(
      versionDayKey(at(30, 23, 55, 10)),
    )
  })
})

describe('versionSize', () => {
  it('uses B, KB and MB with a Portuguese decimal comma', () => {
    expect(versionSize(512)).toBe('512 B')
    expect(versionSize(12.4 * 1024)).toBe('12,4 KB')
    expect(versionSize(3 * 1024 * 1024)).toBe('3 MB')
  })
})

describe('versionTextChange', () => {
  it('shows how many characters were added or removed', () => {
    expect(versionTextChange(1325, 1240, false)).toBe('+85 caracteres')
    expect(versionTextChange(1228, 1240, false)).toBe('−12 caracteres')
    expect(versionTextChange(1241, 1240, false)).toBe('+1 caractere')
    expect(versionTextChange(4240, 1240, false)).toBe('+3.000 caracteres')
  })

  it('shows nothing when the text did not change', () => {
    expect(versionTextChange(1240, 1240, false)).toBeNull()
  })

  it('shows nothing when a count is missing', () => {
    expect(versionTextChange(null, 1240, false)).toBeNull()
    expect(versionTextChange(1240, null, false)).toBeNull()
  })

  it('shows the total only on the oldest version of all', () => {
    expect(versionTextChange(1240, undefined, true)).toBe('1.240 caracteres')
    expect(versionTextChange(1240, undefined, false)).toBeNull()
    expect(versionTextChange(null, undefined, true)).toBeNull()
  })
})
