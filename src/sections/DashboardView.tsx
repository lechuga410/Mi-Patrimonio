// Vista principal (dashboard) extraída de src/App.tsx sin cambios de comportamiento.

import { FlightFuelBudget } from '../components/FlightFuelBudget'
import { IncomeDistributionChart } from '../components/IncomeDistributionChart'
import { PatrimonialGoalsRoadmap } from '../components/PatrimonialGoalsRoadmap'
import { SavingsRateChart } from '../components/SavingsRateChart'
import { LifeCostChart } from '../components/LifeCostChart'
import { MonthlyFlowChart } from '../components/MonthlyFlowChart'
import { PortfolioBars } from '../components/PortfolioBars'
import { formatCurrency } from '../lib/format'
import type { FormEvent } from 'react'
import type { IncomeActivityShare } from '../lib/finance'
import type { PatrimonialGoal } from '../lib/patrimonialGoals'
import type { SectionId } from '../lib/navigation'
import type { Investment, Movement, PeriodBreakdown, PortfolioSummary } from '../types'

interface DashboardViewProps {
  investments: Investment[]
  movements: Movement[]
  currentInvestments: Investment[]
  summary: PortfolioSummary
  movementSummary: { net: number }
  monthlyBreakdown: PeriodBreakdown[]
  incomeActivityBreakdown: IncomeActivityShare[]
  totalPeriodIncome: number
  investmentDistribution: { label: string; value: number; color: string }[]
  patrimonialGoals: PatrimonialGoal[]
  activePatrimonialGoal: PatrimonialGoal | undefined
  goalAmount: number
  goalGap: number
  goalTarget: string
  setGoalTarget: (value: string) => void
  addPatrimonialGoal: (event: FormEvent<HTMLFormElement>) => void
  hasData: boolean
  hasCashflow: boolean
  period: number
  setPeriod: (value: number) => void
  navigateTo: (section: SectionId) => void
  now: Date
  incomeSuggestion: number
}

