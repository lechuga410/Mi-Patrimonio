import { useEffect, useState } from 'react'
import { useChartTooltip } from './ChartTooltip'
import type { InvestmentHistoryPoint } from '../lib/investmentPerformance'

interface InvestmentCapitalYieldChartProps {
  points: InvestmentHistoryPoint[]
}

const formatCurrency = (amount: number) =>
  new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency: 'COP',
    maximumFractionDigits: 2,
  }).format(amount)

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max)

// Píxeles reales del panel: el texto no se deforma y el gráfico llena el ancho completo.
const PAD = { top: 26, right: 22, bottom: 26, left: 22 }

export function InvestmentCapitalYieldChart({ points }: InvestmentCapitalYieldChartProps) {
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
  const maxValue = Math.max(...points.flatMap((point) => [point.principal, point.earned]), 1)
  const scaleMax = maxValue * 1.08
  const step = plotWidth / Math.max(points.length - 1, 1)
  const coordinates = points.map((point, index) => ({
    x: PAD.left + index * step,
    principalY: baseline - (point.principal / scaleMax) * plotHeight,
    earnedY: baseline - (point.earned / scaleMax) * plotHeight,
  }))
  const principalLine = coordinates.map((point) => `${point.x.toFixed(1)},${point.principalY.toFixed(1)}`).join(' ')
  const earnedLine = coordinates.map((point) => `${point.x.toFixed(1)},${point.earnedY.toFixed(1)}`).join(' ')
  const labelStep = Math.max(1, Math.ceil((points.length - 1) / 6))
  const latest = points[points.length - 1]
  const gridLines = [0, 1, 2, 3].map((index) => PAD.top + (plotHeight * index) / 3)
  const hitWidth = Math.max(plotWidth / Math.max(points.length, 1), 12)

  return (
    <div className="capital-yield-chart chart-tooltip-host" ref={containerRef}>
      <div className="capital-yield-legend">
        <span><i className="capital-yield-key principal" />Capital aportado <strong>{formatCurrency(latest.principal)}</strong></span>
        <span><i className="capital-yield-key earned" />Rendimiento <strong>{formatCurrency(latest.earned)}</strong></span>
      </div>
      <div className="capital-yield-scales">
        <span>{formatCurrency(scaleMax)}</span>
      </div>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        preserveAspectRatio="none"
        style={{ height: `${H}px` }}
        role="img"
        aria-label="Capital aportado y rendimiento en una escala monetaria común"
      >
        {gridLines.map((y) => (
          <line key={y.toFixed(1)} x1={PAD.left} x2={W - PAD.right} y1={y} y2={y} className="capital-yield-gridline" />
        ))}
        <polyline points={principalLine} className="capital-yield-line principal" />
        <polyline points={earnedLine} className="capital-yield-line earned" />
        {coordinates.map((point, index) => {
          const current = points[index]
          const content = {
            title: current.label,
            valueLabel: 'Saldo total',
            value: formatCurrency(current.total),
            rows: [
              { label: 'Capital aportado', value: formatCurrency(current.principal), color: '#337fa2' },
              { label: 'Rendimiento', value: formatCurrency(current.earned), color: '#d49a4d' },
              { label: 'Rendimiento / capital', value: `${(current.principal > 0 ? (current.earned / current.principal) * 100 : 0).toFixed(3)} %`, color: '#79ceb7' },
            ],
          }
          const handlers = {
            onMouseEnter: show(content),
            onMouseMove: show(content),
            onMouseLeave: hide,
            onFocus: show(content),
            onBlur: hide,
          }
          return (
            <g key={`${current.timestamp}-${index}`}>
              <line x1={point.x} x2={point.x} y1={PAD.top} y2={baseline} className="chart-guide chart-guide-hover" />
              <circle cx={point.x} cy={point.principalY} r="3" className="capital-yield-dot principal" />
              <circle cx={point.x} cy={point.earnedY} r="3" className="capital-yield-dot earned" />
              <rect
                x={point.x - hitWidth / 2}
                y="0"
                width={hitWidth}
                height={H}
                fill="transparent"
                className="chart-hit"
                tabIndex={0}
                aria-label={`${current.label}: capital ${formatCurrency(current.principal)}, rendimiento ${formatCurrency(current.earned)}`}
                {...handlers}
              />
            </g>
          )
        })}
      </svg>
      <div className="capital-yield-scales bottom">
        <span>{formatCurrency(0)}</span>
      </div>
      <div className="capital-yield-labels">
        {points.filter((_, index) => index % labelStep === 0 || index === points.length - 1).map((point) => (
          <span key={`${point.timestamp}-${point.label}`}>{point.label}</span>
        ))}
      </div>
      {tooltip}
    </div>
  )
}
