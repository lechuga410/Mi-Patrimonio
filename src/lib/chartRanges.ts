// Horizontes y rangos de los gráficos (extraído de src/App.tsx sin cambios de comportamiento).
import { dateBeforeMonths } from './format'

export type ChartHorizon = '7d' | '1' | '3' | '6' | '12' | 'all' | 'custom'
export const HORIZON_OPTIONS = [['7d', '7 días'], ['1', '1 mes'], ['3', '3 meses'], ['6', '6 meses'], ['12', '12 meses'], ['all', 'Desde apertura'], ['custom', 'Personalizado']] as const
export const MIN_CHART_SPAN_MS = 60 * 60 * 1000
export type DailyInterestHorizon = 'daily' | '7' | '30' | '90' | '180' | '365' | 'custom'

export const horizonStart = (horizon: ChartHorizon, now: Date): number =>
  horizon === '7d' ? now.getTime() - 7 * 24 * 60 * 60 * 1000 : horizon === 'all' ? 0 : dateBeforeMonths(now, Number(horizon)).getTime()
