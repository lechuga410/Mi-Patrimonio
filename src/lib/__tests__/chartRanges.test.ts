import { describe, expect, it } from 'vitest'
import { savingsMaxStart, dailyInterestRangeFor } from '../chartRanges'

describe('savingsMaxStart', () => {
  it('nunca supera nowIndex (no viaja al futuro)', () => {
    expect(savingsMaxStart(40, 12, 27)).toBe(27)
  })
  it('sin puntos suficientes devuelve 0', () => {
    expect(savingsMaxStart(10, 12, 9)).toBe(0)
  })
})

describe('dailyInterestRangeFor', () => {
  const now = new Date('2026-12-19T12:00:00')
  it('daily = últimos 31 días terminando hoy', () => {
    expect(dailyInterestRangeFor('daily', now, '', '')).toEqual({ startDate: '2026-11-19', endDate: '2026-12-19' })
  })
  it('horizonte N termina hoy', () => {
    expect(dailyInterestRangeFor('7', now, '', '')).toEqual({ startDate: '2026-12-13', endDate: '2026-12-19' })
  })
  it('custom inválida devuelve undefined', () => {
    expect(dailyInterestRangeFor('custom', now, '2026-12-31', '2026-12-01')).toBeUndefined()
    expect(dailyInterestRangeFor('custom', now, 'bad', '2026-12-01')).toBeUndefined()
  })
})
