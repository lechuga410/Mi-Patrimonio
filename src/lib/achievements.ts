// Logros: hitos del rendimiento, hitos del patrimonio y los récords de mes y año.
//
// Regla de la app: un logro NUNCA se inventa. Todos salen de datos reales:
//  · el rendimiento acumulado de las cuentas (motor investmentPerformance),
//  · el libro diario de intereses que la app ya guarda,
//  · los cortes confirmados del usuario.
// Todo se calcula sobre el PORTAFOLIO (la suma de tus cuentas), no sobre una cuenta suelta.
// Si un hito todavía no se alcanzó, se proyecta con la tasa de hoy y se marca como proyección.

import type { Investment, Movement } from '../types'
import { calculateInvestmentPerformance } from './investmentPerformance'
import { growBalance } from './yieldRates'

const DAY_MS = 24 * 60 * 60 * 1000
/** Horizonte máximo de una proyección (años). */
const HORIZONTE_ANIOS = 80

export interface Milestone {
  amount: number
  reached: boolean
  /** Día real en que se alcanzó (cuando el libro diario lo permite saber). */
  reachedOn?: number
  /** Proyección con la tasa de hoy (cuando todavía no se alcanza). */
  projectedOn?: number
}

/** Hitos de rendimiento acumulado: lo que ha ganado el dinero por sí solo. */
export const RENDIMIENTO_HITOS = [10_000, 25_000, 50_000, 100_000, 250_000, 500_000, 1_000_000, 2_500_000, 5_000_000, 10_000_000]

/** Hitos de patrimonio total (todas las cuentas juntas). */
export const PATRIMONIO_HITOS = [1_000_000, 2_000_000, 3_000_000, 5_000_000, 10_000_000, 20_000_000, 50_000_000, 100_000_000]

export interface RegistroDiario {
  date: string
  interest: number
}

export interface AnioContable {
  year: number
  /** Rendimiento generado dentro de ese año. */
  earned: number
  /** Fracción del año transcurrida (1 = año completo). */
  progress: number
}

export interface RecordPeriodo {
  amount: number
  label: string
  /** true si el récord lo tiene un período todavía en curso. */
  enCurso: boolean
}

function earnedAt(investment: Investment, movements: Movement[], timestamp: number): number {
  return calculateInvestmentPerformance(investment, movements, new Date(timestamp)).earned
}

function valueAt(investment: Investment, movements: Movement[], timestamp: number): number {
  return calculateInvestmentPerformance(investment, movements, new Date(timestamp)).currentValue
}

function suma(investments: Investment[], pick: (investment: Investment) => number): number {
  return investments.reduce((total, investment) => total + pick(investment), 0)
}

function timestampOfDay(key: string): number {
  const [year, month, day] = key.split('-').map(Number)
  return new Date(year, month - 1, day, 23, 59, 59).getTime()
}

/**
 * Hitos de rendimiento acumulado del portafolio.
 * Los alcanzados toman su fecha real del libro diario (libro + rendimiento de los cortes);
 * los pendientes se proyectan día a día con la tasa vigente.
 */
export function rendimientoHitos(
  investments: Investment[],
  movements: Movement[],
  now: Date,
  ledger: RegistroDiario[] = [],
): { hitos: Milestone[]; earnedNow: number } {
  const timestamp = now.getTime()
  const earnedNow = suma(investments, (investment) => earnedAt(investment, movements, timestamp))
  const hitos: Milestone[] = RENDIMIENTO_HITOS.map((amount) => ({ amount, reached: earnedNow >= amount }))

  // Base de los cortes: el rendimiento declarado en cada "saldo confirmado".
  const cutEarned = suma(investments, (investment) =>
    investment.verifiedAt && investment.verifiedPrincipal !== undefined && investment.verifiedBalance !== undefined
      ? Math.max(investment.verifiedBalance - investment.verifiedPrincipal, 0)
      : 0,
  )
  const primerCorte = investments
    .map((investment) => (investment.verifiedAt ? new Date(investment.verifiedAt).getTime() : Number.POSITIVE_INFINITY))
    .reduce((min, value) => Math.min(min, value), Number.POSITIVE_INFINITY)

  // Fechas reales: se suma lo devengado día a día desde la base de los cortes.
  const rows = [...ledger].filter((row) => Number.isFinite(row.interest)).sort((a, b) => a.date.localeCompare(b.date))
  let acumulado = cutEarned
  for (const row of rows) {
    acumulado += row.interest
    const when = timestampOfDay(row.date)
    if (Number.isFinite(primerCorte) && when < primerCorte) continue
    for (const hito of hitos) {
      if (hito.reachedOn !== undefined) continue
      // El libro diario manda: si el acumulado lo cruzó, el hito está alcanzado aunque el
      // rendimiento de hoy sea menor (puede haber retirado intereses después).
      if (acumulado >= hito.amount) {
        hito.reached = true
        hito.reachedOn = when
      }
    }
  }

  // Proyección de los pendientes: una sola simulación diaria con la tasa de hoy.
  const pendientes = hitos.filter((hito) => !hito.reached)
  if (pendientes.length && investments.length) {
    let values = investments.map((investment) => valueAt(investment, movements, timestamp))
    let earned = earnedNow
    let desde = timestamp
    for (let day = 1; day <= 365 * HORIZONTE_ANIOS && pendientes.some((hito) => hito.projectedOn === undefined); day++) {
      const hasta = timestamp + day * DAY_MS
      const next = values.map((value, index) => growBalance(value, investments[index], desde, hasta))
      earned += next.reduce((sum, value) => sum + value, 0) - values.reduce((sum, value) => sum + value, 0)
      values = next
      desde = hasta
      for (const hito of pendientes) {
        if (hito.projectedOn === undefined && earned >= hito.amount) hito.projectedOn = hasta
      }
    }
  }

  return { hitos, earnedNow }
}

