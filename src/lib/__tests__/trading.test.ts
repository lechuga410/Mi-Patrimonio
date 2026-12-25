import { describe, expect, it } from 'vitest'
import { construirLotes, duracion, resumirLotes, type DealTrading } from '../trading'

const deal = (over: Partial<DealTrading>): DealTrading => ({
  ticket: 1,
  positionId: 100,
  symbol: 'XAUUSD',
  type: 'buy',
  entry: 'in',
  volume: 0.1,
  price: 2050,
  profit: 0,
  commission: 0,
  swap: 0,
  fee: 0,
  time: '2026-12-25T14:00:00',
  ...over,
})

describe('armado de lotes desde los deals', () => {
  it('un lote ganado suma bruto y resta comisiones y swap', () => {
    const lotes = construirLotes([
      deal({ ticket: 1, entry: 'in', type: 'buy', volume: 0.1, price: 2050.1, commission: -0.35 }),
      deal({ ticket: 2, entry: 'out', type: 'sell', volume: 0.1, price: 2058.4, profit: 83, commission: -0.35, swap: -0.12, time: '2026-12-25T16:30:00' }),
    ])
    expect(lotes).toHaveLength(1)
    const [lote] = lotes
    expect(lote.bruto).toBeCloseTo(83, 6)
    expect(lote.costos).toBeCloseTo(-0.82, 6)
    expect(lote.net).toBeCloseTo(82.18, 6)
    expect(lote.result).toBe('ganada')
    expect(lote.side).toBe('buy')
    expect(lote.entryPrice).toBeCloseTo(2050.1, 6)
    expect(lote.exitPrice).toBeCloseTo(2058.4, 6)
    expect(lote.minutos).toBe(150)
  })

  it('un lote perdido se marca como perdida', () => {
    const [lote] = construirLotes([
      deal({ ticket: 3, positionId: 200, entry: 'in', price: 2060, commission: -0.35 }),
      deal({ ticket: 4, positionId: 200, entry: 'out', price: 2053, profit: -35, commission: -0.35, time: '2026-12-25T15:00:00' }),
    ])
    expect(lote.result).toBe('perdida')
    expect(lote.net).toBeCloseTo(-35.7, 6)
  })

  it('un cierre parcial deja el volumen cerrado y toma la última salida', () => {
    const [lote] = construirLotes([
      deal({ ticket: 5, positionId: 300, entry: 'in', volume: 0.3, price: 2050 }),
      deal({ ticket: 6, positionId: 300, entry: 'out', volume: 0.1, price: 2054, profit: 4, time: '2026-12-25T15:00:00' }),
      deal({ ticket: 7, positionId: 300, entry: 'out', volume: 0.2, price: 2056, profit: 12, time: '2026-12-25T17:00:00' }),
    ])
    expect(lote.volume).toBeCloseTo(0.3, 6)
    expect(lote.closedVolume).toBeCloseTo(0.3, 6)
    expect(lote.net).toBeCloseTo(16, 6)
    expect(lote.closedAt).toBe('2026-12-25T17:00:00')
  })

  it('un lote solo con entrada queda sin cerrar y no entra en el resumen', () => {
    const lotes = construirLotes([deal({ ticket: 8, positionId: 400, entry: 'in' })])
    expect(lotes[0].closedAt).toBeNull()
    expect(lotes[0].minutos).toBeNull()
    expect(resumirLotes(lotes).cerradas).toBe(0)
  })

  it('ignora deals sin lote (por ejemplo un depósito de balance)', () => {
    const lotes = construirLotes([deal({ ticket: 9, positionId: 0, entry: 'in' })])
    expect(lotes).toHaveLength(0)
  })
})

describe('resumen de la cuenta', () => {
  const lotes = construirLotes([
    deal({ ticket: 10, positionId: 500, entry: 'in' }),
    deal({ ticket: 11, positionId: 500, entry: 'out', profit: 50, time: '2026-12-25T15:00:00' }),
    deal({ ticket: 12, positionId: 600, entry: 'in' }),
    deal({ ticket: 13, positionId: 600, entry: 'out', profit: -20, time: '2026-12-25T15:00:00' }),
    deal({ ticket: 14, positionId: 700, entry: 'in' }),
    deal({ ticket: 15, positionId: 700, entry: 'out', profit: -10, time: '2026-12-25T15:00:00' }),
  ])

  it('cuenta ganadas, perdidas, neto y tasa de acierto', () => {
    const resumen = resumirLotes(lotes)
    expect(resumen.cerradas).toBe(3)
    expect(resumen.ganadas).toBe(1)
    expect(resumen.perdidas).toBe(2)
    expect(resumen.neto).toBe(20)
    expect(Math.round(resumen.tasaAcierto)).toBe(33)
  })

  it('identifica la mejor y la peor operación', () => {
    const resumen = resumirLotes(lotes)
    expect(resumen.mejor?.net).toBe(50)
    expect(resumen.peor?.net).toBe(-20)
  })

  it('sin operaciones no divide por cero', () => {
    expect(resumirLotes([]).tasaAcierto).toBe(0)
    expect(resumirLotes([]).neto).toBe(0)
  })
})

describe('duración legible', () => {
  it('minutos, horas y días', () => {
    expect(duracion(45)).toBe('45 min')
    expect(duracion(65)).toBe('1 h 05 min')
    expect(duracion(120)).toBe('2 h')
    expect(duracion(1500)).toBe('1 d 1 h')
    expect(duracion(null)).toBe('—')
  })
})
