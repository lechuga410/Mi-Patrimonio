// El árbol de los años: cada año deja un anillo en el tronco y su grosor es lo que ganaste ese año.

import type { AnioContable } from '../lib/achievements'

interface YearTreeProps {
  anios: AnioContable[]
  formatMoney: (value: number) => string
}

const SIZE = 320
const CENTRO = SIZE / 2

export function YearTree({ anios, formatMoney }: YearTreeProps) {
  const maxEarned = Math.max(...anios.map((anio) => anio.earned), 1)
  const actual = anios[anios.length - 1]
  const total = anios.reduce((sum, anio) => sum + anio.earned, 0)

  if (!anios.length) {
    return <p className="tree-empty">Todavía no hay años que mostrar: el primer anillo aparece cuando tu dinero empiece a rendir.</p>
  }

  return (
    <div className="tree-wrap">
      <svg className="tree-canvas" viewBox={`0 0 ${SIZE} ${SIZE}`} role="img" aria-label="Anillos del árbol: lo ganado en cada año">
        <defs>
          <radialGradient id="corteza" cx="50%" cy="50%" r="55%">
            <stop offset="70%" stopColor="#c8955f" />
            <stop offset="100%" stopColor="#8b5a2f" />
          </radialGradient>
          <radialGradient id="medula" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#f3e0c4" />
            <stop offset="100%" stopColor="#e3c9a3" />
          </radialGradient>
        </defs>

        <circle cx={CENTRO} cy={CENTRO} r={CENTRO - 4} fill="url(#corteza)" />
        <circle cx={CENTRO} cy={CENTRO} r={CENTRO - 16} fill="url(#medula)" />

        {anios.map((anio, index) => {
          const r = 30 + ((index + 1) * (CENTRO - 46)) / Math.max(anios.length, 1)
          const grosor = 3 + (anio.earned / maxEarned) * 17
          const esActual = index === anios.length - 1
          return (
            <circle
              key={anio.year}
              cx={CENTRO}
              cy={CENTRO}
              r={r}
              fill="none"
              stroke={esActual ? '#b06f2c' : index % 2 === 0 ? '#a86f3c' : '#97602f'}
              strokeOpacity={esActual ? 0.95 : 0.8}
              strokeWidth={grosor}
              strokeDasharray={esActual && anio.progress < 1 ? `${2 * Math.PI * r * anio.progress} ${2 * Math.PI * r}` : undefined}
              transform={`rotate(-90 ${CENTRO} ${CENTRO})`}
            />
          )
        })}

        <text className="tree-total" x={CENTRO} y={CENTRO - 6} textAnchor="middle">
          {formatMoney(total)}
        </text>
        <text className="tree-total-label" x={CENTRO} y={CENTRO + 14} textAnchor="middle">
          ganados
        </text>
      </svg>

      <ul className="tree-legend">
        {anios.map((anio, index) => (
          <li key={anio.year} className={index === anios.length - 1 ? 'is-current' : ''}>
            <span className="tree-legend-year">{anio.year}</span>
            <span className="tree-legend-value">{formatMoney(anio.earned)}</span>
            <span className="tree-legend-state">
              {index === anios.length - 1 && anio.progress < 1
                ? `en curso · ${Math.round(anio.progress * 100)}% del año`
                : 'anillo completo'}
            </span>
          </li>
        ))}
        {actual && actual.progress < 1 && (
          <li className="tree-legend-note">
            El anillo de {actual.year} se cierra el 31 de diciembre; hasta hoy lleva{' '}
            {Math.round((actual.progress || 0) * 100)}% de su grosor.
          </li>
        )}
      </ul>
    </div>
  )
}
