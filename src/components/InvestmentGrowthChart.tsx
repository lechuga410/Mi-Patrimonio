import { useEffect, useState } from 'react'
import { useChartTooltip } from './ChartTooltip'

interface GrowthPoint {
  label: string
  value: number
  timestamp?: number
}

interface InvestmentGrowthChartProps {
  points: GrowthPoint[]
}

const formatCurrency = (amount: number) =>
  new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency: 'COP',
    maximumFractionDigits: 2,
  }).format(amount)

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max)

// El SVG se dibuja en PÍXELES del panel (escala 1:1): así el texto no se deforma
// y el gráfico llena el ancho completo del panel en cualquier pantalla.
const PAD = { top: 26, right: 22, bottom: 28, left: 22 }

export function InvestmentGrowthChart({ points }: InvestmentGrowthChartProps) {
  const { containerRef, show, hide, tooltip } = useChartTooltip<HTMLDivElement>()
  const [plot, setPlot] = useState({ width: 1000, height: 300 })

  useEffect(() => {
    const node = containerRef.current
    if (!node) return undefined
    const update = () => {
      const width = Math.max(Math.round(node.clientWidth), 320)
      setPlot({ width, height: Math.round(clamp(width / 6, 220, 420)) })
    }
    update()
    if (typeof ResizeObserver === 'undefined') return undefined
    const observer = new ResizeObserver(update)
    observer.observe(node)
    return () => observer.disconnect()
  }, [containerRef])

  if (points.length === 0) {
    return <p className="capital-yield-empty">No hay datos para el periodo seleccionado.</p>
  }

  const W = plot.width
  const H = plot.height
  const baseline = H - PAD.bottom
  const plotWidth = W - PAD.left - PAD.right
  const plotHeight = Math.max(baseline - PAD.top, 40)
  const max = Math.max(...points.map((point) => point.value), 1)
  const min = Math.min(...points.map((point) => point.value))
  const range = Math.max(max - min, 1)
  const first = points[0].timestamp
  const span = (points.at(-1)?.timestamp ?? 0) - (first ?? 0)
  const byTime = first !== undefined && points.every((point) => point.timestamp !== undefined) && span > 0
  const coordinates = points.map((point, index) => {
    const progress = byTime
      ? ((point.timestamp as number) - (first as number)) / span
      : index / Math.max(points.length - 1, 1)
    return {
      x: PAD.left + progress * plotWidth,
      y: baseline - ((point.value - min) / range) * plotHeight,
    }
  })
  const line = coordinates.map((point) => `${point.x.toFixed(1)},${point.y.toFixed(1)}`).join(' ')
  const area = `${PAD.left.toFixed(1)},${baseline.toFixed(1)} ${line} ${(W - PAD.right).toFixed(1)},${baseline.toFixed(1)}`
  const labelStep = Math.max(1, Math.ceil((points.length - 1) / 6))
  const gridLines = [0, 1, 2, 3].map((index) => PAD.top + (plotHeight * index) / 3)

  return (
    <div className="investment-growth-chart chart-tooltip-host" ref={containerRef}>
      <div className="investment-chart-values">
        <span>{formatCurrency(min)}</span>
        <strong>{formatCurrency(max)}</strong>
      </div>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        preserveAspectRatio="none"
        style={{ height: `${H}px` }}
        role="img"
        aria-label="Evolución del saldo en el periodo seleccionado"
      >
        <defs>
          <linearGradient id="investment-chart-fill" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor="#4d8bd2" stopOpacity="0.24" />
            <stop offset="100%" stopColor="#4d8bd2" stopOpacity="0.01" />
          </linearGradient>
        </defs>
        {gridLines.map((y) => (
          <line key={y.toFixed(1)} x1={PAD.left} x2={W - PAD.right} y1={y} y2={y} className="investment-chart-gridline" />
        ))}
        <polygon points={area} fill="url(#investment-chart-fill)" />
        <polyline points={line} className="investment-chart-line" />
        {coordinates.map((point, index) => {
          const previous = points[index - 1]
          const delta = previous ? points[index].value - previous.value : 0
          const content = {
            title: points[index].label,
            valueLabel: 'Capital estimado',
            value: formatCurrency(points[index].value),
            rows: previous
              ? [{ label: 'Variación vs. punto anterior', value: `${delta >= 0 ? '+' : ''}${formatCurrency(delta)}`, color: delta >= 0 ? '#79ceb7' : '#e08a8a' }]
              : undefined,
            badges: index === coordinates.length - 1 ? ['Último punto'] : undefined,
          }
          return (
            <g key={`${points[index].label}-${index}`}>
              <circle
                cx={point.x}
                cy={point.y}
                r={index === coordinates.length - 1 ? 5 : 3}
                className={index === coordinates.length - 1 ? 'investment-chart-dot current' : 'investment-chart-dot'}
              />
              <circle
                cx={point.x}
                cy={point.y}
                r="11"
                fill="transparent"
                className="chart-hit"
                tabIndex={0}
                aria-label={`${points[index].label}: ${formatCurrency(points[index].value)}`}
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
      <div className="investment-chart-labels positioned">
        {points.map((point, index) => ({ point, index })).filter(({ index }) => index % labelStep === 0 || index === points.length - 1).filter(({ index }, _, all) => {
          const lastX = coordinates[points.length - 1].x
          return index === points.length - 1 || index === 0 || (lastX - coordinates[index].x > 140 && coordinates[index].x - coordinates[0].x > 140 && all.length > 0)
        }).map(({ point, index }) => (
          <span key={`${point.label}-${index}`} className={index === 0 ? 'first' : index === points.length - 1 ? 'last' : undefined} style={{ left: `${(coordinates[index].x / W) * 100}%` }}>{point.label}</span>
        ))}
      </div>
      {tooltip}
    </div>
  )
}
