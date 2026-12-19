import { describe, expect, it } from 'vitest'
import { calculateInvestmentPerformance } from '../investmentPerformance'
import { appendDailyInterestSnapshots, estimateInvestmentBalanceNow } from '../dailyInterestHistory'
import type { Investment, Movement } from '../../types'

const now = new Date('2026-12-19T12:00:00')

const base: Investment = {
  id: 'inv-1', name: 'Cajita', institution: 'Nu', type: 'Inversión',
  value: 1_000_000, growth: 0, monthlyIncome: 0, annualYield: 12,
  status: 'real', accent: '#2459a6', date: '2026-01-01', openingTime: '12:00',
}

function assertSameBalance(investment: Investment, movements: Movement[]) {
  const perf = calculateInvestmentPerformance(investment, movements, now)
  const snap = estimateInvestmentBalanceNow(investment, movements, [], now)
  expect(perf.currentValue).toBeCloseTo(snap, 0)
}

describe('consistencia de saldo actual (una sola fuente de verdad)', () => {
  it('sin movimientos', () => assertSameBalance(base, []))
  it('con aporte posterior', () => assertSameBalance(base, [
    { id: 'm1', title: 'Aporte', date: '2026-06-01', time: '12:00', amount: 500_000, direction: 'transfer', category: 'Aporte', investmentId: 'inv-1' },
  ]))
  it('con corte verificado', () => assertSameBalance(
    { ...base, verifiedBalance: 1_050_000, verifiedAt: '2026-11-01T12:00:00', verifiedPrincipal: 1_000_000 },
    [],
  ))
  it('con gasto desde la cuenta', () => assertSameBalance(base, [
    { id: 'm2', title: 'Compra', date: '2026-07-01', time: '12:00', amount: 100_000, direction: 'expense', category: 'Compras', investmentId: 'inv-1' },
  ]))
  it('con cadena de snapshots diarios generada (ancla de fin de día)', () => {
    const snapshots = appendDailyInterestSnapshots([base], [], [], now)
    expect(snapshots.length).toBeGreaterThan(300)
    const perf = calculateInvestmentPerformance(base, [], now)
    const est = estimateInvestmentBalanceNow(base, [], snapshots, now)
    expect(est).toBeCloseTo(perf.currentValue, 0)
  })
})
