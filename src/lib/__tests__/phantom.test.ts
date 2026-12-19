import { describe, expect, it } from 'vitest'
import { calculateInvestmentPerformance, untrackedBaseline } from '../investmentPerformance'
import type { Investment, Movement } from '../../types'

const now = new Date('2026-12-19T12:00:00')

const mov = (over: Partial<Movement>): Movement => ({
  id: 'x', title: 't', date: '2026-01-01', time: '12:00', amount: 0, direction: 'transfer', category: 'c', ...over,
})
const aporte1M = mov({ id: 'a1', amount: 1_000_000, direction: 'transfer', investmentId: 'inv', date: '2026-01-01' })
// Saldo exacto al 1 de junio (1.000.000 × 1.1^(151/365)) para un retiro total real
const grownAtJune = 1_000_000 * Math.pow(1.1, (new Date('2026-06-01T12:00:00').getTime() - new Date('2026-01-01T12:00:00').getTime()) / (365 * 24 * 60 * 60 * 1000))
const retiroTotalInteres = mov({ id: 'w1', amount: Math.round(grownAtJune), direction: 'withdrawal', investmentId: 'inv', date: '2026-06-01' })

const inv = (over: Partial<Investment>): Investment => ({
  id: 'inv', name: 'Cajita', institution: 'Nu', type: 'Inversión', value: 0, growth: 0, monthlyIncome: 0,
  annualYield: 10, status: 'real', accent: '#000', date: '2026-01-01', openingTime: '12:00', ...over,
})

describe('H15: sin capital fantasma al retirar intereses', () => {
  it('retiro total del saldo crecido deja 0 (no resucita intereses)', () => {
    const perf = calculateInvestmentPerformance(inv({ value: 0 }), [aporte1M, retiroTotalInteres], now)
    expect(Math.abs(perf.currentValue)).toBeLessThan(2)
  })
  it('retiro parcial de intereses deja solo el residuo real', () => {
    const retiro = mov({ id: 'w2', amount: 1_030_000, direction: 'withdrawal', investmentId: 'inv', date: '2026-06-01' })
    const perf = calculateInvestmentPerformance(inv({ value: 10_000 }), [aporte1M, retiro], now)
    expect(perf.currentValue).toBeGreaterThan(8_000)
    expect(perf.currentValue).toBeLessThan(13_000)
  })
  it('capital no registrado con retiros (neto negativo) se conserva', () => {
    const retiro = mov({ id: 'w3', amount: 200_000, direction: 'withdrawal', investmentId: 'inv', date: '2026-06-01' })
    const perf = calculateInvestmentPerformance(inv({ value: 800_000, annualYield: 0 }), [retiro], now)
    expect(perf.currentValue).toBeCloseTo(800_000, 0)
  })
  it('untrackedBaseline: tabla de decisiones', () => {
    expect(untrackedBaseline(0, -39_723)).toBe(0)
    expect(untrackedBaseline(10_000, -30_000)).toBe(0)
    expect(untrackedBaseline(800_000, -200_000)).toBe(1_000_000)
    expect(untrackedBaseline(1_000_000, 1_000_000)).toBe(0)
    expect(untrackedBaseline(1_500_000, 1_000_000)).toBe(500_000)
  })
})
