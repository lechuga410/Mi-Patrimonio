// Vista principal (dashboard) extraída de src/App.tsx sin cambios de comportamiento.

import { FlightFuelBudget } from '../components/FlightFuelBudget'
import { ConsumptionPillars } from '../components/ConsumptionPillars'
import { IncomeDistributionChart } from '../components/IncomeDistributionChart'
import { PatrimonialGoalsRoadmap } from '../components/PatrimonialGoalsRoadmap'
import { SavingsRateChart } from '../components/SavingsRateChart'
import { LifeCostChart } from '../components/LifeCostChart'
import { MonthlyFlowChart } from '../components/MonthlyFlowChart'
import { PortfolioBars } from '../components/PortfolioBars'
import { formatCurrency } from '../lib/format'
import { defaultWorkProfile, loadWorkProfile, saveWorkProfile } from '../lib/workProfile'
import { queueRemoteSave } from '../lib/remoteState'
import { useEffect, useState } from 'react'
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
  onDeleteGoal: (goalId: string) => void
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
  onDeleteGoal,
  hasData,
  hasCashflow,
  period,
  setPeriod,
  navigateTo,
  now,
  incomeSuggestion,
}: DashboardViewProps) {
  // El perfil de trabajo (sueldo) vive aquí para que "Combustible de misión" (15 % del sueldo)
  // y "Lo que te costó ahorrar" usen SIEMPRE el mismo valor, y se conserve hasta que el usuario lo edite.
  const [workProfile, setWorkProfile] = useState(() => loadWorkProfile(defaultWorkProfile(incomeSuggestion)))

  useEffect(() => {
    saveWorkProfile(workProfile)
    queueRemoteSave({ workProfile })
  }, [workProfile])

  const totalPatrimonyBase = summary.totalPatrimonio
  const availableShare = totalPatrimonyBase > 0 ? Math.round((summary.available / totalPatrimonyBase) * 100) : 0
  const investedShare = totalPatrimonyBase > 0 ? Math.round((summary.invested / totalPatrimonyBase) * 100) : 0
  const topAccounts = [...currentInvestments]
    .sort((left, right) => right.value - left.value)
    .slice(0, 3)
    .map((account) => ({
      id: account.id,
      name: account.name,
      value: account.value,
      accent: account.accent,
      share: totalPatrimonyBase > 0 ? Math.max((account.value / totalPatrimonyBase) * 100, 2) : 0,
    }))
  const goalPercent = goalAmount > 0 ? Math.min(Math.round((totalPatrimonyBase / goalAmount) * 100), 100) : 0

  return (
    <>
      <section className="hero-card" aria-label="Resumen patrimonial">
        <div className="hero-copy">
          <span className="hero-label">PATRIMONIO TOTAL</span>
          <strong className="hero-value">{formatCurrency(summary.totalPatrimonio)}</strong>
          <span className="hero-note">{hasData ? 'Calculado con las cuentas y movimientos registrados' : 'Agrega tus cuentas para ver tu resumen patrimonial'}</span>
          <div className="hero-chips">
            <span className="hero-chip"><i className="chip-dot chip-income" />Hoy <b>{formatCurrency(summary.monthlyIncome / 30)}</b></span>
            <span className="hero-chip"><i className="chip-dot chip-yield" />EA ponderada <b>{summary.annualPerformance}%</b></span>
            <span className="hero-chip"><i className="chip-dot chip-count" />{investments.length} {investments.length === 1 ? 'cuenta' : 'cuentas'}</span>
          </div>
        </div>
        <div className="hero-accounts" aria-label="Tus principales cuentas">
          <span className="hero-label">TUS CUENTAS</span>
          {topAccounts.length ? topAccounts.map((account) => (
            <div className="hero-account" key={account.id}>
              <div className="hero-account-row">
                <span className="hero-account-name">{account.name}</span>
                <span className="hero-account-value">{formatCurrency(account.value)}</span>
              </div>
              <div className="hero-account-bar"><span style={{ width: `${account.share}%`, background: account.accent || '#7fb2ff' }} /></div>
            </div>
          )) : <p className="hero-accounts-empty">Aún no hay cuentas registradas.</p>}
          {currentInvestments.length > 3 && <span className="hero-accounts-more">y {currentInvestments.length - 3} cuenta{currentInvestments.length - 3 === 1 ? '' : 's'} más</span>}
        </div>
        <div className="hero-side">
          <div className="hero-live"><span className="live-dot" aria-hidden="true" />Actualizado {new Intl.DateTimeFormat('es-CO', { hour: '2-digit', minute: '2-digit', second: '2-digit' }).format(now)}</div>
          <span className="hero-label">RENDIMIENTO MENSUAL ESTIMADO</span>
          <strong>{formatCurrency(summary.monthlyIncome)}</strong>
          <span className="hero-side-note">≈ {formatCurrency(summary.monthlyIncome / 30)} al día · interés compuesto (EA)</span>
          <div className="hero-split" role="img" aria-label={`Disponible ${availableShare} por ciento, invertido ${investedShare} por ciento`}>
            <span className="split-available" style={{ width: `${availableShare}%` }} />
            <span className="split-invested" style={{ width: `${investedShare}%` }} />
          </div>
          <div className="hero-split-legend">
            <span><i className="chip-dot chip-available" />Disponible <b>{availableShare}%</b></span>
            <span><i className="chip-dot chip-invested" />Invertido <b>{investedShare}%</b></span>
          </div>
        </div>
        <span className="hero-orbit orbit-one" />
        <span className="hero-orbit orbit-two" />
      </section>

      <section className="metrics-grid" aria-label="Métricas financieras">
        <article className="metric-card" data-accent="violet">
          <div className="metric-head">
            <span className="metric-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M3 7.5A2.5 2.5 0 0 1 5.5 5H18a1 1 0 0 1 0 2H5.5a.5.5 0 0 0 0 1H19a2 2 0 0 1 2 2v6.5A2.5 2.5 0 0 1 18.5 19h-13A2.5 2.5 0 0 1 3 16.5v-9Z" /><path d="M16 13h2" /></svg></span>
            <span className="metric-label">Dinero disponible</span>
          </div>
          <strong className="metric-value">{formatCurrency(summary.available)}</strong>
          <span className="metric-foot">{totalPatrimonyBase > 0 ? `${availableShare}% de tu patrimonio` : 'Cuentas marcadas como disponibles'}</span>
          {availableShare > 0 && <div className="metric-bar"><span style={{ width: `${availableShare}%` }} /></div>}
        </article>
        <article className="metric-card" data-accent="blue">
          <div className="metric-head">
            <span className="metric-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M4 15.5 9 10l3.5 3.5L20 6" /><path d="M15 6h5v5" /></svg></span>
            <span className="metric-label">Invertido y ahorrado</span>
          </div>
          <strong className="metric-value">{formatCurrency(summary.invested)}</strong>
          <span className="metric-foot">{totalPatrimonyBase > 0 ? `${investedShare}% de tu patrimonio` : `${investments.length} ${investments.length === 1 ? 'registro' : 'registros'}`}</span>
          {investedShare > 0 && <div className="metric-bar"><span style={{ width: `${investedShare}%` }} /></div>}
        </article>
        <article className="metric-card account-count-card" data-accent="teal">
          <div className="metric-head">
            <span className="metric-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3 3 7.5 12 12l9-4.5L12 3Z" /><path d="M3 12l9 4.5L21 12" /><path d="M3 16.5 12 21l9-4.5" /></svg></span>
            <span className="metric-label">Cuentas creadas</span>
          </div>
          <strong className="metric-value">{investments.length}</strong>
          <span className="metric-foot">En seguimiento</span>
          {investments.length > 0 && <div className="metric-bar metric-bar-count"><span style={{ width: `${Math.min(investments.length * 20, 100)}%` }} /></div>}
        </article>
        <article className="metric-card" data-accent={movementSummary.net < 0 ? 'red' : 'green'}>
          <div className="metric-head">
            <span className="metric-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M7 7h13l-3-3M17 17H4l3 3" /><path d="M20 7v4M4 17v-4" /></svg></span>
            <span className="metric-label">Flujo neto registrado</span>
          </div>
          <strong className={`metric-value ${movementSummary.net < 0 ? 'text-negative' : 'text-positive'}`}>
            <span className="metric-trend" aria-hidden="true">{movementSummary.net < 0 ? '▼' : '▲'}</span>{formatCurrency(movementSummary.net)}
          </strong>
          <span className="metric-foot">{movements.length} {movements.length === 1 ? 'movimiento registrado' : 'movimientos registrados'}</span>
          {movements.length > 0 && <div className="metric-bar metric-bar-sign"><span style={{ width: '100%' }} /></div>}
        </article>
        <article className="metric-card" data-accent="amber">
          <div className="metric-head">
            <span className="metric-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M19 5 5 19" /><circle cx="7.5" cy="7.5" r="2.5" /><circle cx="16.5" cy="16.5" r="2.5" /></svg></span>
            <span className="metric-label">Rendimiento anual ponderado</span>
          </div>
          <strong className="metric-value">{summary.annualPerformance}<small>%</small></strong>
          <span className="metric-foot">Estimación del portafolio</span>
          {summary.annualPerformance > 0 && <div className="metric-bar"><span style={{ width: `${Math.min((summary.annualPerformance / 20) * 100, 100)}%` }} /></div>}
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

      <FlightFuelBudget monthlyIncome={workProfile.monthlyIncome} movements={movements} now={now} />

      <ConsumptionPillars monthlyIncome={workProfile.monthlyIncome} />

      <section className={`panel goals-panel dashboard-goal${activePatrimonialGoal ? '' : ' dashboard-goal-empty'}`}>
        <div className="goal-intro"><span className="section-kicker">TU SIGUIENTE PASO</span><h2>Meta patrimonial</h2><p>Define el valor que quieres alcanzar y consulta cuánto te falta.</p></div>
        {activePatrimonialGoal ? (
          <>
            <div className="goal-active">
              <span>SIGUIENTE HITO</span>
              <strong>{formatCurrency(activePatrimonialGoal.targetAmount)}</strong>
              <small>Fijada el {new Intl.DateTimeFormat('es-CO', { day: '2-digit', month: 'short', year: 'numeric' }).format(new Date(activePatrimonialGoal.createdAt))}</small>
              <button type="button" className="goal-delete" onClick={() => onDeleteGoal(activePatrimonialGoal.id)}>Eliminar meta</button>
            </div>
            <div className="goal-result">
              <span>{goalGap ? 'Te faltan' : 'Hito alcanzado'}</span>
              <strong>{formatCurrency(goalGap)}</strong>
              <div className="goal-progress" role="img" aria-label={`Avance ${goalPercent} por ciento de la meta`}><span style={{ width: `${goalPercent}%` }} /></div>
              <span className="goal-percent">{goalPercent}% completado</span>
              <small>{goalGap ? 'Al llegar, guardaremos permanentemente la fecha y la hora.' : 'Guardando el momento en tu historial…'}</small>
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
        <PatrimonialGoalsRoadmap goals={patrimonialGoals} currentTotal={summary.totalPatrimonio} onDeleteGoal={onDeleteGoal} />
      </section>

      <section className="panel savings-panel">
        <div className="section-heading"><div><span className="section-kicker">DISCIPLINA FINANCIERA</span><h2>Tasa de ahorro</h2></div></div>
        <SavingsRateChart movements={movements} now={now} onRegister={() => navigateTo('movements')} />
      </section>

      <LifeCostChart investments={currentInvestments} totalPatrimony={summary.totalPatrimonio} monthlyYield={summary.monthlyIncome} profile={workProfile} onProfileChange={setWorkProfile} />
    </>
  )
}
