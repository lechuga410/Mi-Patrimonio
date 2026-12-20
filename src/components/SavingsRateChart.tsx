import { useEffect, useMemo, useState } from 'react'
import { useChartTooltip } from './ChartTooltip'
import type { TooltipContent } from './ChartTooltip'
import type { Movement } from '../types'
import { SAVINGS_HORIZONS, buildMonthlySeries, savingsWindowStats, seriesFor } from '../lib/savingsSeries'
import type { SavingsHorizon, SavingsPoint } from '../lib/savingsSeries'

interface SavingsRateChartProps {
  movements: Movement[]
  now: Date
  onRegister: () => void
}

// El SVG se dibuja en PÍXELES del panel (escala 1:1): así el texto y las líneas
// mantienen su tamaño real a cualquier ancho y el gráfico llena el panel completo.
const DEFAULT_PLOT = { width: 760, height: 250 }
const PAD = { top: 30, right: 28, bottom: 30, left: 66 }
const SAVED = '#7c5cf0'
const GOLD = '#d9a441'
const SLATE = '#7d8fa6'

const currency = (amount: number) =>
  new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 }).format(amount)

const compact = (amount: number) =>
  new Intl.NumberFormat('es-CO', { notation: 'compact', maximumFractionDigits: 1 }).format(amount)

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max)

