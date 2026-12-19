import { describe, expect, it } from 'vitest'
import { suggestMonthlyIncome } from '../finance'
import type { Movement } from '../../types'

const income = (date: string, amount: number): Movement => ({
  id: `${date}-${amount}`, title: 'Ingreso', date, amount, direction: 'income', category: 'Salario',
})

describe('suggestMonthlyIncome', () => {
  const now = new Date('2026-12-19T12:00:00')

  it('sin ingresos devuelve 0', () => {
    expect(suggestMonthlyIncome([], 3, now)).toBe(0)
  })
  it('promedia los últimos 3 meses completos y excluye el mes en curso', () => {
    expect(suggestMonthlyIncome([
      income('2026-09-15', 3_000_000),
      income('2026-10-15', 3_000_000),
      income('2026-11-15', 3_000_000),
      income('2026-12-15', 9_999_999), // mes en curso: fuera
    ], 3, now)).toBe(3_000_000)
  })
  it('divide entre N meses aunque alguno no tenga ingresos', () => {
    expect(suggestMonthlyIncome([income('2026-11-15', 6_000_000)], 3, now)).toBe(2_000_000)
  })
  it('ignora transferencias', () => {
    expect(suggestMonthlyIncome([
      { ...income('2026-11-15', 1_000_000) },
      { id: 't1', title: 'Aporte', date: '2026-11-16', amount: 5_000_000, direction: 'transfer', category: 'Aporte' },
    ], 3, now)).toBeCloseTo(333_333.33, 0)
  })
})
