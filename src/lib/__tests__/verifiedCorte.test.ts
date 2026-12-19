import { describe, expect, it } from 'vitest'
import { calculateInvestmentPerformance, calculateInvestmentHistory } from '../investmentPerformance'
import type { Investment, Movement } from '../../types'

const MS_DAY = 24 * 60 * 60 * 1000
const YEAR_MS = 365 * MS_DAY
const now = new Date('2026-12-19T12:00:00')

const mov = (over: Partial<Movement>): Movement => ({
  id: 'x', title: 't', date: '2026-01-01', time: '12:00', amount: 0, direction: 'transfer', category: 'c', ...over,
})
const aporte = mov({ id: 'a1', amount: 100_000, direction: 'transfer', investmentId: 'inv', date: '2026-01-01' })

const base: Investment = {
  id: 'inv', name: 'Cajita', institution: 'Nu', type: 'Inversión', value: 100_000, growth: 0, monthlyIncome: 0,
  annualYield: 12, status: 'real', accent: '#000', date: '2026-01-01', openingTime: '12:00',
}

describe('corte verificado (reset del punto de partida)', () => {
  it('saldo actual tras corte = saldo confirmado crecido + flujos posteriores', () => {
    const corte: Investment = { ...base, verifiedBalance: 200_000, verifiedAt: '2026-12-01T12:00:00', verifiedPrincipal: 100_000 }
    const perf = calculateInvestmentPerformance(corte, [aporte], now)
    const expected = 200_000 * Math.pow(1.12, (now.getTime() - new Date('2026-12-01T12:00:00').getTime()) / YEAR_MS)
    expect(perf.currentValue).toBeCloseTo(expected, -1)
    expect(perf.currentValue).toBeLessThan(215_000)
  })
  it('un corte anterior a la apertura no duplica el aporte ni explota el crecimiento', () => {
    const corte: Investment = { ...base, verifiedBalance: 50_000, verifiedAt: '2025-06-01T12:00:00', verifiedPrincipal: 50_000 }
    const perf = calculateInvestmentPerformance(corte, [aporte], now)
    const opening = new Date('2026-01-01T12:00:00')
    const growth = Math.pow(1.12, (now.getTime() - opening.getTime()) / YEAR_MS)
    // El corte se ancla a la apertura: (saldo del corte + aportes desde la apertura) crecidos
    expect(perf.currentValue).toBeCloseTo(150_000 * growth, -2)
  })
  it('el mes siguiente al corte crece a la tasa EA, sin aceleración extra', () => {
    const corte: Investment = { ...base, verifiedBalance: 200_000, verifiedAt: '2026-12-01T12:00:00', verifiedPrincipal: 100_000 }
    const perf = calculateInvestmentPerformance(corte, [aporte], now)
    const nextMonth = new Date(now.getFullYear(), now.getMonth() + 1, now.getDate(), 12)
    const esperadoMensual = perf.currentValue * (Math.pow(1.12, (nextMonth.getTime() - now.getTime()) / YEAR_MS) - 1)
    expect(perf.monthlyEstimate).toBeCloseTo(esperadoMensual, -1)
  })
  it('la historia converge al saldo confirmado en la fecha del corte', () => {
    const corte: Investment = { ...base, verifiedBalance: 200_000, verifiedAt: '2026-12-01T12:00:00', verifiedPrincipal: 100_000 }
    const history = calculateInvestmentHistory(corte, [aporte], new Date('2026-10-01T12:00:00').getTime(), now.getTime())
    const puntoCorte = history.find((point) => Math.abs(point.timestamp - new Date('2026-12-01T12:00:00').getTime()) < MS_DAY / 2)
    expect(puntoCorte).toBeDefined()
    expect(puntoCorte!.total).toBeCloseTo(200_000, -2)
  })
})
