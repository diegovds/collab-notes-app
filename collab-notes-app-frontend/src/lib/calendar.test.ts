import { describe, expect, it } from 'vitest'
import {
  addMonths,
  dayForKey,
  dayKey,
  fromKey,
  monthCells,
  monthLabel,
  splitValue,
  toValue,
} from './calendar'

describe('dayKey and fromKey', () => {
  it('round-trip a local day', () => {
    const day = new Date(2026, 0, 5)
    expect(dayKey(day)).toBe('2026-01-05')
    expect(fromKey('2026-01-05').getTime()).toBe(day.getTime())
  })
})

describe('addMonths', () => {
  it('keeps the day when the next month has it', () => {
    expect(dayKey(addMonths(new Date(2026, 2, 15), 1))).toBe('2026-04-15')
  })

  it('stops at the last day instead of spilling over', () => {
    expect(dayKey(addMonths(new Date(2026, 0, 31), 1))).toBe('2026-02-28')
    expect(dayKey(addMonths(new Date(2028, 0, 31), 1))).toBe('2028-02-29')
    expect(dayKey(addMonths(new Date(2026, 2, 31), -1))).toBe('2026-02-28')
  })
})

describe('dayForKey', () => {
  // Terça, 1 de dezembro de 2026
  const tuesday = new Date(2026, 11, 1)
  const move = (key: string) => {
    const next = dayForKey(key, tuesday)
    return next && dayKey(next)
  }

  it('moves by day, week and month', () => {
    expect(move('ArrowLeft')).toBe('2026-11-30')
    expect(move('ArrowRight')).toBe('2026-12-02')
    expect(move('ArrowUp')).toBe('2026-11-24')
    expect(move('ArrowDown')).toBe('2026-12-08')
    expect(move('PageUp')).toBe('2026-11-01')
    expect(move('PageDown')).toBe('2027-01-01')
  })

  it('goes to the start and the end of the week (Sunday first)', () => {
    expect(move('Home')).toBe('2026-11-29')
    expect(move('End')).toBe('2026-12-05')
  })

  it('ignores other keys', () => {
    expect(move('Enter')).toBeNull()
  })
})

describe('monthCells', () => {
  it('pads the first week and lists every day', () => {
    // Dezembro de 2026 começa numa terça: domingo e segunda ficam vazios
    const cells = monthCells(new Date(2026, 11, 1))
    expect(cells.slice(0, 2)).toEqual([null, null])
    expect(cells[2]?.getDate()).toBe(1)
    expect(cells.filter(Boolean)).toHaveLength(31)
  })
})

describe('monthLabel', () => {
  it('is the month name, capitalized, with the year', () => {
    expect(monthLabel(new Date(2026, 11, 1))).toBe('Dezembro de 2026')
  })
})

describe('splitValue and toValue', () => {
  it('split the datetime-local value and handle empty', () => {
    expect(splitValue('2026-12-20T18:00')).toEqual({
      date: '2026-12-20',
      hour: '18',
      minute: '00',
    })
    expect(splitValue('')).toEqual({ date: '', hour: '', minute: '' })
  })

  it('pads single digits', () => {
    expect(toValue('2026-12-20', '8', '5')).toBe('2026-12-20T08:05')
  })

  it('refuses a missing day or an impossible time', () => {
    expect(toValue('', '18', '00')).toBeNull()
    expect(toValue('2026-12-20', '24', '00')).toBeNull()
    expect(toValue('2026-12-20', '18', '60')).toBeNull()
    expect(toValue('2026-12-20', '', '00')).toBeNull()
    expect(toValue('2026-12-20', '1a', '00')).toBeNull()
  })
})
