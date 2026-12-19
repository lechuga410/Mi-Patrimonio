import { describe, expect, it } from 'vitest'
import { migrateIncomeActivities, monthlySpent } from '../finance'
import type { Movement } from '../../types'

const income = (over: Partial<Movement> = {}): Movement => ({
  id: 'm1', title: 'Salario', date: '2026-12-10', amount: 1_000_000, direction: 'income', category: 'Salario', ...over,
})

describe('migrateIncomeActivities', () => {
  it('devuelve la misma referencia si no hay nada que migrar', () => {
    const list = [income({ incomeActivity: 'Empleo' })]
    expect(migrateIncomeActivities(list)).toBe(list)
  })
  it('rellena Empleo solo en ingresos sin actividad', () => {
    const list = [income(), income({ id: 'm2', incomeActivity: 'Freelance' })]
    const out = migrateIncomeActivities(list)
    expect(out).not.toBe(list)
    expect(out[0].incomeActivity).toBe('Empleo')
    expect(out[1].incomeActivity).toBe('Freelance')
  })
})

describe('monthlySpent', () => {
  const now = new Date('2026-12-19T12:00:00')
  const expense = (date: string, amount: number, direction: Movement['direction'] = 'expense'): Movement => ({
    id: `${date}-${amount}-${direction}`, title: 'x', date, amount, direction, category: 'c',
  })
  it('suma solo gastos del mes hasta hoy', () => {
    expect(monthlySpent([
      expense('2026-12-01', 100),
      expense('2026-12-19', 50),
      expense('2026-12-25', 999),   // futura: no cuenta
      expense('2026-11-30', 777),   // otro mes: no cuenta
      expense('2026-12-10', 30, 'transfer'), // transferencia: no cuenta
    ], now)).toBe(150)
  })
})
