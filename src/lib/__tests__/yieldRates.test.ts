import { describe, expect, it } from 'vitest'
import { growBalance, rateAt, withYieldChange } from '../yieldRates'
import type { Investment } from '../../types'

const YEAR = 365 * 24 * 60 * 60 * 1000

const schedule = (annualYield: number, yieldHistory: { from: number; rate: number }[] = []) =>
  ({ annualYield, yieldHistory }) as Pick<Investment, 'annualYield' | 'yieldHistory'>

describe('growBalance (EA compuesta por tramos)', () => {
  it('crece exactamente 10% EA en un año', () => {
    expect(growBalance(1000, schedule(10), 0, YEAR)).toBeCloseTo(1100, 6)
  })
  it('respeta cambios de tasa por tramos', () => {
    const s = withYieldChange({ annualYield: 10, yieldHistory: [] } as unknown as Investment, 20, YEAR / 2)
    const expected = 1000 * Math.pow(1.1, 0.5) * Math.pow(1.2, 0.5)
    expect(growBalance(1000, s, 0, YEAR)).toBeCloseTo(expected, 6)
  })
  it('rateAt devuelve la tasa vigente en cada momento', () => {
    const s = withYieldChange({ annualYield: 10, yieldHistory: [] } as unknown as Investment, 20, YEAR)
    expect(rateAt(s, 0)).toBe(10)
    expect(rateAt(s, YEAR)).toBe(20)
  })
  it('sin historia usa annualYield', () => {
    expect(rateAt(schedule(8), 12345)).toBe(8)
  })
})
