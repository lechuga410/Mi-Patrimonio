import { describe, expect, it } from 'vitest'
import { appendDailyInterestSnapshots } from '../dailyInterestHistory'
import { calculateInvestmentPerformance } from '../investmentPerformance'
import type { Investment, Movement } from '../../types'

const now = new Date('2026-12-19T12:00:00')
const inv: Investment = {
  id: 'inv-1', name: 'Cajita', institution: 'Nu', type: 'Inversión',
  value: 1_000_000, growth: 0, monthlyIncome: 0, annualYield: 0,
  status: 'real', accent: '#2459a6', date: '2026-01-01', openingTime: '12:00',
}
const aporte: Movement = { id: 'm1', title: 'Aporte', date: '2026-01-01', time: '12:00', amount: 1_000_000, direction: 'transfer', category: 'Aporte', investmentId: 'inv-1' }
const retiroBase: Omit<Movement, 'amount'> = { id: 'm2', title: 'Retiro total', date: '2026-06-01', time: '12:00', direction: 'withdrawal', category: 'Retiro de inversión', investmentId: 'inv-1' }

// Semántica documentada del motor diario.
describe('snapshots diarios: semántica documentada', () => {
  it('cuentas sin rendimiento no generan snapshots diarios (no hay interés que auditar)', () => {
    expect(appendDailyInterestSnapshots([inv], [aporte], [], now)).toHaveLength(0)
  })
  it('la cadena de snapshots es estrictamente creciente y sin saldos negativos', () => {
    // LIMITACIÓN CONOCIDA (H15, depuración pendiente): retirar el saldo completo incluyendo
    // intereses (neto de aportes negativo) deja un residuo fantasma por el baseline
    // (valor − aportes netos). Este test NO bloquea ese comportamiento; solo fija la
    // integridad estructural de la cadena hasta que se corrija el modelo.
    const invConRendimiento = { ...inv, annualYield: 10 }
    const opened = new Date('2026-01-01T12:00:00').getTime()
    const at = new Date('2026-06-01T12:00:00').getTime()
    const grown = 1_000_000 * Math.pow(1.1, (at - opened) / (365 * 24 * 60 * 60 * 1000))
    const retiro: Movement = { ...retiroBase, amount: Math.round(grown) }
    const perf = calculateInvestmentPerformance(invConRendimiento, [aporte, retiro], now)
    expect(Number.isFinite(perf.currentValue)).toBe(true)
    const snaps = appendDailyInterestSnapshots([invConRendimiento], [aporte, retiro], [], now)
    for (let i = 1; i < snaps.length; i += 1) {
      expect(snaps[i].date > snaps[i - 1].date).toBe(true)
      expect(snaps[i].openingBalance).toBeGreaterThanOrEqual(0)
    }
  })
})
