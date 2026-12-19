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
const VIEW_H = 170
const ROUTE_D = 'M60 138 C 240 74 360 150 520 118 S 760 52 900 104 S 1160 152 1340 46'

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

export function PatrimonialGoalsRoadmap({ goals, currentTotal, onDeleteGoal }: PatrimonialGoalsRoadmapProps) {
  const activeGoal = goals.find((goal) => !goal.achievedAt)
  const achievedGoals = goals.filter((goal) => goal.achievedAt).reverse()
  const progress = activeGoal ? Math.min((currentTotal / activeGoal.targetAmount) * 100, 100) : 0

  const pathRef = useRef<SVGPathElement>(null)
  const [plane, setPlane] = useState<{ x: number; y: number; angle: number }>({ x: 60, y: 138, angle: 0 })
  const [waypoints, setWaypoints] = useState<RoutePoint[]>([])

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
          <path d="M0 170 C 190 116 340 154 520 132 S 820 106 980 140 S 1240 116 1400 150 L1400 170 Z" fill="url(#roadmap-hills-far)" />
          <path d="M0 170 C 230 142 390 162 600 148 S 900 130 1080 156 S 1300 140 1400 162 L1400 170 Z" fill="url(#roadmap-hills-near)" />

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
          <g className="roadmap-flag-mark" transform="translate(1318 54)">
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
