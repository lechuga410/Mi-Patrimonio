import { useEffect, useMemo, useRef, useState } from 'react'
import { useChartTooltip } from './ChartTooltip'
import type { TooltipContent } from './ChartTooltip'
import type { Movement } from '../types'
import { savingsMaxStart } from '../lib/chartRanges'

interface SavingsRateChartProps {
  movements: Movement[]
  now: Date
  onRegister: () => void
}

interface MonthPoint {
  key: string
  label: string
  income: number
  expense: number
  cumIncome: number
  cumSavings: number
}

const WINDOW = 12
const PAD_MONTHS = 12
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

const monthKey = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`

function buildSeries(movements: Movement[], now: Date): { points: MonthPoint[]; nowIndex: number } {
  const flows = movements.filter((movement) => movement.direction === 'income' || movement.direction === 'expense')
  if (!flows.length) return { points: [], nowIndex: 0 }
  const firstKey = flows.reduce((min, movement) => (movement.date.slice(0, 7) < min ? movement.date.slice(0, 7) : min), monthKey(now))
  const [fy, fm] = firstKey.split('-').map(Number)
  const span = (now.getFullYear() - fy) * 12 + (now.getMonth() + 1 - fm) + 1
  const monthsBack = Math.max(span, WINDOW) - 1 + PAD_MONTHS
  const total = monthsBack + 1 + PAD_MONTHS

  const sums = new Map<string, { income: number; expense: number }>()
  flows.forEach((movement) => {
    const key = movement.date.slice(0, 7)
    const entry = sums.get(key) ?? { income: 0, expense: 0 }
    if (movement.direction === 'income') entry.income += movement.amount
    else entry.expense += movement.amount
    sums.set(key, entry)
  })

  const windowStart = new Date(now.getFullYear(), now.getMonth() - monthsBack, 1)
  const startKey = monthKey(windowStart)
  let cumIncome = 0
  let cumSavings = 0
  sums.forEach((entry, key) => {
    if (key < startKey) {
      cumIncome += entry.income
      cumSavings += entry.income - entry.expense
    }
  })

  const points = Array.from({ length: total }, (_, index) => {
    const date = new Date(windowStart.getFullYear(), windowStart.getMonth() + index, 1)
    const key = monthKey(date)
    const entry = sums.get(key) ?? { income: 0, expense: 0 }
    cumIncome += entry.income
    cumSavings += entry.income - entry.expense
    return {
      key,
      label: date.toLocaleDateString('es-CO', { month: 'short' }).replace('.', ''),
      income: entry.income,
      expense: entry.expense,
      cumIncome,
      cumSavings,
    }
  })
  return { points, nowIndex: monthsBack }
}

export function SavingsRateChart({ movements, now, onRegister }: SavingsRateChartProps) {
  const { containerRef, show, hide, tooltip } = useChartTooltip<HTMLDivElement>()
  const { points: all, nowIndex } = useMemo(() => buildSeries(movements, now), [movements, now])
  const [plot, setPlot] = useState(DEFAULT_PLOT)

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

  // Geometría en las dimensiones reales medidas (el resto del cálculo no cambia).
  const W = plot.width
  const H = plot.height
  const maxStart = savingsMaxStart(all.length, WINDOW, nowIndex)
  const [viewStart, setViewStart] = useState<number | undefined>()
  const startRef = useRef(0)
  const wheelRef = useRef<HTMLDivElement>(null)
  const start = clamp(viewStart ?? nowIndex - WINDOW + 1, 0, maxStart)

  useEffect(() => {
    startRef.current = start
    const node = wheelRef.current
    if (!node) return undefined
    let carry = 0
    const onWheel = (event: WheelEvent) => {
      const delta = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY
      carry += delta
      const steps = Math.trunc(carry / 60)
      const target = clamp(startRef.current + steps, 0, maxStart)
      if (steps !== 0) carry -= steps * 60
      if (target === startRef.current && (delta < 0 ? startRef.current === 0 : startRef.current === maxStart)) return
      event.preventDefault()
      if (target !== startRef.current) setViewStart(target)
    }
    node.addEventListener('wheel', onWheel, { passive: false })
    return () => node.removeEventListener('wheel', onWheel)
  })

  const series = all.slice(start, start + WINDOW)

  if (!all.length) {
    return (
      <div className="empty-chart">
        <span className="empty-chart-icon">↗</span>
        <strong>Aún no hay ingresos ni gastos</strong>
        <p>Registra movimientos para medir qué porcentaje de lo que ganas logras retener.</p>
        <button className="inline-link" type="button" onClick={onRegister}>Registrar un movimiento <span>→</span></button>
      </div>
    )
  }

  const last = all[nowIndex]
  const rate = last.cumIncome > 0 ? (last.cumSavings / last.cumIncome) * 100 : 0
  const globalPeakIndex = all.slice(0, nowIndex + 1).reduce((best, point, index, list) => (point.cumSavings > list[best].cumSavings ? index : best), 0)
  const peak = all[globalPeakIndex]
  const atPeak = globalPeakIndex === nowIndex
  const peakIndex = globalPeakIndex - start
  const peakVisible = peakIndex >= 0 && peakIndex < series.length
  const nowVisible = nowIndex - start >= 0 && nowIndex - start < series.length
  const atNow = start === clamp(nowIndex - WINDOW + 1, 0, maxStart)
  const firstLabel = new Date(Number(series[0].key.slice(0, 4)), Number(series[0].key.slice(5, 7)) - 1, 1)
  const lastLabel = new Date(Number(series[series.length - 1].key.slice(0, 4)), Number(series[series.length - 1].key.slice(5, 7)) - 1, 1)
  const rangeLabel = `${firstLabel.toLocaleDateString('es-CO', { month: 'short', year: 'numeric' })} – ${lastLabel.toLocaleDateString('es-CO', { month: 'short', year: 'numeric' })}`

  const maxY = Math.max(...series.flatMap((point) => [point.cumIncome, point.cumSavings]), 1)
  const minY = Math.min(0, ...series.map((point) => point.cumSavings))
  const range = maxY - minY || 1
  const x = (index: number) => PAD.left + (index / Math.max(series.length - 1, 1)) * (W - PAD.left - PAD.right)
  const y = (value: number) => PAD.top + (1 - (value - minY) / range) * (H - PAD.top - PAD.bottom)
  // Curva suave (Catmull-Rom → bézier): los MISMOS datos, trazo orgánico.
  const smooth = (pick: (point: MonthPoint) => number) => {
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

  const contentFor = (point: MonthPoint): TooltipContent => {
    const monthRate = point.income > 0 ? ((point.income - point.expense) / point.income) * 100 : undefined
    const accRate = point.cumIncome > 0 ? (point.cumSavings / point.cumIncome) * 100 : 0
    return {
      title: new Date(Number(point.key.slice(0, 4)), Number(point.key.slice(5, 7)) - 1, 1).toLocaleDateString('es-CO', { month: 'long', year: 'numeric' }),
      subtitle: 'Acumulado hasta este mes',
      valueLabel: 'Tasa de ahorro acumulada',
      value: `${accRate.toFixed(0)}%`,
      rows: [
        { label: 'Ingresos acumulados', value: currency(point.cumIncome), color: SLATE },
        { label: 'Ahorro acumulado', value: currency(point.cumSavings), color: SAVED },
        { label: 'Ingresos del mes', value: currency(point.income), color: SLATE },
        { label: 'Gastos del mes', value: currency(point.expense), color: '#d4674f' },
        ...(monthRate !== undefined ? [{ label: 'Ahorro del mes', value: `${monthRate.toFixed(0)}%`, color: SAVED }] : []),
      ],
      badges: point.key === peak.key ? ['Pico histórico'] : [],
    }
  }

  const step = (W - PAD.left - PAD.right) / Math.max(series.length - 1, 1)
  const peakX = x(peakIndex)
  const labelAnchor = peakX > W - 120 ? 'end' : peakX < 120 ? 'start' : 'middle'

  return (
    <div className="savings-chart">
      <div className="savings-stats">
        <div className="savings-rate">
          <span>RETIENES</span>
          <strong>{rate.toFixed(0)}<em>%</em></strong>
          <small>de lo que ganas</small>
          <div className="savings-rate-bar" role="img" aria-label={`Retienes ${rate.toFixed(0)} por ciento de lo que ganas`}>
            <span style={{ width: `${clamp(rate, 0, 100)}%` }} />
          </div>
        </div>
        <div className="savings-stat" data-accent="blue">
          <span>Ganado</span>
          <strong>{currency(last.cumIncome)}</strong>
          <small>acumulado hasta hoy</small>
        </div>
        <div className="savings-stat" data-accent="violet">
          <span>Ahorrado</span>
          <strong className={last.cumSavings < 0 ? 'negative' : ''}>{currency(last.cumSavings)}</strong>
          <small>{last.cumIncome > 0 ? `${rate.toFixed(0)}% de lo que ganas` : 'sin ingresos registrados'}</small>
        </div>
        <div className="savings-stat peak" data-accent="gold">
          <span>Pico histórico</span>
          <strong>{currency(peak.cumSavings)}</strong>
          <small>{atPeak ? 'Estás en tu máximo' : `en ${peak.label} · ${(((peak.cumSavings - last.cumSavings) / Math.max(Math.abs(peak.cumSavings), 1)) * 100).toFixed(0)}% por encima de hoy`}</small>
        </div>
      </div>

      <div className="savings-wheel" ref={wheelRef}>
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

          {peakVisible && <>
            <line className="peak-guide" x1={peakX} x2={peakX} y1={y(peak.cumSavings)} y2={baseline} stroke={GOLD} />
            <circle className="peak-pulse" cx={peakX} cy={y(peak.cumSavings)} r="10" fill={GOLD} />
            <circle cx={peakX} cy={y(peak.cumSavings)} r="5.5" fill="#fff" stroke={GOLD} strokeWidth="2.5" />
            <g transform={`translate(${peakX}, ${Math.max(y(peak.cumSavings) - 16, 16)})`}>
              <text className="peak-label" textAnchor={labelAnchor}>▲ MÁXIMO · ${compact(peak.cumSavings)}</text>
            </g>
          </>}
          {nowVisible && <>
            <line className="now-guide" x1={x(nowIndex - start)} x2={x(nowIndex - start)} y1={PAD.top} y2={baseline} />
            <text className="now-label" x={x(nowIndex - start)} y={PAD.top - 10} textAnchor="middle">HOY</text>
            <circle className="now-halo" cx={x(nowIndex - start)} cy={y(last.cumSavings)} r="7.5" />
          </>}

          {series.map((point, index) => (
            (series.length <= 9 || index % 2 === (series.length - 1) % 2) && (
              <text key={point.key} className="savings-axis" x={x(index)} y={H - 8} textAnchor="middle">{point.label}{point.key.endsWith('-01') ? ` ’${point.key.slice(2, 4)}` : ''}</text>
            )
          ))}
          {series.map((point, index) => {
            const content = contentFor(point)
            return (
              <rect
                key={`hit-${point.key}`}
                className="savings-hit"
                x={x(index) - step / 2}
                y={0}
                width={step}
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
      </div>

      <div className="savings-nav">
        <span>{rangeLabel} · gira la rueda del mouse para viajar en el tiempo</span>
        {!atNow && <button type="button" className="inline-link" onClick={() => setViewStart(undefined)}>Volver a hoy</button>}
      </div>

      <div className="chart-legend savings-legend">
        <span><i style={{ background: 'linear-gradient(90deg, #9aaec6, #5f83b0)' }} /> Lo que ganas (acumulado)</span>
        <span><i style={{ background: 'linear-gradient(90deg, #5b5bd6, #9b8cf5)' }} /> Lo que ahorras (acumulado)</span>
        <span><i className="legend-dot" style={{ background: GOLD }} /> Pico histórico</span>
      </div>
    </div>
  )
}
