import { describe, expect, it } from 'vitest'
import { createMovement, monthlySpent } from '../finance'
import { daysInMonth, monthlyFuelAllowance } from '../workProfile'
const expense = (date: string, amount: number) =>
  createMovement({ title: 'Gasto', amount, direction: 'expense', category: 'Gasto', date })

describe('el gasto del mes se renueva al cambiar de mes (no es una ventana de 30 días)', () => {
  const movements = [
    expense('2026-01-15', 100000),
    expense('2026-01-31', 50000),
    expense('2026-02-01', 30000),
    expense('2026-02-28', 20000),
    expense('2026-03-01', 7000),
  ]

  it('cuenta solo el mes en curso', () => {
    expect(monthlySpent(movements, new Date(2026, 0, 31, 23, 59))).toBe(150000)
  })

  it('se renueva en el primer instante del mes siguiente', () => {
    expect(monthlySpent(movements, new Date(2026, 1, 1, 0, 0))).toBe(30000)
  })

  it('en febrero (sin día 30) cuenta hasta su último día y luego arranca en cero', () => {
    expect(monthlySpent(movements, new Date(2026, 1, 28, 12, 0))).toBe(50000)
    expect(monthlySpent(movements, new Date(2026, 2, 1, 0, 0))).toBe(7000)
  })

  it('en un mes de 30 días también se renueva', () => {
    const april = [expense('2026-04-30', 5000), expense('2026-05-01', 800)]
    expect(monthlySpent(april, new Date(2026, 3, 30, 22, 0))).toBe(5000)
    expect(monthlySpent(april, new Date(2026, 4, 1, 0, 1))).toBe(800)
  })

  it('no cuenta gastos con fecha futura dentro del mismo mes', () => {
    const future = [expense('2026-04-10', 1000), expense('2026-04-30', 9000)]
    expect(monthlySpent(future, new Date(2026, 3, 10, 9, 0))).toBe(1000)
  })
})

describe('el techo del 15 % se rearma cada mes', () => {
  const salary = 3800000
  const allowance = monthlyFuelAllowance(salary)
  const movements = [expense('2026-01-20', allowance)] // se gastó todo el techo en enero
  const fuelAt = (date: Date) => Math.max(0, Math.min((allowance - monthlySpent(movements, date)) / allowance, 1))

  it('al 31 de enero queda sin combustible', () => {
    expect(fuelAt(new Date(2026, 0, 31, 23, 59))).toBe(0)
  })

  it('el 1 de febrero vuelve al 100 % (se renueva solo)', () => {
    expect(fuelAt(new Date(2026, 1, 1, 0, 0))).toBe(1)
  })
})

describe('días del mes (para la autonomía, sin asumir 30)', () => {
  it('febrero de 2026 tiene 28 y 2028 (bisiesto) tiene 29', () => {
    expect(daysInMonth(new Date(2026, 1, 15))).toBe(28)
    expect(daysInMonth(new Date(2028, 1, 15))).toBe(29)
  })

  it('abril 30, mayo 31', () => {
    expect(daysInMonth(new Date(2026, 3, 10))).toBe(30)
    expect(daysInMonth(new Date(2026, 4, 10))).toBe(31)
  })
})
