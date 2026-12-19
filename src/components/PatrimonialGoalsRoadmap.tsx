import { useEffect, useRef, useState } from 'react'
import type { PatrimonialGoal } from '../lib/patrimonialGoals'

interface PatrimonialGoalsRoadmapProps {
  goals: PatrimonialGoal[]
  currentTotal: number
  onDeleteGoal?: (goalId: string) => void
}

// El viewBox replica la proporción del contenedor (CSS: aspect-ratio 1400/170),
// así el mapa llena el panel completo sin estirarse ni deformar el avión.
const VIEW_W = 1400
const VIEW_H = 330
// Ruta en "L acostada": tramo largo y bajo (mucho recorrido) que sube al final hacia la meta.
const ROUTE_D = 'M60 276 C 220 248 340 288 500 266 S 740 240 880 268 S 1020 252 1100 226 C 1200 184 1258 116 1338 52'

const formatCurrency = (amount: number) =>
  new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency: 'COP',
    maximumFractionDigits: 0,
  }).format(amount)

const formatAchievedDate = (value: string) =>
  new Intl.DateTimeFormat('es-CO', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(value))

interface RoutePoint {
  x: number
  y: number
}

const RUNWAY_LIGHTS = [-0.86, -0.52, -0.18, 0.18, 0.52, 0.86]

/** Pista de aterrizaje: franja de asfalto con eje, umbrales y balizas que se encienden de noche. */
function Runway({ x, y, angle, width = 150, height = 30 }: { x: number; y: number; angle: number; width?: number; height?: number }) {
  return (
    <g className="roadmap-runway" transform={`translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${angle.toFixed(1)})`} aria-hidden="true">
      <rect className="runway-strip" x={-width / 2} y={-height / 2} width={width} height={height} rx="5" />
      <line className="runway-center" x1={-width / 2 + 12} y1="0" x2={width / 2 - 12} y2="0" />
      <line className="runway-threshold" x1={-width / 2 + 7} y1={-height / 2 + 5} x2={-width / 2 + 7} y2={height / 2 - 5} />
      <line className="runway-threshold" x1={width / 2 - 7} y1={-height / 2 + 5} x2={width / 2 - 7} y2={height / 2 - 5} />
      {RUNWAY_LIGHTS.map((fraction, index) => (
        <g key={index}>
          <circle className="runway-light" cx={fraction * (width / 2 - 8)} cy={-height / 2 - 2} r="2" />
          <circle className="runway-light" cx={fraction * (width / 2 - 8)} cy={height / 2 + 2} r="2" />
        </g>
      ))}
    </g>
  )
}

