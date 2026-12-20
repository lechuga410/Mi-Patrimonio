import { useEffect, useState } from 'react'
import { useChartTooltip } from './ChartTooltip'
import type { TooltipContent } from './ChartTooltip'
import type { DailyInterestSnapshot } from '../lib/dailyInterestHistory'

interface DailyInterestChartProps {
  snapshots: DailyInterestSnapshot[]
  startDate: string
  endDate: string
}

const formatCurrency = (amount: number) =>
  new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency: 'COP',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount)

// El SVG se dibuja en PÍXELES del panel (escala 1:1): así el texto y las barras
// conservan su tamaño real a cualquier ancho y el gráfico llena el panel completo.
const DEFAULT_PLOT = { width: 760, height: 240 }
const PAD = { top: 26, right: 24, bottom: 26, left: 54 }
const GRID_LEVELS = 4

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max)

export function DailyInterestChart({ snapshots, startDate, endDate }: DailyInterestChartProps) {
  const { containerRef, show, hide, tooltip } = useChartTooltip<HTMLDivElement>()
  const [plot, setPlot] = useState(DEFAULT_PLOT)

  // Mide el ancho real disponible (descontando el padding que reserva el eje en
  // HTML) y usa ese tamaño como viewBox, sin escalado.
  useEffect(() => {
    const node = containerRef.current
    if (!node) return undefined
    const measure = (available?: number) => {
      const styles = window.getComputedStyle(node)
      const padding = (Number.parseFloat(styles.paddingLeft) || 0) + (Number.parseFloat(styles.paddingRight) || 0)
      const width = Math.max(Math.round(available ?? node.clientWidth - padding), 320)
      setPlot({ width, height: Math.round(clamp(width / 6.2, 240, 420)) })
    }
    measure()
    if (typeof ResizeObserver === 'undefined') return undefined
    const observer = new ResizeObserver((entries) => {
      const rect = entries[0]?.contentRect
      measure(rect ? rect.width : undefined)
    })
    observer.observe(node)
    return () => observer.disconnect()
  }, [containerRef])

  if (snapshots.length === 0) {
    return <p className="daily-interest-empty">El historial diario aparecerá aquí al completarse el primer día de seguimiento.</p>
  }

  const W = plot.width
  const H = plot.height
  const baseline = H - PAD.bottom
  const plotWidth = Math.max(W - PAD.left - PAD.right, 1)
  const plotHeight = Math.max(H - PAD.top - PAD.bottom, 1)

  const max = Math.max(...snapshots.map((snapshot) => snapshot.interest), 0)
  const chartMax = max > 0 ? max * 1.15 : 1
  const start = new Date(`${startDate}T00:00:00`)
  const end = new Date(`${endDate}T00:00:00`)
  const totalDays = Math.max(1, Math.round((end.getTime() - start.getTime()) / (24 * 60 * 60 * 1000)) + 1)
  const slotWidth = plotWidth / totalDays
  const barWidth = Math.min(slotWidth * 0.62, 64)
  const changes = snapshots.map((snapshot, index) => {
    const previous = snapshots[index - 1]?.interest
    return previous && previous > 0 ? (snapshot.interest - previous) / previous : 0
  })
  const maxChange = Math.max(...changes.map(Math.abs), 0.0001)
  const average = snapshots.reduce((sum, snapshot) => sum + snapshot.interest, 0) / snapshots.length
  const averageY = baseline - (average / chartMax) * plotHeight
  const labelStep = Math.max(1, Math.ceil(totalDays / 7))
  const preciseDate = new Intl.DateTimeFormat('es-CO', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  })
  const fullDate = new Intl.DateTimeFormat('es-CO', {
    dateStyle: 'full',
  })
  const xForDate = (date: string) => {
    const day = new Date(`${date}T00:00:00`)
    const dayIndex = Math.round((day.getTime() - start.getTime()) / (24 * 60 * 60 * 1000))
    return PAD.left + dayIndex * slotWidth + slotWidth / 2
  }
  const axisLabels = Array.from({ length: totalDays }, (_, index) => {
    if (index % labelStep !== 0 && index !== totalDays - 1) return undefined
    const date = new Date(start.getFullYear(), start.getMonth(), start.getDate() + index)
    return {
      key: date.toISOString(),
      x: PAD.left + index * slotWidth + slotWidth / 2,
      label: preciseDate.format(date),
      title: fullDate.format(date),
    }
  }).filter((label) => label !== undefined)
  // Rejilla en las dimensiones medidas: niveles repartidos entre PAD.top y la base.
  const gridLevels = Array.from({ length: GRID_LEVELS }, (_, index) => PAD.top + (plotHeight * index) / (GRID_LEVELS - 1))

  return (
    <div className="daily-interest-chart" ref={containerRef}>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        style={{ height: `${H}px` }}
        preserveAspectRatio="none"
        role="img"
        aria-label="Interés compuesto estimado acumulado por día"
      >
        <defs>
          <linearGradient id="daily-interest-bar-fill" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor="#79ceb7" />
            <stop offset="100%" stopColor="#367e77" />
          </linearGradient>
        </defs>
        {/* Escala dentro del trazado: queda alineada con el área real del gráfico. */}
        <text className="daily-axis-amount" x={PAD.left - 12} y={PAD.top + 4} textAnchor="end">{formatCurrency(max)}</text>
        <text className="daily-axis-amount" x={PAD.left - 12} y={baseline + 4} textAnchor="end">{formatCurrency(0)}</text>
        {gridLevels.map((y, index) => (
          <line key={`grid-${index}`} x1={PAD.left} x2={W - PAD.right} y1={y} y2={y} className="daily-interest-gridline" />
        ))}
        <line x1={PAD.left} x2={W - PAD.right} y1={averageY} y2={averageY} className="daily-interest-average" />
        {snapshots.map((snapshot, index) => {
          const change = changes[index]
          const intensity = Math.sqrt(Math.abs(change) / maxChange)
          const tone = change < 0 ? '#e0495a' : '#18a974'
          const opacity = 0.42 + intensity * 0.58
          const x = xForDate(snapshot.date) - barWidth / 2
          const height = Math.max(snapshot.interest > 0 ? 2 : 0, (snapshot.interest / chartMax) * plotHeight)
          const y = baseline - height
          const content: TooltipContent = {
            title: fullDate.format(new Date(`${snapshot.date}T12:00:00`)),
            valueLabel: 'Interés estimado del día',
            value: formatCurrency(snapshot.interest),
            rows: [
              { label: 'Saldo al cierre', value: formatCurrency(snapshot.closingBalance), color: '#79ceb7' },
              ...(index > 0 ? [{ label: 'Vs. día anterior', value: `%`, color: tone }] : []),
              ...(snapshot.contributions ? [{ label: 'Aportes del día', value: formatCurrency(snapshot.contributions), color: '#d49a4d' }] : []),
            ],
            badges: snapshot.anchoredToConfirmation ? ['Incluye corte confirmado'] : undefined,
          }
          return (
            <g key={`${snapshot.investmentId}-${snapshot.date}`}>
              <rect x={x} y={PAD.top} width={barWidth} height={plotHeight} rx={Math.min(6, barWidth / 2)} className="daily-interest-track" />
              <rect
                x={x}
                y={y}
                width={barWidth}
                height={height}
                rx={Math.min(6, barWidth / 2)}
                className="daily-interest-bar"
                style={{ fill: tone, fillOpacity: opacity, stroke: tone }}
                tabIndex={0}
                aria-label={`${snapshot.date}: interés estimado ${formatCurrency(snapshot.interest)}, capital al cierre ${formatCurrency(snapshot.closingBalance)}`}
                onMouseEnter={show(content)}
                onMouseMove={show(content)}
                onMouseLeave={hide}
                onFocus={show(content)}
                onBlur={hide}
              />
            </g>
          )
        })}
      </svg>
      <div className="daily-interest-date-labels">
        {axisLabels.map((label) => (
          <span key={label.key} title={label.title} style={{ left: `${(label.x / W) * 100}%` }}>
            {label.label}
          </span>
        ))}
      </div>
      <div className="daily-interest-legend">
        <span><i className="down" />Baja vs. día anterior</span>
        <span><i className="up" />Sube vs. día anterior</span>
        <span><i className="avg" />Promedio {formatCurrency(average)}</span>
        <small>Más intenso = mayor variación</small>
      </div>
      {tooltip}
    </div>
  )
}