export function DashboardView({
  investments,
  movements,
  currentInvestments,
  summary,
  movementSummary,
  monthlyBreakdown,
  incomeActivityBreakdown,
  totalPeriodIncome,
  investmentDistribution,
  patrimonialGoals,
  activePatrimonialGoal,
  goalAmount,
  goalGap,
  goalTarget,
  setGoalTarget,
  addPatrimonialGoal,
  hasData,
  hasCashflow,
  period,
  setPeriod,
  navigateTo,
  now,
  incomeSuggestion,
}: DashboardViewProps) {
  return (
    <>
      <section className="hero-card" aria-label="Resumen patrimonial">
        <div className="hero-copy">
          <span className="hero-label">PATRIMONIO TOTAL</span>
          <strong className="hero-value">{formatCurrency(summary.totalPatrimonio)}</strong>
          <span className="hero-note">{hasData ? 'Calculado con las cuentas que has registrado' : 'Agrega tus cuentas para ver tu resumen patrimonial'}</span>
        </div>
        <div className="hero-side">
          <span className="hero-label">RENDIMIENTO MENSUAL ESTIMADO</span>
          <strong>{formatCurrency(summary.monthlyIncome)}</strong>
          <span>Según las tasas que registraste</span>
        </div>
        <span className="hero-orbit orbit-one" />
        <span className="hero-orbit orbit-two" />
      </section>

      <section className="metrics-grid" aria-label="Métricas financieras">
        <article className="metric-card">
          <span className="metric-label">Dinero disponible</span>
          <strong className="metric-value">{formatCurrency(summary.available)}</strong>
          <span className="metric-foot">Cuentas marcadas como disponibles</span>
        </article>
        <article className="metric-card">
          <span className="metric-label">Invertido y ahorrado</span>
          <strong className="metric-value">{formatCurrency(summary.invested)}</strong>
          <span className="metric-foot">{investments.length} {investments.length === 1 ? 'registro' : 'registros'}</span>
        </article>
        <article className="metric-card account-count-card">
          <span className="metric-label">Cuentas creadas</span>
          <strong className="metric-value">{investments.length}</strong>
          <span className="metric-foot">En seguimiento</span>
        </article>
        <article className="metric-card">
          <span className="metric-label">Flujo neto registrado</span>
          <strong className={`metric-value ${movementSummary.net < 0 ? 'text-negative' : ''}`}>{formatCurrency(movementSummary.net)}</strong>
          <span className="metric-foot">{movements.length} movimientos registrados</span>
        </article>
        <article className="metric-card">
          <span className="metric-label">Rendimiento anual ponderado</span>
          <strong className="metric-value">{summary.annualPerformance}<small>%</small></strong>
          <span className="metric-foot">Estimación del portafolio</span>
        </article>
      </section>

      <section className="overview-grid">
        <article className="panel chart-panel">
          <div className="section-heading">
            <div><span className="section-kicker">MOVIMIENTOS</span><h2>Ingresos y gastos</h2></div>
            <div className="period-switch" aria-label="Periodo del gráfico">
              {[3, 6, 12].map((value) => (
                <button key={value} type="button" className={period === value ? 'period-option selected' : 'period-option'} onClick={() => setPeriod(value)}>{value} meses</button>
              ))}
            </div>
          </div>
          {hasCashflow ? (
            <>
              <div className="chart-legend"><span><i className="legend-income" /> Ingresos</span><span><i className="legend-expense" /> Gastos</span></div>
              <MonthlyFlowChart months={monthlyBreakdown} movements={movements} now={now} />
            </>
          ) : (
            <div className="empty-chart"><span className="empty-chart-icon">↗</span><strong>{movements.length ? 'No hay ingresos o gastos en este periodo' : 'Aún no hay movimientos'}</strong><p>{movements.length ? 'Las transferencias entre tus propias cuentas no se cuentan como ingreso o gasto.' : 'Registra ingresos y gastos para ver aquí tu flujo mensual.'}</p><button className="inline-link" type="button" onClick={() => navigateTo('movements')}>Registrar primer movimiento <span>→</span></button></div>
          )}
        </article>

        <article className="panel allocation-panel">
          <div className="section-heading"><div><span className="section-kicker">DISTRIBUCIÓN</span><h2>Así se reparte</h2></div><span className="section-count">{investments.length}</span></div>
          {investments.length ? (
            <PortfolioBars data={investmentDistribution} />
          ) : (
            <div className="empty-allocation"><span className="allocation-ring">＋</span><p>La distribución aparecerá cuando agregues una cuenta.</p></div>
          )}
        </article>
      </section>

      <FlightFuelBudget totalPatrimony={summary.totalPatrimonio} movements={movements} now={now} />

      <section className={`panel goals-panel dashboard-goal${activePatrimonialGoal ? '' : ' dashboard-goal-empty'}`}>
        <div className="goal-intro"><span className="section-kicker">TU SIGUIENTE PASO</span><h2>Meta patrimonial</h2><p>Define el valor que quieres alcanzar y consulta cuánto te falta.</p></div>
        {activePatrimonialGoal ? (
          <>
            <div className="goal-active">
              <span>SIGUIENTE HITO</span>
              <strong>{formatCurrency(activePatrimonialGoal.targetAmount)}</strong>
              <small>Tu patrimonio actual es {formatCurrency(summary.totalPatrimonio)}</small>
            </div>
            <div className="goal-result">
              <span>{goalGap ? 'Te faltan' : 'Hito alcanzado'}</span>
              <strong>{formatCurrency(goalGap)}</strong>
              <small>{goalGap ? 'Al llegar, guardaremos permanentemente la fecha y la hora.' : 'Guardando el momento en tu historial…'}</small>
              <div className="goal-progress"><span style={{ width: `${Math.min((summary.totalPatrimonio / goalAmount) * 100, 100)}%` }} /></div>
            </div>
          </>
        ) : (
          <form className="goal-controls" onSubmit={addPatrimonialGoal}>
            <label htmlFor="goal-target">Clava tu siguiente meta<input id="goal-target" type="number" min={Math.floor(summary.totalPatrimonio) + 1} step="1" required value={goalTarget} onChange={(event) => setGoalTarget(event.target.value)} placeholder="Ej. 10.000.000" /></label>
            <button className="button button-primary" type="submit">Fijar meta <span>→</span></button>
          </form>
        )}
      </section>

      <section className="income-goals-grid">
        <article className="panel income-allocation-panel">
          <div className="section-heading"><div><span className="section-kicker">FUENTES DE INGRESO</span><h2>Distribución por actividad</h2></div><span className="section-count">{incomeActivityBreakdown.length}</span></div>
          {incomeActivityBreakdown.length ? (
            <>
              <p className="income-period-note">Participación porcentual en tus ingresos de los últimos {period} meses.</p>
              <IncomeDistributionChart data={incomeActivityBreakdown} total={totalPeriodIncome} />
            </>
          ) : (
            <div className="empty-allocation"><span className="allocation-ring">＋</span><p>La distribución aparecerá cuando registres ingresos y les asignes una actividad.</p><button className="inline-link" type="button" onClick={() => navigateTo('movements')}>Registrar un ingreso <span>→</span></button></div>
          )}
        </article>
        <PatrimonialGoalsRoadmap goals={patrimonialGoals} currentTotal={summary.totalPatrimonio} />
      </section>

      <section className="panel savings-panel">
        <div className="section-heading"><div><span className="section-kicker">DISCIPLINA FINANCIERA</span><h2>Tasa de ahorro</h2></div></div>
        <SavingsRateChart movements={movements} now={now} onRegister={() => navigateTo('movements')} />
      </section>

      <LifeCostChart investments={currentInvestments} totalPatrimony={summary.totalPatrimonio} monthlyYield={summary.monthlyIncome} incomeSuggestion={incomeSuggestion} />
    </>
  )
}
