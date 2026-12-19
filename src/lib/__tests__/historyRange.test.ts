import { describe, expect, it } from 'vitest'
import { calculateInvestmentHistory, calculateInvestmentPerformance } from '../investmentPerformance'
import type { Investment, Movement } from '../../types'

const now = new Date('2026-12-19T12:00:00')
const MS_DAY = 24 * 60 * 60 * 1000

const inv: Investment = {
  id: 'inv', name: 'Fiduciaria', institution: 'Bancolombia', type: 'Inversión', value: 4_200_000, growth: 0,
  monthlyIncome: 0, annualYield: 9.5, status: 'real', accent: '#3182ce', date: '2026-05-15', openingTime: '09:00',
}
const openingAt = new Date('2026-05-15T09:00:00').getTime()

describe('historial: el rango nunca arranca antes de la apertura (sin "cliff")', () => {
  it('con rango "todo" (desde epoch) la primera muestra es la apertura, no ceros', () => {
    const history = calculateInvestmentHistory(inv, [], 0, now.getTime())
    expect(history.length).toBeGreaterThan(0)
    expect(history[0].timestamp).toBe(openingAt)
    expect(history[0].total).toBeCloseTo(4_200_000, -2)
    expect(history.every((point) => point.total > 0)).toBe(true)
  })
  it('un rango que empieza dentro de la vida de la cuenta no se toca', () => {
    const start = new Date('2026-10-01T00:00:00').getTime()
    const history = calculateInvestmentHistory(inv, [], start, now.getTime())
    expect(history[0].timestamp).toBe(start)
  })
  it('con corte anterior a la apertura, el historial arranca en la apertura con el saldo del corte', () => {
    const corte: Investment = { ...inv, verifiedBalance: 4_100_000, verifiedAt: '2026-05-01T09:00:00', verifiedPrincipal: 4_100_000 }
    const history = calculateInvestmentHistory(corte, [], 0, now.getTime())
    expect(history.length).toBeGreaterThan(0)
    expect(history[0].timestamp).toBeLessThanOrEqual(openingAt)
    expect(history[0].timestamp).toBeGreaterThanOrEqual(openingAt - 2)
    expect(history[0].total).toBeCloseTo(4_100_000, -3)
    expect(history.every((point) => point.total > 0)).toBe(true)
  })
  it('sin muestras posibles (rango anterior a la apertura) devuelve vacío, no ceros', () => {
    const history = calculateInvestmentHistory(inv, [], 0, openingAt - MS_DAY)
    expect(history).toEqual([])
  })
  it('el saldo actual no se altera por el recorte del rango', () => {
    const perf = calculateInvestmentPerformance(inv, [], now)
    expect(perf.currentValue).toBeGreaterThan(4_200_000)
  })
})

describe('regresión: nada de ceros fantasma en el historial', () => {
  it('ningún punto vale 0 si la cuenta siempre tuvo saldo', () => {
    const history = calculateInvestmentHistory(inv, [] as Movement[], openingAt, now.getTime())
    expect(history.some((point) => point.total === 0)).toBe(false)
  })
})
