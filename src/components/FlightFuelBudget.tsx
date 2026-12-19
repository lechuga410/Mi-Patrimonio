import type { Movement } from '../types'
import { monthlySpent } from '../lib/finance'
import { FUEL_ALLOWANCE_RATE, daysInMonth, monthlyFuelAllowance } from '../lib/workProfile'

interface FlightFuelBudgetProps {
  monthlyIncome: number
  movements: Movement[]
  now: Date
}

const CELLS = 24
const RATE_PERCENT = Math.round(FUEL_ALLOWANCE_RATE * 100)

const currency = (amount: number) =>
  new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 }).format(amount)

export function FlightFuelBudget({ monthlyIncome, movements, now }: FlightFuelBudgetProps) {
  // El techo de gasto del mes sale del sueldo que el usuario escribió en "Lo que te costó ahorrar".
  const allowance = monthlyFuelAllowance(monthlyIncome)
  const spent = monthlySpent(movements, now)
  const remaining = allowance - spent
  const fuel = allowance > 0 ? Math.max(0, Math.min(remaining / allowance, 1)) : 0
  const litCells = Math.ceil(fuel * CELLS)
  const daysInCurrentMonth = daysInMonth(now)
  const burnPerDay = spent / Math.max(now.getDate(), 1)
  const endurance = burnPerDay > 0 && remaining > 0 ? Math.floor(remaining / burnPerDay) : undefined
  const reachesMonthEnd = endurance === undefined || endurance >= daysInCurrentMonth - now.getDate()
  const state = remaining <= 0 ? 'empty' : fuel < 0.25 || !reachesMonthEnd ? 'reserve' : 'nominal'
  const status = {
    nominal: { code: 'VUELO NOMINAL', text: 'Margen suficiente. Mantén el rumbo.' },
    reserve: { code: 'COMBUSTIBLE EN RESERVA', text: 'A este ritmo no llegas a fin de mes. Reduce la velocidad.' },
    empty: { code: 'SIN COMBUSTIBLE · ATERRIZA', text: `Superaste tu ${RATE_PERCENT} % del mes. Cada gasto extra es fuego amigo.` },
  }[state]

  const kicker = `PARTE DE VUELO · ${now.toLocaleDateString('es-CO', { month: 'long', year: 'numeric' }).toUpperCase()}`

  if (allowance <= 0) {
    return (
      <section className="panel flight-fuel flight-fuel-nominal" aria-label={`Combustible de misión: ${RATE_PERCENT} % de tu sueldo mensual`}>
        <div className="flight-fuel-radar" aria-hidden="true" />
        <header className="flight-fuel-header">
          <div>
            <span className="flight-fuel-kicker">{kicker}</span>
            <h2>Combustible de misión</h2>
            <p>Tu techo de gasto del mes es el {RATE_PERCENT} % de tu sueldo mensual.</p>
          </div>
          <div className="flight-fuel-status"><i aria-hidden="true" />SIN SUELDO REGISTRADO</div>
        </header>
        <div className="flight-fuel-body">
          <div className="flight-fuel-main">
            <span>AUTORIZADO PARA GASTAR</span>
            <strong>{currency(0)}</strong>
            <small>Escribe tu sueldo mensual en “Lo que te costó ahorrar” y este panel se calcula solo.</small>
          </div>
        </div>
      </section>
    )
  }

  return (
    <section className={`panel flight-fuel flight-fuel-${state}`} aria-label={`Combustible de misión: ${RATE_PERCENT} % del sueldo mensual`}>
      <div className="flight-fuel-radar" aria-hidden="true" />
      <header className="flight-fuel-header">
        <div>
          <span className="flight-fuel-kicker">{kicker}</span>
          <h2>Combustible de misión</h2>
          <p>El {RATE_PERCENT} % de tu sueldo mensual es tu techo de gasto. Lo demás es capital que no se toca.</p>
        </div>
        <div className="flight-fuel-status"><i aria-hidden="true" />{status.code}</div>
      </header>

      <div className="flight-fuel-body">
        <div className="flight-fuel-main">
          <span>AUTORIZADO PARA GASTAR</span>
          <strong>{currency(allowance)}</strong>
          <small>{RATE_PERCENT} % de {currency(monthlyIncome)} de sueldo</small>
        </div>

        <div className="flight-fuel-gauge-wrap">
          <div className="flight-fuel-scale" aria-hidden="true"><span>E</span><span>¼</span><span>½</span><span>¾</span><span>F</span></div>
          <div className="flight-fuel-gauge" role="meter" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(fuel * 100)} aria-label="Combustible restante">
            {Array.from({ length: CELLS }, (_, index) => (
              <span key={index} className={index < litCells ? 'cell lit' : 'cell'} style={{ ['--i' as string]: index }} />
            ))}
          </div>
          <div className="flight-fuel-readout">
            <span>{Math.round(fuel * 100)}% de combustible</span>
            <span>{status.text}</span>
          </div>
        </div>

        <dl className="flight-fuel-stats">
          <div><dt>Consumido</dt><dd>{currency(spent)}</dd></div>
          <div><dt>{remaining >= 0 ? 'Disponible' : 'Exceso'}</dt><dd>{currency(Math.abs(remaining))}</dd></div>
          <div><dt>Autonomía</dt><dd>{spent === 0 ? 'Máxima' : remaining <= 0 ? '0 días' : reachesMonthEnd ? 'Hasta fin de mes' : `${endurance} días`}</dd></div>
        </dl>
      </div>
    </section>
  )
}
