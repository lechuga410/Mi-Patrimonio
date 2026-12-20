import { describe, expect, it } from 'vitest'
import { buildDailySeries, buildMonthlySeries, savingsWindowStats, seriesFor } from '../savingsSeries'
import type { Movement } from '../../types'

const movement = (id: string, date: string, amount: number, direction: Movement['direction']): Movement => ({
  id,
  title: id,
  date,
  amount,
  direction,
  category: direction === 'income' ? 'Salario' : 'Vivienda',
})

const now = new Date(2026, 11, 20) // 20 de diciembre de 2026

const movements: Movement[] = [
  movement('a', '2026-12-05', 5_000_000, 'income'),
  movement('b', '2026-12-10', 2_000_000, 'expense'),
  movement('c', '2026-12-18', 1_000_000, 'expense'),
  movement('d', '2026-11-05', 4_000_000, 'income'),
  movement('e', '2026-11-20', 1_000_000, 'expense'),
  movement('f', '2026-09-05', 3_000_000, 'income'),
]

describe('buildMonthlySeries', () => {
  it('devuelve exactamente los últimos N meses terminando en el mes en curso', () => {
    const points = buildMonthlySeries(movements, now, 3)
    expect(points.map((point) => point.key)).toEqual(['2026-10', '2026-11', '2026-12'])
  })

  it('desde el inicio usa todo el historial', () => {
    const points = buildMonthlySeries(movements, now, 'all')
    expect(points[0].key).toBe('2026-09')
    expect(points.at(-1)?.key).toBe('2026-12')
  })

  it('no acorta la ventana si el historial es más corto que la temporalidad', () => {
    const points = buildMonthlySeries(movements, now, 12)
    expect(points).toHaveLength(4)
    expect(points[0].key).toBe('2026-09')
  })

  it('el acumulado es histórico: el mes anterior a la ventana ya viene sumado', () => {
    const points = buildMonthlySeries(movements, now, 1)
    expect(points).toHaveLength(1)
    // 3.000.000 (sep) + 4.000.000 (nov) + 5.000.000 (dic) = 12.000.000 de ingresos acumulados
    expect(points[0].cumIncome).toBe(12_000_000)
    // ahorro acumulado: 3.000.000 + 3.000.000 + 2.000.000 = 8.000.000
    expect(points[0].cumSavings).toBe(8_000_000)
  })

  it('sin movimientos devuelve una serie vacía', () => {
    expect(buildMonthlySeries([], now, 6)).toEqual([])
  })
})

describe('buildDailySeries', () => {
  it('va del día 1 a hoy, con un punto por día', () => {
    const points = buildDailySeries(movements, now)
    expect(points).toHaveLength(20)
    expect(points[0].key).toBe('2026-12-01')
    expect(points.at(-1)?.key).toBe('2026-12-20')
  })

  it('acumula solo los movimientos del mes en curso', () => {
    const points = buildDailySeries(movements, now)
    expect(points.at(-1)?.cumIncome).toBe(5_000_000)
    expect(points.at(-1)?.cumSavings).toBe(2_000_000)
    // el 5 de diciembre ya entró el ingreso
    expect(points[4].cumIncome).toBe(5_000_000)
    expect(points[3].cumIncome).toBe(0)
  })

  it('los días sin movimiento mantienen el acumulado plano', () => {
    const points = buildDailySeries(movements, now)
    expect(points[9].cumIncome).toBe(5_000_000)
    expect(points[9].cumSavings).toBe(3_000_000)
  })
})

describe('savingsWindowStats', () => {
  it('calcula ingresos, ahorro y tasa del periodo mostrado', () => {
    const stats = savingsWindowStats(buildDailySeries(movements, now))
    expect(stats.income).toBe(5_000_000)
    expect(stats.savings).toBe(2_000_000)
    expect(stats.rate).toBeCloseTo(40, 5)
  })

  it('sin ingresos la tasa es 0 (no NaN)', () => {
    const stats = savingsWindowStats(buildMonthlySeries([movement('x', '2026-12-02', 500, 'expense')], now, 1))
    expect(stats.rate).toBe(0)
  })
})

describe('seriesFor', () => {
  it('la temporalidad de 1 mes usa la vista diaria', () => {
    expect(seriesFor(movements, now, '1')).toHaveLength(20)
    expect(seriesFor(movements, now, '1')[0].label).toBe('1')
  })

  it('las demás temporalidades usan la vista mensual', () => {
    expect(seriesFor(movements, now, '3').map((point) => point.key)).toEqual(['2026-10', '2026-11', '2026-12'])
    expect(seriesFor(movements, now, 'all')).toHaveLength(4)
  })
})
