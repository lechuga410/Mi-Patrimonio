// Constelación del rendimiento, hecha como un cielo de verdad:
//  · cientos de estrellas tenues de fondo, con la Vía Láctea como neblina,
//  · las estrellas de los hitos son luces blancas pequeñas con halo suave y picos de difracción,
//  · las líneas que las unen son finas y apagadas, como en una carta estelar.
// Todo determinista: la misma figura en cada render, sin azar.

import { formatHito, type Milestone } from '../lib/achievements'

interface StarConstellationProps {
  hitos: Milestone[]
  earnedNow: number
  formatDate: (value: number) => string
}

const WIDTH = 960
const HEIGHT = 320

/** Ruido determinista (misma semilla → misma figura). */
function ruido(indice: number, sal: number): number {
  const x = Math.sin((indice + 1) * 12.9898 + sal * 78.233) * 43758.5453
  return x - Math.floor(x)
}

/** La Vía Láctea cruza el cielo en diagonal. */
function bandaY(x: number): number {
  return HEIGHT * (0.9 - 0.52 * (x / WIDTH)) + 22 * Math.sin((x / WIDTH) * 3.4)
}

/** Colores de estrellas reales: azuladas, blancas, blanco-cálido y alguna naranja. */
function colorEstrella(t: number): string {
  if (t > 0.92) return '#ffcf9e'
  if (t > 0.76) return '#ffeacb'
  if (t > 0.32) return '#ffffff'
  if (t > 0.14) return '#e2ecff'
  return '#c2d6ff'
}

/** Firmamento: dos tercios pegados a la banda (más densos), el resto repartidos. */
const FIRMAMENTO = Array.from({ length: 380 }, (_, indice) => {
  const enBanda = indice < 210
  const x = ruido(indice, 1) * WIDTH
  const desvio = ruido(indice, 5) ** 1.7 * (ruido(indice, 6) > 0.5 ? 1 : -1) * 62
  const y = enBanda
    ? Math.min(Math.max(bandaY(x) + desvio, 4), HEIGHT - 4)
    : ruido(indice, 2) * HEIGHT
  const magnitud = ruido(indice, 3)
  return {
    x,
    y,
    r: 0.24 + magnitud ** 3.4 * 1.25,
    o: (enBanda ? 0.15 : 0.09) + magnitud ** 1.6 * 0.6,
    color: colorEstrella(ruido(indice, 4)),
  }
})

/** Neblinas tenues que dan profundidad. */
const NEBLINAS = [
  { x: 0.2, y: 0.78, r: 90, color: '#3f6ea8', o: 0.16 },
  { x: 0.55, y: 0.42, r: 120, color: '#4a5f96', o: 0.12 },
  { x: 0.86, y: 0.2, r: 80, color: '#6b5a94', o: 0.1 },
]

/**
 * Posiciones de las estrellas de los hitos: una figura irregular, como las constelaciones
 * de verdad (distancias y ángulos desparejos, no una curva pareja).
 */
const FIGURA = [
  { x: 0.05, y: 0.68 },
  { x: 0.145, y: 0.46 },
  { x: 0.255, y: 0.55 },
  { x: 0.325, y: 0.28 },
  { x: 0.44, y: 0.4 },
  { x: 0.532, y: 0.16 },
  { x: 0.645, y: 0.36 },
  { x: 0.755, y: 0.26 },
  { x: 0.85, y: 0.5 },
  { x: 0.945, y: 0.3 },
]

