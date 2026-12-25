// Logros: constelación del rendimiento, vitrina del patrimonio y el árbol de los años.
//
// Los tres objetos se alimentan de los cálculos de lib/achievements.ts (datos reales, sin inventar).

import { useMemo } from 'react'
import { MilestoneVitrine } from '../components/MilestoneVitrine'
import { StarConstellation } from '../components/StarConstellation'
import { YearTree } from '../components/YearTree'
import {
  anillosAnuales,
  patrimonioHitos,
  recordAnual,
  recordMensual,
  rendimientoHitos,
  type RegistroDiario,
} from '../lib/achievements'
import type { DailyInterestSnapshot } from '../lib/dailyInterestHistory'
import { formatCurrency } from '../lib/format'
import type { Investment, Movement } from '../types'

interface AchievementsViewProps {
  investments: Investment[]
  movements: Movement[]
  dailyInterest: DailyInterestSnapshot[]
  totalPatrimonio: number
  now: Date
}

const formatoFecha = new Intl.DateTimeFormat('es-CO', { day: 'numeric', month: 'short', year: 'numeric' })

export function AchievementsView({ investments, movements, dailyInterest, totalPatrimonio, now }: AchievementsViewProps) {
  // Los logros no cambian minuto a minuto: se recalculan por día.
  const dia = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()
  const libro: RegistroDiario[] = useMemo(
    () => dailyInterest.map((snapshot) => ({ date: snapshot.date, interest: snapshot.interest })),
    [dailyInterest],
  )

  const rendimiento = useMemo(
    () => rendimientoHitos(investments, movements, new Date(dia), libro),
    [investments, movements, dia, libro],
  )
  const patrimonio = useMemo(
    () => patrimonioHitos(investments, movements, new Date(dia), totalPatrimonio),
    [investments, movements, dia, totalPatrimonio],
  )
  const anillos = useMemo(() => anillosAnuales(investments, movements, new Date(dia)), [investments, movements, dia])
  const mejorMes = useMemo(() => recordMensual(investments, movements, new Date(dia)), [investments, movements, dia])
  const mejorAnio = useMemo(() => recordAnual(investments, movements, new Date(dia)), [investments, movements, dia])

  const dinero = (value: number) => formatCurrency(value)
  const fecha = (timestamp: number) => formatoFecha.format(new Date(timestamp))

  return (
    <section className="section-view achievements-view">
      <header className="achievements-head">
        <p className="section-kicker">LOGROS</p>
        <h2>Lo que tu dinero ya logró</h2>
        <p className="achievements-lead">
          Nada de esto es una medalla inventada: cada estrella, moneda y anillo sale de tu libro diario de
          intereses y de tus cortes confirmados.
        </p>
      </header>

      <div className="achievements-records">
        <article className="achievement-record">
          <span className="achievement-record-kicker">Mejor mes</span>
          <strong className="achievement-record-value">{mejorMes ? dinero(mejorMes.amount) : '—'}</strong>
          <span className="achievement-record-note">
            {mejorMes ? `${mejorMes.label}${mejorMes.enCurso ? ' · en curso' : ''}` : 'Aún sin datos'}
          </span>
        </article>
        <article className="achievement-record">
          <span className="achievement-record-kicker">Mejor año</span>
          <strong className="achievement-record-value">{mejorAnio ? dinero(mejorAnio.amount) : '—'}</strong>
          <span className="achievement-record-note">
            {mejorAnio ? `${mejorAnio.label}${mejorAnio.enCurso ? ' · en curso' : ''}` : 'Aún sin datos'}
          </span>
        </article>
        <article className="achievement-record is-strong">
          <span className="achievement-record-kicker">Ganado a puros intereses</span>
          <strong className="achievement-record-value">{dinero(rendimiento.earnedNow)}</strong>
          <span className="achievement-record-note">desde tus cortes confirmados</span>
        </article>
      </div>

      <article className="achievement-block">
        <header className="achievement-block-head">
          <h3>Constelación del rendimiento</h3>
          <p>Cada hito de lo que has ganado es una estrella; las alcanzadas se conectan.</p>
        </header>
        <StarConstellation hitos={rendimiento.hitos} earnedNow={rendimiento.earnedNow} formatDate={fecha} />
      </article>

      <article className="achievement-block">
        <header className="achievement-block-head">
          <h3>Vitrina del patrimonio</h3>
          <p>Las monedas de tu dinero acumulado, con el hueco de la siguiente esperando.</p>
        </header>
        <MilestoneVitrine hitos={patrimonio.hitos} totalNow={patrimonio.totalNow} />
      </article>

      <article className="achievement-block">
        <header className="achievement-block-head">
          <h3>El árbol de los años</h3>
          <p>Cada año deja un anillo en el tronco y su grosor es lo que ganaste ese año.</p>
        </header>
        <YearTree anios={anillos} formatMoney={dinero} />
      </article>
    </section>
  )
}
