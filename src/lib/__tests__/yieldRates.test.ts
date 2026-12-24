import { describe, expect, it } from 'vitest'
import { formatRate, formatRateDigits, growBalance, rateAt, rateFromDigits, rateToDigits, withYieldChange } from '../yieldRates'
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

describe('campo de la tasa (dígitos con punto antes de los dos últimos)', () => {
  it('convierte lo que se escribe a la tasa real', () => {
    expect(rateFromDigits('940')).toBe(9.4)
    expect(rateFromDigits('1300')).toBe(13)
    expect(rateFromDigits('9')).toBe(0.09)
    expect(rateFromDigits('10000')).toBe(100)
  })

  it('rechaza lo que no son dígitos y lo que supera el tope', () => {
    expect(rateFromDigits('')).toBeUndefined()
    expect(rateFromDigits('9a')).toBeUndefined()
    expect(rateFromDigits('9,4')).toBeUndefined()
    expect(rateFromDigits('10001')).toBeUndefined()
    expect(rateFromDigits('99999')).toBeUndefined()
  })

  it('muestra siempre dos decimales mientras se escribe (el cero no se pierde)', () => {
    expect(formatRateDigits('940')).toBe('9.40')
    expect(formatRateDigits('1300')).toBe('13.00')
    expect(formatRateDigits('9')).toBe('0.09')
    expect(formatRateDigits('')).toBe('')
  })

  it('la tasa guardada se muestra con sus dos decimales', () => {
    expect(formatRate(9.4)).toBe('9.40')
    expect(formatRate(13)).toBe('13.00')
    expect(formatRate(9.35)).toBe('9.35')
  })

  it('ida y vuelta: 9.4 → "940" → 9.4 y la vista es "9.40"', () => {
    expect(rateToDigits(9.4)).toBe('940')
    expect(rateFromDigits(rateToDigits(9.4))).toBe(9.4)
    expect(formatRateDigits(rateToDigits(9.4))).toBe('9.40')
  })
})
