import type { Investment, YieldChange } from '../types'

const YEAR_MS = 365 * 24 * 60 * 60 * 1000

type YieldSchedule = Pick<Investment, 'annualYield' | 'yieldHistory'>

function sortedHistory(schedule: YieldSchedule): YieldChange[] {
  return [...(schedule.yieldHistory ?? [])].sort((left, right) => left.from - right.from)
}

export function rateAt(schedule: YieldSchedule, timestamp: number): number {
  const history = sortedHistory(schedule)
  if (!history.length) return schedule.annualYield
  let rate = history[0].rate
  for (const change of history) {
    if (change.from <= timestamp) rate = change.rate
  }
  return rate
}

export function hasAnyYield(schedule: YieldSchedule): boolean {
  return schedule.annualYield > 0 || (schedule.yieldHistory ?? []).some((change) => change.rate > 0)
}

// Cada tasa solo aplica al tramo de tiempo en que estuvo vigente.
export function growBalance(amount: number, schedule: YieldSchedule, start: number, end: number): number {
  if (amount <= 0 || end <= start) return amount
  const breakpoints = sortedHistory(schedule).map((change) => change.from).filter((from) => from > start && from < end)
  let value = amount
  let cursor = start
  for (const point of [...breakpoints, end]) {
    const rate = rateAt(schedule, cursor)
    if (rate > 0) value *= Math.pow(1 + rate / 100, (point - cursor) / YEAR_MS)
    cursor = point
  }
  return Number.isFinite(value) ? value : amount
}

export function withYieldChange(investment: Investment, rate: number, changedAt: number): Investment {
  if (rate === investment.annualYield) return investment
  const history = investment.yieldHistory?.length
    ? investment.yieldHistory.filter((change) => change.from < changedAt)
    : [{ from: 0, rate: investment.annualYield }]
  return { ...investment, annualYield: rate, yieldHistory: [...history, { from: changedAt, rate }] }
}

/** Tope de la tasa que se puede escribir (EA). */
export const RATE_MAX = 100
/** Máximo de dígitos del campo de centavos: "10000" = 100.00. */
export const RATE_MAX_DIGITS = String(RATE_MAX * 100).length

/**
 * Tasa a partir de los dígitos del campo de centavos: el punto va antes de los dos últimos.
 * "940" → 9.4 · "1300" → 13 · "10000" → 100 · por encima del tope o sin dígitos → undefined.
 */
export function rateFromDigits(digits: string): number | undefined {
  if (!/^\d+$/.test(digits)) return undefined
  const value = Number(digits) / 100
  return value > RATE_MAX ? undefined : value
}

/** "940" → "9.40" (lo que ve el usuario mientras escribe). */
export function formatRateDigits(digits: string): string {
  if (!digits) return ''
  const padded = digits.padStart(3, '0')
  return `${Number(padded.slice(0, -2))}.${padded.slice(-2)}`
}

/** 9.4 → "940" (los dígitos que alimentan el campo). */
export function rateToDigits(value: number): string {
  return String(Math.round(value * 100))
}

/** 9.4 → "9.40" (para mostrar la tasa guardada, sin perder el cero final). */
export function formatRate(value: number): string {
  return value.toFixed(2)
}