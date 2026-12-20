import { useEffect, useState } from 'react'
import { useChartTooltip } from './ChartTooltip'

interface LongTermProjectionChartProps {
  points: Array<{ years: number; balance: number }>
  currentBalance: number
}

const formatCurrency = (amount: number) =>
  new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency: 'COP',
    maximumFractionDigits: 0,
  }).format(amount)

// El SVG se dibuja en PÍXELES del panel (escala 1:1): así el texto y las líneas
// conservan su tamaño real a cualquier ancho y el gráfico llena el panel completo.
const DEFAULT_PLOT = { width: 760, height: 240 }
const PAD = { top: 26, right: 24, bottom: 26, left: 54 }
const GRID_LEVELS = 4

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max)

export function LongTermProjectionChart({ points, currentBalance }: LongTermProjectionChartProps) {
  const { containerRef, show, hide, tooltip } = useChartTooltip<HTMLDivElement>()
  const [plot, setPlot] = useState(DEFAULT_PLOT)

  // Mide el ancho real del contenedor y usa ese tamaño como viewBox, sin escalado.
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

  const W = plot.width
  const H = plot.height
  const baseline = H - PAD.bottom
  const plotWidth = Math.max(W - PAD.left - PAD.right, 1)
  const plotHeight = Math.max(H - PAD.top - PAD.bottom, 1)

  const chartPoints = [{ years: 0, balance: currentBalance }, ...points]
  const maxYears = Math.max(...chartPoints.map((point) => point.years), 1)
  const maxBalance = Math.max(...chartPoints.map((point) => point.balance), 1)
  const xForYears = (years: number) => PAD.left + (years / maxYears) * plotWidth
  const yForBalance = (balance: number) => baseline - (balance / maxBalance) * plotHeight
  const coordinates = chartPoints.map((point) => ({ x: xForYears(point.years), y: yForBalance(point.balance) }))
  const line = coordinates.map((point) => `${point.x},${point.y}`).join(' ')
  const area = `${coordinates[0].x},${baseline} ${line} ${coordinates[coordinates.length - 1].x},${baseline}`
  // Rejilla en las dimensiones medidas: niveles repartidos entre PAD.top y la base.
  const gridLevels = Array.from({ length: GRID_LEVELS }, (_, index) => PAD.top + (plotHeight * index) / (GRID_LEVELS - 1))

  return (
    <div className="long-term-projection-chart chart-tooltip-host" ref={containerRef}>
      <div className="long-term-projection-axis">
        <span>{formatCurrency(maxBalance)}</span>
        <span>{formatCurrency(0)}</span>
      </div>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        style={{ height: `${H}px` }}
        preserveAspectRatio="none"
        role="img"
        aria-label="Proyección del saldo compuesto desde ahora hasta 30 años"
      >
        <defs>
          <linearGradient id="long-term-projection-fill" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor="#7c9be0" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#7c9be0" stopOpacity="0.015" />
          </linearGradient>
        </defs>
        {gridLevels.map((y, index) => (
          <line key={`grid-${index}`} x1={PAD.left} x2={W - PAD.right} y1={y} y2={y} className="long-term-projection-gridline" />
        ))}
        <polygon points={area} fill="url(#long-term-projection-fill)" />
        <polyline points={line} className="long-term-projection-line" />
        {coordinates.slice(1).map((point, index) => {
          const target = chartPoints[index + 1]
          const content = {
            title: `A ${target.years} años`,
            subtitle: 'Proyección con EA constante, sin nuevos aportes',
            valueLabel: 'Saldo estimado',
            value: formatCurrency(target.balance),
            rows: [
              { label: 'Saldo actual', value: formatCurrency(currentBalance), color: '#a8c4ff' },
              { label: 'Crecimiento', value: formatCurrency(target.balance - currentBalance), color: '#79ceb7' },
              { label: 'Multiplicador', value: `x${(target.balance / Math.max(currentBalance, 1)).toFixed(2)}`, color: '#d49a4d' },
            ],
          }
          return (
          <circle
            key={chartPoints[index + 1].years}
            cx={point.x}
            cy={point.y}
            r="4"
            className="long-term-projection-dot"
            tabIndex={0}
            onMouseEnter={show(content)}
            onMouseMove={show(content)}
            onMouseLeave={hide}
            onFocus={show(content)}
            onBlur={hide}
            aria-label={`${chartPoints[index + 1].years} años: ${formatCurrency(chartPoints[index + 1].balance)}`}
          />
          )
        })}
      </svg>
      <div className="long-term-projection-years">
        {chartPoints.map((point) => {
          const position = `${(xForYears(point.years) / W) * 100}%`
          return (
            <span
              key={point.years}
              style={{
                left: position,
                transform: point.years === 0 ? 'none' : point.years === maxYears ? 'translateX(-100%)' : 'translateX(-50%)',
              }}
            >
              {point.years === 0 ? 'Hoy' : `${point.years} años`}
            </span>
          )
        })}
      </div>
      <div className="long-term-projection-values">
        {points.map((point) => (
          <article key={point.years}>
            <span>{point.years} años</span>
            <strong>{formatCurrency(point.balance)}</strong>
          </article>
        ))}
      </div>
      {tooltip}
    </div>
  )
}