export function StarConstellation({ hitos, earnedNow, formatDate }: StarConstellationProps) {
  const margen = 76
  const puntos = hitos.map((hito, indice) => {
    const figura = FIGURA[indice % FIGURA.length]
    return {
      ...hito,
      x: margen + figura.x * (WIDTH - margen * 2),
      y: figura.y * (HEIGHT - 70) + 40,
    }
  })
  const alcanzadas = puntos.filter((punto) => punto.reached)
  const siguiente = puntos.find((punto) => !punto.reached)
  const camino = alcanzadas.map((punto) => `${punto.x.toFixed(1)},${punto.y.toFixed(1)}`).join(' ')
  // La figura completa, como se traza una constelación en el cielo: se ve entera desde el principio.
  const figuraCompleta = puntos.map((punto) => `${punto.x.toFixed(1)},${punto.y.toFixed(1)}`).join(' ')
  const caminoTrazado = alcanzadas.length > 1
  const unionSiguiente = alcanzadas.length > 0 && siguiente ? [alcanzadas[alcanzadas.length - 1], siguiente] : null

  return (
    <div className="sky-chart">
      <svg
        className="sky-chart-canvas"
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        preserveAspectRatio="xMidYMid slice"
        role="img"
        aria-label="Cielo con tus hitos de rendimiento como constelación"
      >
        <defs>
          <linearGradient id="cielo" x1="0" y1="0" x2="0.25" y2="1">
            <stop offset="0%" stopColor="#03050c" />
            <stop offset="45%" stopColor="#060a15" />
            <stop offset="100%" stopColor="#0a1020" />
          </linearGradient>
          <linearGradient id="via" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#7d9ad0" stopOpacity="0" />
            <stop offset="35%" stopColor="#8fa8d8" stopOpacity="0.1" />
            <stop offset="60%" stopColor="#d8e4ff" stopOpacity="0.07" />
            <stop offset="100%" stopColor="#7d9ad0" stopOpacity="0" />
          </linearGradient>
          <radialGradient id="halo-estrella" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0.95" />
            <stop offset="10%" stopColor="#f2f7ff" stopOpacity="0.6" />
            <stop offset="30%" stopColor="#cddff8" stopOpacity="0.24" />
            <stop offset="62%" stopColor="#9fbde4" stopOpacity="0.07" />
            <stop offset="100%" stopColor="#7fa3d0" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="halo-tenue" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#dce9ff" stopOpacity="0.6" />
            <stop offset="45%" stopColor="#a8c4ea" stopOpacity="0.14" />
            <stop offset="100%" stopColor="#7fa3d0" stopOpacity="0" />
          </radialGradient>
          <filter id="suavizar" x="-40%" y="-40%" width="180%" height="180%">
            <feGaussianBlur stdDeviation="26" />
          </filter>
        </defs>

        <rect width={WIDTH} height={HEIGHT} fill="url(#cielo)" />

        {/* Vía Láctea y neblinas */}
        <g filter="url(#suavizar)">
          <ellipse
            cx={WIDTH / 2}
            cy={HEIGHT * 0.78}
            rx={WIDTH * 0.58}
            ry={54}
            fill="#5b7bb0"
            opacity="0.2"
            transform={`rotate(-20 ${WIDTH / 2} ${HEIGHT * 0.78})`}
          />
          {NEBLINAS.map((nube) => (
            <circle key={nube.color + nube.x} cx={nube.x * WIDTH} cy={nube.y * HEIGHT} r={nube.r} fill={nube.color} opacity={nube.o} />
          ))}
        </g>
        <rect width={WIDTH} height={HEIGHT} fill="url(#via)" opacity="0.85" />

        {/* Firmamento */}
        {FIRMAMENTO.map((estrella, indice) => (
          <circle key={`fondo-${indice}`} cx={estrella.x} cy={estrella.y} r={estrella.r} fill={estrella.color} opacity={estrella.o} />
        ))}

        {/* La figura completa, punteada y apagada: la constelación ya se ve trazada. */}
        <polyline points={figuraCompleta} fill="none" stroke="#a8c3e6" strokeOpacity="0.16" strokeWidth="0.8" strokeDasharray="2 6" strokeLinecap="round" />

        {/* El tramo ya ganado, más firme. */}
        {caminoTrazado && (
          <>
            <polyline points={camino} fill="none" stroke="#8fb2dd" strokeOpacity="0.12" strokeWidth="2.8" strokeLinecap="round" />
            <polyline points={camino} fill="none" stroke="#c3d8f4" strokeOpacity="0.5" strokeWidth="0.95" strokeLinecap="round" />
          </>
        )}
        {caminoTrazado && unionSiguiente && siguiente && (
          <line
            x1={unionSiguiente[0].x}
            y1={unionSiguiente[0].y}
            x2={siguiente.x}
            y2={siguiente.y}
            stroke="#a9c4e6"
            strokeOpacity="0.38"
            strokeWidth="0.95"
            strokeDasharray="2 5"
            strokeLinecap="round"
          />
        )}

        {/* Estrellas de los hitos */}
        {puntos.map((punto, indice) => {
          const visible = punto.reached
          const esSiguiente = punto === siguiente
          const escala = 1 + indice * 0.07
          const etiquetaArriba = punto.y > HEIGHT * 0.6
          const dy = etiquetaArriba ? -15 : 23

          return (
            <g key={punto.amount} transform={`translate(${punto.x.toFixed(1)} ${punto.y.toFixed(1)})`}>
              {visible ? (
                <>
                  <circle className="estrella-halo" r={15 * escala} fill="url(#halo-estrella)" style={{ animationDelay: `${(indice * 0.9).toFixed(1)}s` }} />
                  <g className="estrella-picos" opacity="0.5">
                    <path d={`M0 ${-9 * escala} L1.1 0 L0 ${9 * escala} L-1.1 0 Z`} fill="#ffffff" />
                    <path d={`M${-9 * escala} 0 L0 1.1 L${9 * escala} 0 L0 -1.1 Z`} fill="#ffffff" />
                  </g>
                  <circle r={2 + indice * 0.09} fill="#ffffff" />
                  <text className="sky-chart-label is-reached" y={dy} textAnchor="middle">
                    {formatHito(punto.amount)}
                  </text>
                  {punto.reachedOn && (
                    <text className="sky-chart-date" y={dy + (etiquetaArriba ? -12 : 12)} textAnchor="middle">
                      {formatDate(punto.reachedOn)}
                    </text>
                  )}
                </>
              ) : (
                <>
                  {/* Aún no alcanzada: una luz tenue que ya se ve a lo lejos. */}
                  <circle className="estrella-tenue" r={8.5 * escala} fill="url(#halo-tenue)" style={{ animationDelay: `${(indice * 1.3).toFixed(1)}s` }} />
                  {esSiguiente && <circle className="estrella-latido" r={14 * escala} fill="url(#halo-tenue)" style={{ animationDelay: '0.4s' }} />}
                  <circle r={esSiguiente ? 2.1 : 1.75} fill={esSiguiente ? '#ffffff' : '#eef4ff'} opacity={esSiguiente ? 1 : 0.92} />
                  <text className={`sky-chart-label${esSiguiente ? ' is-next' : ''}`} y={dy} textAnchor="middle">
                    {formatHito(punto.amount)}
                  </text>
                  {esSiguiente && punto.projectedOn && (
                    <text className="sky-chart-date is-next" y={dy + (etiquetaArriba ? -12 : 12)} textAnchor="middle">
                      {formatDate(punto.projectedOn)}
                    </text>
                  )}
                </>
              )}
            </g>
          )
        })}
      </svg>

      <p className="sky-chart-caption">
        <strong>{alcanzadas.length}</strong> de {hitos.length} estrellas encendidas ·{' '}
        <strong>${Math.round(earnedNow).toLocaleString('es-CO')}</strong> ganados a puros intereses
        {siguiente?.projectedOn && (
          <>
            {' '}· la próxima se enciende el <strong>{formatDate(siguiente.projectedOn)}</strong> a tu tasa de hoy
          </>
        )}
      </p>
    </div>
  )
}