export function PatrimonialGoalsRoadmap({ goals, currentTotal, onDeleteGoal }: PatrimonialGoalsRoadmapProps) {
  const activeGoal = goals.find((goal) => !goal.achievedAt)
  const achievedGoals = goals.filter((goal) => goal.achievedAt).reverse()
  const progress = activeGoal ? Math.min((currentTotal / activeGoal.targetAmount) * 100, 100) : 0

  const pathRef = useRef<SVGPathElement>(null)
  const [plane, setPlane] = useState<{ x: number; y: number; angle: number }>({ x: 60, y: 138, angle: 0 })
  const [waypoints, setWaypoints] = useState<RoutePoint[]>([])
  const [runways, setRunways] = useState<{ start: RoutePoint & { angle: number }; end: RoutePoint & { angle: number } }>()

  useEffect(() => {
    const path = pathRef.current
    if (!path) return
    const total = path.getTotalLength()
    const at = path.getPointAtLength((progress / 100) * total)
    const ahead = path.getPointAtLength(Math.min((progress / 100) * total + 8, total))
    const angle = Math.atan2(ahead.y - at.y, ahead.x - at.x) * (180 / Math.PI)
    setPlane({ x: at.x, y: at.y, angle: Number.isFinite(angle) ? angle : 0 })
    setWaypoints([0.25, 0.5, 0.75].map((fraction) => {
      const point = path.getPointAtLength(fraction * total)
      return { x: point.x, y: point.y }
    }))
    // Pistas de aterrizaje: alineadas con la tangente de la ruta en el inicio y en la meta.
    const startPoint = path.getPointAtLength(0)
    const startAhead = path.getPointAtLength(Math.min(12, total))
    const endPoint = path.getPointAtLength(total)
    const endBehind = path.getPointAtLength(Math.max(total - 12, 0))
    setRunways({
      start: { x: startPoint.x, y: startPoint.y, angle: (Math.atan2(startAhead.y - startPoint.y, startAhead.x - startPoint.x) * 180) / Math.PI },
      end: { x: endPoint.x, y: endPoint.y, angle: (Math.atan2(endPoint.y - endBehind.y, endPoint.x - endBehind.x) * 180) / Math.PI },
    })
  }, [progress, goals.length])

  const planeLeft = `${((plane.x / VIEW_W) * 100).toFixed(2)}%`
  const planeTop = `${((plane.y / VIEW_H) * 100).toFixed(2)}%`

  return (
    <article className="panel roadmap-panel">
      <div className="section-heading">
        <div><span className="section-kicker">TU CAMINO</span><h2>Ruta a tu meta</h2></div>
        <span className="roadmap-status">{activeGoal ? 'EN MARCHA' : 'LISTA PARA EMPEZAR'}</span>
      </div>

      <div
        className="roadmap-map"
        role="img"
        aria-label={activeGoal
          ? `Ruta hacia ${formatCurrency(activeGoal.targetAmount)}, avance ${progress.toFixed(0)} por ciento`
          : 'Ruta patrimonial lista para fijar un nuevo hito'}
      >
        <div className="roadmap-sky" aria-hidden="true" />
        <div className="roadmap-dusk" aria-hidden="true" />
        <div className="roadmap-stars" aria-hidden="true" />
        <div className="roadmap-sun" aria-hidden="true" />
        <div className="roadmap-moon" aria-hidden="true" />
        <svg className="roadmap-route" viewBox={`0 0 ${VIEW_W} ${VIEW_H}`} preserveAspectRatio="none" aria-hidden="true">
          <defs>
            <linearGradient id="roadmap-progress" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#8fbdf5" />
              <stop offset="100%" stopColor="#2f6fc4" />
            </linearGradient>
            <linearGradient id="roadmap-hills-far" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#e8f0f9" />
              <stop offset="100%" stopColor="#dbe7f3" />
            </linearGradient>
            <linearGradient id="roadmap-hills-near" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#e3efe7" />
              <stop offset="100%" stopColor="#d2e5d9" />
            </linearGradient>
          </defs>

          {/* horizonte y terreno */}
          <path d="M0 330 C 190 286 340 316 520 296 S 820 276 980 306 S 1240 280 1400 310 L1400 330 Z" fill="url(#roadmap-hills-far)" />
          <path d="M0 330 C 230 306 390 324 600 312 S 900 296 1080 320 S 1300 306 1400 322 L1400 330 Z" fill="url(#roadmap-hills-near)" />

          {/* pistas de aterrizaje: inicio y meta */}
          {runways && <Runway x={runways.start.x} y={runways.start.y} angle={runways.start.angle} />}
          {runways && <Runway x={runways.end.x} y={runways.end.y} angle={runways.end.angle} />}

          {/* ruta */}
          <path ref={pathRef} className="roadmap-route-base" d={ROUTE_D} pathLength={100} />
          {activeGoal && (
            <path
              className="roadmap-route-progress"
              d={ROUTE_D}
              pathLength={100}
              style={{ strokeDasharray: `${progress} 100` }}
            />
          )}

          {/* hitos intermedios */}
          {waypoints.map((point, index) => (
            <circle key={`waypoint-${index}`} className="roadmap-landmark" cx={point.x} cy={point.y} r={5.2} />
          ))}

          {/* bandera de meta (dentro del mapa: no se recorta) */}
          <g className="roadmap-flag-mark" transform="translate(1330 60)">
            <circle className="roadmap-flag-base" cx="0" cy="0" r="4.6" />
            <line x1="0" y1="0" x2="0" y2="-40" />
            <path d="M0 -40 L27 -32 L0 -22 Z" />
          </g>
        </svg>

        <div className="roadmap-start"><span>HOY</span><strong>{formatCurrency(currentTotal)}</strong></div>
        <div className="roadmap-target">
          <span>SIGUIENTE HITO</span>
          <strong>{activeGoal ? formatCurrency(activeGoal.targetAmount) : 'Fija tu meta'}</strong>
        </div>

        {activeGoal && (
          <div className="roadmap-plane" style={{ left: planeLeft, top: planeTop }}>
            <svg className="roadmap-plane-icon" viewBox="0 0 64 64" style={{ transform: `rotate(${plane.angle.toFixed(1)}deg)` }} aria-hidden="true">
              <path d="M60 32c0-2.2-5-4-9-4H38L22 6h-6l8 22H12l-4-7H3l3 11-3 11h5l4-7h12l-8 22h6l16-22h13c4 0 9-1.800 9-4z" />
              <path className="roadmap-plane-window" d="M50 30h6M44 30h2M38 30h2" />
            </svg>
            <span className="roadmap-progress-label">{progress.toLocaleString('es-CO', { maximumFractionDigits: 0 })}%</span>
          </div>
        )}
      </div>

      {activeGoal ? (
        <div className="roadmap-active-meta">
          <span>{formatCurrency(Math.max(activeGoal.targetAmount - currentTotal, 0))} para alcanzar tu meta</span>
          <strong>Meta fijada el {formatAchievedDate(activeGoal.createdAt)}</strong>
        </div>
      ) : (
        <div className="roadmap-active-meta">
          <span>Tu ruta está lista</span>
          <strong>Define tu siguiente hito en Meta patrimonial.</strong>
        </div>
      )}

      {achievedGoals.length > 0 && (
        <div className="roadmap-history">
          <h3>Hitos alcanzados</h3>
          <ol>
            {achievedGoals.map((goal) => (
              <li key={goal.id}>
                <span className="roadmap-history-check">✓</span>
                <span><strong>{formatCurrency(goal.targetAmount)}</strong><small>Alcanzada el {formatAchievedDate(goal.achievedAt ?? goal.createdAt)}</small></span>
                {onDeleteGoal && (
                  <button
                    type="button"
                    className="roadmap-history-remove"
                    onClick={() => onDeleteGoal(goal.id)}
                    aria-label={`Eliminar el hito de ${formatCurrency(goal.targetAmount)}`}
                  >✕</button>
                )}
              </li>
            ))}
          </ol>
        </div>
      )}
    </article>
  )
}
