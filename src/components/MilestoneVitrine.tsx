// Vitrina de logros: cada hito de patrimonio es una medalla acuñada.
// Las conseguidas están grabadas en metal y brillan; la última conseguida lleva el foco
// (cinta, destello y respiración), y la siguiente espera su hueco con lo que falta.

import { formatHito, type Milestone } from '../lib/achievements'

interface MilestoneVitrineProps {
  hitos: Milestone[]
  totalNow: number
}

/** Metal según el tamaño del hito: bronce al empezar, plata en el camino, oro al llegar lejos. */
function metal(amount: number): string {
  if (amount >= 10_000_000) return 'is-oro'
  if (amount >= 5_000_000) return 'is-plata'
  return 'is-bronce'
}

/** Mes y año cortos: "ene 2027". */
const mesCorto = new Intl.DateTimeFormat('es-CO', { month: 'short', year: 'numeric' })
function comoFecha(timestamp: number): string {
  return mesCorto.format(new Date(timestamp)).replace(/\s*de\s*/i, ' ').replace('.', '')
}

export function MilestoneVitrine({ hitos, totalNow }: MilestoneVitrineProps) {
  const logradas = hitos.filter((hito) => hito.reached)
  const ultima = logradas[logradas.length - 1]
  const siguiente = hitos.find((hito) => !hito.reached)
  const faltante = siguiente ? Math.max(Math.round(siguiente.amount - totalNow), 0) : 0

  return (
    <div className="vitrina">
      <span className="vitrina-haz" aria-hidden="true" />

      <div className="vitrina-muro">
        {hitos.map((hito) => {
          const esUltima = ultima === hito
          const esSiguiente = siguiente === hito
          const clases = [
            'medalla',
            hito.reached ? `is-lograda ${metal(hito.amount)}` : 'is-pendiente',
            esUltima ? 'is-ultima' : '',
            esSiguiente ? 'is-siguiente' : '',
          ]
            .filter(Boolean)
            .join(' ')

          return (
            <article key={hito.amount} className={clases}>
              {esUltima && <span className="medalla-cinta">Tu último logro</span>}

              <div className="medalla-disco">
                <span className="medalla-brillo" aria-hidden="true" />
                <span className="medalla-anillo" aria-hidden="true" />
                <span className="medalla-valor">{formatHito(hito.amount)}</span>
                <span className={`medalla-sello${hito.reached ? '' : ' is-vacio'}`} aria-hidden="true">
                  {hito.reached ? '✓' : '·'}
                </span>
              </div>

              <p className="medalla-pie">
                {hito.reached
                  ? esUltima
                    ? 'La más reciente'
                    : 'Conseguida'
                  : esSiguiente
                    ? `faltan $${faltante.toLocaleString('es-CO')}`
                    : hito.projectedOn
                      ? `≈ ${comoFecha(hito.projectedOn)}`
                      : 'Muy adelante'}
              </p>
            </article>
          )
        })}
      </div>

      <p className="vitrina-pie">
        <strong>{logradas.length}</strong> de {hitos.length} medallas en tu vitrina · hoy tienes{' '}
        <strong>${Math.round(totalNow).toLocaleString('es-CO')}</strong>
        <span className="vitrina-nota">
          Las fechas (≈) son proyecciones solo con tu rendimiento actual, sin contar aportes nuevos: cada aporte que
          registres las acerca.
        </span>
      </p>
    </div>
  )
}
