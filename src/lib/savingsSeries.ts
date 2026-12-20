// Series del panel de tasa de ahorro (extraído de SavingsRateChart para poder probarlo).
import type { Movement } from '../types'

export type SavingsHorizon = '1' | '3' | '6' | '12' | 'all'

export interface SavingsPoint {
  /** 'YYYY-MM' en vista mensual, 'YYYY-MM-DD' en vista diaria. */
  key: string
  /** Etiqueta corta del eje (mes abreviado o número de día). */
  label: string
  /** Título legible para el tooltip. */
  title: string
  income: number
  expense: number
  cumIncome: number
  cumSavings: number
}

export const SAVINGS_HORIZONS: [SavingsHorizon, string][] = [
  ['1', '1 mes'],
  ['3', '3 meses'],
  ['6', '6 meses'],
  ['12', '12 meses'],
  ['all', 'Desde el inicio'],
]

const monthKey = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
const dayKey = (date: Date) => `${monthKey(date)}-${String(date.getDate()).padStart(2, '0')}`
const flowsOf = (movements: Movement[]) => movements.filter((movement) => movement.direction === 'income' || movement.direction === 'expense')

const monthTitle = (key: string) =>
  new Date(Number(key.slice(0, 4)), Number(key.slice(5, 7)) - 1, 1).toLocaleDateString('es-CO', { month: 'long', year: 'numeric' })

const monthShort = (key: string) =>
  new Date(Number(key.slice(0, 4)), Number(key.slice(5, 7)) - 1, 1).toLocaleDateString('es-CO', { month: 'short' }).replace('.', '')

/** Totales por mes ('YYYY-MM'). */
export function monthlyTotals(movements: Movement[]): Map<string, { income: number; expense: number }> {
  const sums = new Map<string, { income: number; expense: number }>()
  flowsOf(movements).forEach((movement) => {
    const key = movement.date.slice(0, 7)
    const entry = sums.get(key) ?? { income: 0, expense: 0 }
    if (movement.direction === 'income') entry.income += movement.amount
    else entry.expense += movement.amount
    sums.set(key, entry)
  })
  return sums
}

/**
 * Vista mensual: los últimos `months` meses hasta el mes en curso (o todo el historial).
 * El acumulado es histórico, así la curva no se reinicia al cambiar de temporalidad.
 */
export function buildMonthlySeries(movements: Movement[], now: Date, months: number | 'all'): SavingsPoint[] {
  const sums = monthlyTotals(movements)
  if (!sums.size) return []
  const firstKey = [...sums.keys()].sort()[0]
  const [firstYear, firstMonth] = firstKey.split('-').map(Number)
  const span = (now.getFullYear() - firstYear) * 12 + (now.getMonth() + 1 - firstMonth) + 1
  const length = months === 'all' ? span : Math.min(months, span)
  const start = new Date(now.getFullYear(), now.getMonth() - (length - 1), 1)
  const startKey = monthKey(start)

  let cumIncome = 0
  let cumSavings = 0
  sums.forEach((entry, key) => {
    if (key < startKey) {
      cumIncome += entry.income
      cumSavings += entry.income - entry.expense
    }
  })

  return Array.from({ length }, (_, index) => {
    const date = new Date(start.getFullYear(), start.getMonth() + index, 1)
    const key = monthKey(date)
    const entry = sums.get(key) ?? { income: 0, expense: 0 }
    cumIncome += entry.income
    cumSavings += entry.income - entry.expense
    return {
      key,
      label: monthShort(key),
      title: monthTitle(key),
      income: entry.income,
      expense: entry.expense,
      cumIncome,
      cumSavings,
    }
  })
}

/** Vista diaria: del día 1 del mes en curso hasta hoy, acumulando dentro del mes. */
export function buildDailySeries(movements: Movement[], now: Date): SavingsPoint[] {
  const flows = flowsOf(movements)
  const key = monthKey(now)
  const perDay = new Map<string, { income: number; expense: number }>()
  flows.forEach((movement) => {
    if (!movement.date.startsWith(key)) return
    const entry = perDay.get(movement.date) ?? { income: 0, expense: 0 }
    if (movement.direction === 'income') entry.income += movement.amount
    else entry.expense += movement.amount
    perDay.set(movement.date, entry)
  })

  let cumIncome = 0
  let cumSavings = 0
  return Array.from({ length: now.getDate() }, (_, index) => {
    const date = new Date(now.getFullYear(), now.getMonth(), index + 1)
    const dayNumber = index + 1
    const key = dayKey(date)
    const entry = perDay.get(key) ?? { income: 0, expense: 0 }
    cumIncome += entry.income
    cumSavings += entry.income - entry.expense
    return {
      key,
      label: String(dayNumber),
      title: date.toLocaleDateString('es-CO', { day: 'numeric', month: 'long', year: 'numeric' }),
      income: entry.income,
      expense: entry.expense,
      cumIncome,
      cumSavings,
    }
  })
}

/** Totales y tasa de ahorro del periodo mostrado. */
export function savingsWindowStats(points: SavingsPoint[]): { income: number; savings: number; rate: number } {
  const income = points.reduce((sum, point) => sum + point.income, 0)
  const savings = points.reduce((sum, point) => sum + (point.income - point.expense), 0)
  return { income, savings, rate: income > 0 ? (savings / income) * 100 : 0 }
}

export function seriesFor(movements: Movement[], now: Date, horizon: SavingsHorizon): SavingsPoint[] {
  if (horizon === '1') return buildDailySeries(movements, now)
  return buildMonthlySeries(movements, now, horizon === 'all' ? 'all' : Number(horizon))
}
