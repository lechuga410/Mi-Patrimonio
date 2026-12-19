// Horizontes y rangos de los gráficos (extraído de src/App.tsx sin cambios de comportamiento).
import { dateBeforeMonths } from './format'

export type ChartHorizon = '7d' | '1' | '3' | '6' | '12' | 'all' | 'custom'
export const HORIZON_OPTIONS = [['7d', '7 días'], ['1', '1 mes'], ['3', '3 meses'], ['6', '6 meses'], ['12', '12 meses'], ['all', 'Desde apertura'], ['custom', 'Personalizado']] as const
export const MIN_CHART_SPAN_MS = 60 * 60 * 1000
export type DailyInterestHorizon = 'daily' | '7' | '30' | '90' | '180' | '365' | 'custom'

export const horizonStart = (horizon: ChartHorizon, now: Date): number =>
  horizon === '7d' ? now.getTime() - 7 * 24 * 60 * 60 * 1000 : horizon === 'all' ? 0 : dateBeforeMonths(now, Number(horizon)).getTime()

// Evita que la ventana deslizante del gráfico de ahorro viaje más allá de HOY.
export const savingsMaxStart = (totalPoints: number, window: number, nowIndex: number) =>
  Math.max(Math.min(totalPoints - window, nowIndex), 0)

// Ventana del interés diario: 'daily' = últimos 30 días terminando hoy; horizontes N = últimos N días; custom validada.
export function dailyInterestRangeFor(
  horizon: DailyInterestHorizon,
  now: Date,
  customStart: string,
  customEnd: string,
): { startDate: string; endDate: string } | undefined {
  const day = (offset: number) => {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset)
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
  }
  if (horizon === 'daily') return { startDate: day(-30), endDate: day(0) }
  if (horizon !== 'custom') return { startDate: day(-(Number(horizon) - 1)), endDate: day(0) }
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(customStart)
    || !/^\d{4}-\d{2}-\d{2}$/.test(customEnd)
    || customStart > customEnd
    || customEnd > day(0)
  ) return undefined
  return { startDate: customStart, endDate: customEnd }
}