export function SavingsRateChart({ movements, now, onRegister }: SavingsRateChartProps) {
  const { containerRef, show, hide, tooltip } = useChartTooltip<HTMLDivElement>()
  const [horizon, setHorizon] = useState<SavingsHorizon>('1')
  const [plot, setPlot] = useState(DEFAULT_PLOT)

  // Serie histórica completa: sirve para el pico histórico y para saber si hay datos.
  const history = useMemo(() => buildMonthlySeries(movements, now, 'all'), [movements, now])
  const series = useMemo(() => seriesFor(movements, now, horizon), [movements, now, horizon])

  useEffect(() => {
    const node = containerRef.current
    if (!node) return undefined
    const update = () => {
      const width = Math.max(Math.round(node.clientWidth), 320)
      setPlot({ width, height: Math.round(clamp(width / 6.2, 240, 420)) })
    }
    update()
    if (typeof ResizeObserver === 'undefined') return undefined
    const observer = new ResizeObserver(update)
    observer.observe(node)
    return () => observer.disconnect()
  }, [containerRef])

  if (!history.length) {
    return (
      <div className="empty-chart">
        <span className="empty-chart-icon">↗</span>
        <strong>Aún no hay ingresos ni gastos</strong>
        <p>Registra movimientos para medir qué porcentaje de lo que ganas logras retener.</p>
        <button className="inline-link" type="button" onClick={onRegister}>Registrar un movimiento <span>→</span></button>
      </div>
    )
  }

  const W = plot.width
  const H = plot.height
  const stats = savingsWindowStats(series)
  const last = series[series.length - 1] ?? history[history.length - 1]
  const historical = history[history.length - 1]
  const peak = history.reduce((best, point) => (point.cumSavings > best.cumSavings ? point : best), history[0])
  const atPeak = peak.cumSavings <= historical.cumSavings

  const periodLabel = horizon === '1'
    ? now.toLocaleDateString('es-CO', { month: 'long', year: 'numeric' })
    : horizon === 'all'
      ? 'todo el historial'
      : `últimos ${horizon} meses`
  const accumulatedHint = horizon === '1' ? 'del mes en curso' : horizon === 'all' ? 'acumulado hasta hoy' : `acumulado en ${periodLabel}`

  const maxY = Math.max(...series.flatMap((point) => [point.cumIncome, point.cumSavings]), 1)
  const minY = Math.min(0, ...series.map((point) => point.cumSavings))
  const range = maxY - minY || 1
  const x = (index: number) => PAD.left + (index / Math.max(series.length - 1, 1)) * (W - PAD.left - PAD.right)
  const y = (value: number) => PAD.top + (1 - (value - minY) / range) * (H - PAD.top - PAD.bottom)
  // Curva suave (Catmull-Rom → bézier): los MISMOS datos, trazo orgánico.
  const smooth = (pick: (point: SavingsPoint) => number) => {
    const points = series.map((point, index) => ({ x: x(index), y: y(pick(point)) }))
    if (!points.length) return ''
    if (points.length === 1) return `M${points[0].x.toFixed(1)},${points[0].y.toFixed(1)}`
    let path = `M${points[0].x.toFixed(1)},${points[0].y.toFixed(1)}`
    for (let index = 0; index < points.length - 1; index += 1) {
      const previous = points[index - 1] ?? points[index]
      const current = points[index]
      const next = points[index + 1]
      const after = points[index + 2] ?? next
      const c1x = current.x + (next.x - previous.x) / 6
      const c1y = current.y + (next.y - previous.y) / 6
      const c2x = next.x - (after.x - current.x) / 6
      const c2y = next.y - (after.y - current.y) / 6
      path += ` C${c1x.toFixed(1)},${c1y.toFixed(1)} ${c2x.toFixed(1)},${c2y.toFixed(1)} ${next.x.toFixed(1)},${next.y.toFixed(1)}`
    }
    return path
  }
  const baseline = H - PAD.bottom
  const savingsLine = smooth((point) => point.cumSavings)
  const incomeLine = smooth((point) => point.cumIncome)
  const savingsArea = `${savingsLine} L${x(series.length - 1).toFixed(1)},${baseline.toFixed(1)} L${x(0).toFixed(1)},${baseline.toFixed(1)} Z`
  const tickValues = Array.from({ length: 5 }, (_, index) => minY + (range * index) / 4)

  const contentFor = (point: SavingsPoint): TooltipContent => {
    const periodRate = point.income > 0 ? ((point.income - point.expense) / point.income) * 100 : undefined
    const accRate = point.cumIncome > 0 ? (point.cumSavings / point.cumIncome) * 100 : 0
    return {
      title: point.title,
      subtitle: horizon === '1' ? 'Día del mes en curso' : 'Acumulado hasta este mes',
      valueLabel: 'Tasa de ahorro acumulada',
      value: `${accRate.toFixed(0)}%`,
      rows: [
        { label: 'Ingresos acumulados', value: currency(point.cumIncome), color: SLATE },
        { label: 'Ahorro acumulado', value: currency(point.cumSavings), color: SAVED },
        { label: 'Ingresos del día', value: currency(point.income), color: SLATE },
        { label: 'Gastos del día', value: currency(point.expense), color: '#d4674f' },
        ...(periodRate !== undefined ? [{ label: 'Ahorro del día', value: `${periodRate.toFixed(0)}%`, color: SAVED }] : []),
      ],
      badges: point.key === peak.key ? ['Pico histórico'] : horizon === '1' && point.key === last.key ? ['Hoy'] : [],
    }
  }

  const monthTooltip = (point: SavingsPoint): TooltipContent => {
    const periodRate = point.income > 0 ? ((point.income - point.expense) / point.income) * 100 : undefined
    const accRate = point.cumIncome > 0 ? (point.cumSavings / point.cumIncome) * 100 : 0
    return {
      title: point.title,
      subtitle: 'Acumulado hasta este mes',
      valueLabel: 'Tasa de ahorro acumulada',
      value: `${accRate.toFixed(0)}%`,
      rows: [
        { label: 'Ingresos acumulados', value: currency(point.cumIncome), color: SLATE },
        { label: 'Ahorro acumulado', value: currency(point.cumSavings), color: SAVED },
        { label: 'Ingresos del mes', value: currency(point.income), color: SLATE },
        { label: 'Gastos del mes', value: currency(point.expense), color: '#d4674f' },
        ...(periodRate !== undefined ? [{ label: 'Ahorro del mes', value: `${periodRate.toFixed(0)}%`, color: SAVED }] : []),
      ],
      badges: point.key === peak.key ? ['Pico histórico'] : [],
    }
  }

  const step = (W - PAD.left - PAD.right) / Math.max(series.length - 1, 1)
  const labelEvery = Math.max(1, Math.ceil(series.length / 8))
  const maxInSeries = series.reduce((best, point) => (point.cumSavings > best.cumSavings ? point : best), series[0])
  const maxIndex = series.indexOf(maxInSeries)
  const maxX = x(maxIndex)
  const labelAnchor = maxX > W - 130 ? 'end' : maxX < 130 ? 'start' : 'middle'
  const nowX = x(series.length - 1)

  return (
    <div className="savings-chart">
      <div className="savings-horizon">
        <span className="savings-horizon-label">Temporalidad</span>
        <div className="chart-horizon-options" role="group" aria-label="Temporalidad del panel de tasa de ahorro">
          {SAVINGS_HORIZONS.map(([value, label]) => (
            <button
              key={value}
              type="button"
              className={horizon === value ? 'chart-horizon-option selected' : 'chart-horizon-option'}
              aria-pressed={horizon === value}
              onClick={() => setHorizon(value)}
            >
              {label}
            </button>
          ))}
        </div>
        <span className="savings-horizon-period">{periodLabel}</span>
      </div>

      <div className="savings-stats">
        <div className="savings-rate">
          <span>RETIENES</span>
          <strong>{stats.rate.toFixed(0)}<em>%</em></strong>
          <small>de lo que ganas</small>
          <div className="savings-rate-bar" role="img" aria-label={`Retienes ${stats.rate.toFixed(0)} por ciento de lo que ganas`}>
            <span style={{ width: `${clamp(stats.rate, 0, 100)}%` }} />
          </div>
        </div>
        <div className="savings-stat" data-accent="blue">
          <span>Ganado</span>
          <strong>{currency(stats.income)}</strong>
          <small>{accumulatedHint}</small>
        </div>
        <div className="savings-stat" data-accent="violet">
          <span>Ahorrado</span>
          <strong className={stats.savings < 0 ? 'negative' : ''}>{currency(stats.savings)}</strong>
          <small>{stats.income > 0 ? `${stats.rate.toFixed(0)}% de lo que ganas` : 'sin ingresos registrados'}</small>
        </div>
        <div className="savings-stat peak" data-accent="gold">
          <span>Pico histórico</span>
          <strong>{currency(peak.cumSavings)}</strong>
          <small>{atPeak ? 'Estás en tu máximo' : `en ${peak.label} · ${(((peak.cumSavings - historical.cumSavings) / Math.max(Math.abs(peak.cumSavings), 1)) * 100).toFixed(0)}% por encima de hoy`}</small>
        </div>
      </div>

      <div className="savings-plot" ref={containerRef}>
        <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Ingresos acumulados frente a ahorro acumulado" preserveAspectRatio="none">
          <defs>
            <linearGradient id="savings-fill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={SAVED} stopOpacity="0.34" />
              <stop offset="62%" stopColor={SAVED} stopOpacity="0.1" />
              <stop offset="100%" stopColor={SAVED} stopOpacity="0" />
            </linearGradient>
            <linearGradient id="savings-stroke" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#5b5bd6" />
              <stop offset="100%" stopColor="#9b8cf5" />
            </linearGradient>
            <linearGradient id="income-stroke" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#9aaec6" />
              <stop offset="100%" stopColor="#5f83b0" />
            </linearGradient>
          </defs>
          {tickValues.map((value) => (
            <g key={`tick-${value.toFixed(2)}`}>
              <line className="savings-grid" x1={PAD.left} x2={W - PAD.right} y1={y(value)} y2={y(value)} />
              <text className="savings-y" x={PAD.left - 12} y={y(value) + 3.5} textAnchor="end">${compact(value)}</text>
            </g>
          ))}
          {minY < 0 && <line className="savings-zero" x1={PAD.left} x2={W - PAD.right} y1={y(0)} y2={y(0)} />}
          <path d={savingsArea} fill="url(#savings-fill)" />
          <path d={incomeLine} className="savings-line income" stroke="url(#income-stroke)" />
          <path d={savingsLine} className="savings-line saved-glow" stroke="url(#savings-stroke)" />
          <path d={savingsLine} className="savings-line saved" stroke="url(#savings-stroke)" />

          {series.map((point, index) => (
            <g key={`dot-${point.key}`}>
              <circle className="savings-dot income" cx={x(index)} cy={y(point.cumIncome)} r="3" />
              <circle className="savings-dot saved" cx={x(index)} cy={y(point.cumSavings)} r="3.6" />
            </g>
          ))}

          <line className="peak-guide" x1={maxX} x2={maxX} y1={y(maxInSeries.cumSavings)} y2={baseline} stroke={GOLD} />
          <circle className="peak-pulse" cx={maxX} cy={y(maxInSeries.cumSavings)} r="10" fill={GOLD} />
          <circle cx={maxX} cy={y(maxInSeries.cumSavings)} r="5.5" fill="#fff" stroke={GOLD} strokeWidth="2.5" />
          <g transform={`translate(${maxX}, ${Math.max(y(maxInSeries.cumSavings) - 16, 16)})`}>
            <text className="peak-label" textAnchor={labelAnchor}>▲ MÁXIMO · ${compact(maxInSeries.cumSavings)}</text>
          </g>

          <line className="now-guide" x1={nowX} x2={nowX} y1={PAD.top} y2={baseline} />
          <text className="now-label" x={nowX} y={PAD.top - 10} textAnchor="middle">HOY</text>
          <circle className="now-halo" cx={nowX} cy={y(last.cumSavings)} r="7.5" />

          {series.map((point, index) => (
            (index % labelEvery === 0 || index === series.length - 1) && (
              <text key={point.key} className="savings-axis" x={x(index)} y={H - 8} textAnchor="middle">
                {point.label}{point.key.length === 7 && point.key.endsWith('-01') ? ` ’${point.key.slice(2, 4)}` : ''}
              </text>
            )
          ))}
          {series.map((point, index) => {
            const content = horizon === '1' ? contentFor(point) : monthTooltip(point)
            return (
              <rect
                key={`hit-${point.key}`}
                className="savings-hit"
                x={x(index) - step / 2}
                y={0}
                width={Math.max(step, 8)}
                height={H}
                tabIndex={0}
                aria-label={`${content.title}: ahorro acumulado ${currency(point.cumSavings)}`}
                onMouseEnter={show(content)}
                onMouseMove={show(content)}
                onMouseLeave={hide}
                onFocus={show(content)}
                onBlur={hide}
              />
            )
          })}
        </svg>
        {tooltip}
      </div>

      <div className="chart-legend savings-legend">
        <span><i style={{ background: 'linear-gradient(90deg, #9aaec6, #5f83b0)' }} /> Lo que ganas (acumulado)</span>
        <span><i style={{ background: 'linear-gradient(90deg, #5b5bd6, #9b8cf5)' }} /> Lo que ahorras (acumulado)</span>
        <span><i className="legend-dot" style={{ background: GOLD }} /> Pico del periodo</span>
      </div>
    </div>
  )
}
