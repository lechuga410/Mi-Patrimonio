import { describe, expect, it } from 'vitest'
import { applyValueDeltas } from '../investmentOps'
import type { Investment } from '../../types'

const inv = (over: Partial<Investment> = {}): Investment => ({
  id: 'a', name: 'Cajita', institution: 'Nu', type: 'Inversión',
  value: 1_000, growth: 123, monthlyIncome: 45, annualYield: 10,
  status: 'real', accent: '#123', date: '2026-01-01', ...over,
})

describe('applyValueDeltas', () => {
  it('aplica el delta y conserva campos derivados intactos', () => {
    const [out] = applyValueDeltas([inv()], new Map([['a', 500]]))
    expect(out.value).toBe(1_500)
    expect(out.growth).toBe(123)
    expect(out.monthlyIncome).toBe(45)
  })
  it('no baja de cero en retiros que exceden', () => {
    const [out] = applyValueDeltas([inv()], new Map([['a', -5_000]]))
    expect(out.value).toBe(0)
  })
  it('ignora cuentas sin delta', () => {
    const original = inv()
    const [out] = applyValueDeltas([original], new Map())
    expect(out).toBe(original)
  })
})