/**
 * Hitos del patrimonio total: alcanzados sin fecha (no hay historia del total) y proyectados.
 * El total se recibe ya calculado por la app (el motor solo valora las cuentas que rinden;
 * el efectivo vale su saldo guardado) para que el logro coincida con el dashboard.
 */
export function patrimonioHitos(
  investments: Investment[],
  movements: Movement[],
  now: Date,
  totalNow: number,
): { hitos: Milestone[]; totalNow: number } {
  const timestamp = now.getTime()
  const hitos: Milestone[] = PATRIMONIO_HITOS.map((amount) => ({ amount, reached: totalNow >= amount }))

  const pendientes = hitos.filter((hito) => !hito.reached)
  if (pendientes.length && investments.length) {
    let values = investments.map((investment) => valueAt(investment, movements, timestamp))
    let total = totalNow
    let desde = timestamp
    for (let day = 1; day <= 365 * HORIZONTE_ANIOS && pendientes.some((hito) => hito.projectedOn === undefined); day++) {
      const hasta = timestamp + day * DAY_MS
      const next = values.map((value, index) => growBalance(value, investments[index], desde, hasta))
      total += next.reduce((sum, value) => sum + value, 0) - values.reduce((sum, value) => sum + value, 0)
      values = next
      desde = hasta
      for (const hito of pendientes) {
        if (hito.projectedOn === undefined && total >= hito.amount) hito.projectedOn = hasta
      }
    }
  }

  return { hitos, totalNow }
}

/** Anillos del árbol: lo ganado dentro de cada año, desde la apertura hasta hoy. */
export function anillosAnuales(investments: Investment[], movements: Movement[], now: Date): AnioContable[] {
  const timestamp = now.getTime()
  const aperturas = investments
    .map((investment) => new Date(investment.date).getTime())
    .filter((value) => Number.isFinite(value))
  const primerAnio = aperturas.length ? new Date(Math.min(...aperturas)).getFullYear() : now.getFullYear()
  const anios: AnioContable[] = []

  for (let year = primerAnio; year <= now.getFullYear(); year++) {
    const start = new Date(year, 0, 1, 0, 0, 0).getTime()
    const end = new Date(year, 11, 31, 23, 59, 59).getTime()
    const hasta = Math.min(end, timestamp)
    const earned = Math.max(
      suma(investments, (investment) => earnedAt(investment, movements, hasta) - earnedAt(investment, movements, start)),
      0,
    )
    const progress = year < now.getFullYear() ? 1 : Math.min(Math.max((timestamp - start) / (end - start), 0), 1)
    anios.push({ year, earned, progress })
  }

  return anios
}

/** Lo ganado en un tramo de tiempo, sumando todas las cuentas. */
function earnedBetween(investments: Investment[], movements: Movement[], start: number, end: number): number {
  return Math.max(
    suma(investments, (investment) => earnedAt(investment, movements, end) - earnedAt(investment, movements, start)),
    0,
  )
}

/** Récord de rendimiento en un mes calendario. */
export function recordMensual(investments: Investment[], movements: Movement[], now: Date): RecordPeriodo | undefined {
  const timestamp = now.getTime()
  const aperturas = investments
    .map((investment) => new Date(investment.date).getTime())
    .filter((value) => Number.isFinite(value))
  const desde = new Date(aperturas.length ? Math.min(...aperturas) : new Date(now.getFullYear(), 0, 1).getTime())
  let mejor: RecordPeriodo | undefined

  const cursor = new Date(desde.getFullYear(), desde.getMonth(), 1)
  while (cursor.getTime() <= timestamp) {
    const start = new Date(cursor.getFullYear(), cursor.getMonth(), 1, 0, 0, 0).getTime()
    const end = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 0, 23, 59, 59).getTime()
    const earned = earnedBetween(investments, movements, start, Math.min(end, timestamp))
    const label = cursor.toLocaleDateString('es-CO', { month: 'long', year: 'numeric' })
    if (!mejor || earned > mejor.amount) {
      mejor = { amount: earned, label, enCurso: cursor.getFullYear() === now.getFullYear() && cursor.getMonth() === now.getMonth() }
    }
    cursor.setMonth(cursor.getMonth() + 1)
  }

  return mejor
}

/** Récord de rendimiento en un año calendario. */
export function recordAnual(investments: Investment[], movements: Movement[], now: Date): RecordPeriodo | undefined {
  const anios = anillosAnuales(investments, movements, now)
  if (!anios.length) return undefined
  let mejor: AnioContable | undefined
  for (const anio of anios) if (!mejor || anio.earned > mejor.earned) mejor = anio
  if (!mejor) return undefined
  return { amount: mejor.earned, label: String(mejor.year), enCurso: mejor.year === now.getFullYear() }
}

export function formatHito(amount: number): string {
  if (amount >= 1_000_000) return `$${(amount / 1_000_000).toLocaleString('es-CO', { maximumFractionDigits: 1 })} M`
  if (amount >= 1_000) return `$${(amount / 1_000).toLocaleString('es-CO', { maximumFractionDigits: 0 })} k`
  return `$${amount.toLocaleString('es-CO')}`
}
