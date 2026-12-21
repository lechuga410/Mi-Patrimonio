// Detalle de una inversión (extraído de src/App.tsx sin cambios de comportamiento).

import type { CSSProperties, FormEvent } from 'react'
import nuCajitaImage from '../assets/cajita_nu.jfif'
import { NavIcon } from '../components/NavIcon'
import { YieldRateInput } from '../components/YieldRateInput'
import { InvestmentGrowthChart } from '../components/InvestmentGrowthChart'
import { InvestmentCapitalYieldChart } from '../components/InvestmentCapitalYieldChart'
import { DailyInterestChart } from '../components/DailyInterestChart'
import { LongTermProjectionChart } from '../components/LongTermProjectionChart'
import { HORIZON_OPTIONS, type ChartHorizon, type DailyInterestHorizon } from '../lib/chartRanges'
import { formatCurrency, formatDate, formatLiveCurrency, formatLocalDate, formatPesos, formatPreciseCurrency, formatVerifiedAt } from '../lib/format'
import { earnedForCut } from '../lib/verifiedCut'
import { signedFlowAmount } from '../lib/investmentFlows'
import type { DailyInterestSnapshot } from '../lib/dailyInterestHistory'
import type { InvestmentHistoryPoint, InvestmentPerformance } from '../lib/investmentPerformance'
import type { SectionId } from '../lib/navigation'
import type { Investment, Movement } from '../types'

const colors = ['#2459a6', '#557fc1', '#6b78b9', '#3182ce', '#8296b2', '#3d668f']

interface ChartRange {
  startAt: number
  endAt: number
}

interface InvestmentDetailViewProps {
  selectedInvestment: Investment
  selectedInvestmentRecord: Investment | undefined
  selectedPerformance: InvestmentPerformance | undefined
  investmentContributions: number
  investmentMovements: Movement[]
  balanceHistory: InvestmentHistoryPoint[]
  balanceChartRange: ChartRange | undefined
  balanceChartHorizon: ChartHorizon
  setBalanceChartHorizon: (value: ChartHorizon) => void
  balanceCustomStart: string
  setBalanceCustomStart: (value: string) => void
  balanceCustomEnd: string
  setBalanceCustomEnd: (value: string) => void
  breakdownHistory: InvestmentHistoryPoint[]
  breakdownChartRange: ChartRange | undefined
  breakdownChartHorizon: ChartHorizon
  setBreakdownChartHorizon: (value: ChartHorizon) => void
  breakdownCustomStart: string
  setBreakdownCustomStart: (value: string) => void
  breakdownCustomEnd: string
  setBreakdownCustomEnd: (value: string) => void
  visibleDailyInterest: DailyInterestSnapshot[]
  dailyInterestRange: { startDate: string; endDate: string } | undefined
  dailyInterestHorizon: DailyInterestHorizon
  setDailyInterestHorizon: (value: DailyInterestHorizon) => void
  dailyInterestCustomStart: string
  setDailyInterestCustomStart: (value: string) => void
  dailyInterestCustomEnd: string
  setDailyInterestCustomEnd: (value: string) => void
  longTermCurrentBalance: number
  longTermProjection: { years: number; balance: number }[]
  verifiedBalanceInput: string
  setVerifiedBalanceInput: (value: string) => void
  verifiedAtInput: string
  setVerifiedAtInput: (value: string) => void
  verifiedEarnedInput: string
  setVerifiedEarnedInput: (value: string) => void
  saveVerifiedBalance: (event: FormEvent<HTMLFormElement>) => void
  changeYieldRate: (investmentId: string, rate: number) => void
  deleteInvestment: (investmentId: string) => void
  onOpenImport: () => void
  navigateTo: (section: SectionId) => void
  now: Date
}

export function InvestmentDetailView({
  selectedInvestment,
  selectedInvestmentRecord,
  selectedPerformance,
  investmentContributions,
  investmentMovements,
  balanceHistory,
  balanceChartRange,
  balanceChartHorizon,
  setBalanceChartHorizon,
  balanceCustomStart,
  setBalanceCustomStart,
  balanceCustomEnd,
  setBalanceCustomEnd,
  breakdownHistory,
  breakdownChartRange,
  breakdownChartHorizon,
  setBreakdownChartHorizon,
  breakdownCustomStart,
  setBreakdownCustomStart,
  breakdownCustomEnd,
  setBreakdownCustomEnd,
  visibleDailyInterest,
  dailyInterestRange,
  dailyInterestHorizon,
  setDailyInterestHorizon,
  dailyInterestCustomStart,
  setDailyInterestCustomStart,
  dailyInterestCustomEnd,
  setDailyInterestCustomEnd,
  longTermCurrentBalance,
  longTermProjection,
  verifiedBalanceInput,
  setVerifiedBalanceInput,
  verifiedAtInput,
  setVerifiedAtInput,
  verifiedEarnedInput,
  setVerifiedEarnedInput,
  saveVerifiedBalance,
  changeYieldRate,
  deleteInvestment,
  onOpenImport,
  navigateTo,
  now,
}: InvestmentDetailViewProps) {
  return (
    <section className="investment-detail-view section-view">
      <button className="detail-back" type="button" onClick={() => navigateTo('investments')}><span aria-hidden="true">←</span> Volver a inversiones</button>
      <section className={`investment-detail-hero${/nu|cajita/i.test(`${selectedInvestment.name} ${selectedInvestment.institution}`) ? ' nu-detail-hero' : ''}`}>
        {/nu|cajita/i.test(`${selectedInvestment.name} ${selectedInvestment.institution}`)
          ? <img className="detail-cover" src={nuCajitaImage} alt="" />
          : <div className="detail-cover detail-generic-cover" style={{ '--investment-accent': selectedInvestment.accent || colors[0] } as CSSProperties}><NavIcon name="wallet" /></div>}
        <div className="detail-hero-scrim" />
        <div className="detail-hero-content">
          <span className="detail-breadcrumb">{selectedInvestment.institution} <span>／</span> {selectedInvestment.type}</span>
          <div className="detail-title-row"><h2>{selectedInvestment.name}</h2><span className={`investment-status status-${selectedInvestmentRecord?.verifiedAt ? 'real' : selectedInvestment.status}`}>{selectedInvestmentRecord?.verifiedAt ? 'Saldo confirmado' : selectedInvestment.status === 'real' ? 'Dato real' : 'Estimado'}</span></div>
          <span className="detail-balance-label">SALDO EN TIEMPO REAL</span>
          <strong className="detail-balance">{formatLiveCurrency(selectedInvestment.value)}</strong>
          {selectedInvestmentRecord?.verifiedAt ? <span className="detail-opening">Corte confirmado: {formatPreciseCurrency(selectedInvestmentRecord.verifiedBalance ?? 0)} · {formatVerifiedAt(selectedInvestmentRecord.verifiedAt)}</span> : null}
          <span className="detail-opening">Abierta el {formatDate(selectedInvestment.date)}{selectedInvestment.openingTime ? ` · ${selectedInvestment.openingTime}` : ''}</span>
        </div>
        <span className="detail-yield"><small>RENDIMIENTO ANUAL</small><strong><YieldRateInput rate={selectedInvestment.annualYield} onCommit={(rate) => changeYieldRate(selectedInvestment.id, rate)} />% <span>EA</span></strong></span>
      </section>

      <section className="panel performance-panel">
        <div className="account-performance-heading">
          <div><span className="section-kicker">TU CUENTA · NU</span><h2>Saldo y rendimiento</h2></div>
          <span className="performance-estimate-badge">TIEMPO REAL · {selectedInvestment.annualYield}% EA</span>
        </div>

        <details className="verified-balance-disclosure">
          <summary>
            <span className="verified-disclosure-icon" aria-hidden="true">↻</span>
            <span><strong>Actualizar saldo confirmado</strong><small>{selectedInvestmentRecord?.verifiedAt ? `Último corte · ${formatVerifiedAt(selectedInvestmentRecord.verifiedAt)}` : 'Registrar el saldo que muestra Nu'}</small></span>
            <span className="verified-disclosure-value">{selectedInvestmentRecord?.verifiedAt ? formatPreciseCurrency(selectedInvestmentRecord.verifiedBalance ?? 0) : '＋'}</span>
          </summary>
          <div className="verified-balance-card">
            <div className="verified-balance-heading">
              <div><span>ÚLTIMO SALDO CONFIRMADO EN NU</span><strong>{selectedInvestmentRecord?.verifiedAt ? formatPreciseCurrency(selectedInvestmentRecord.verifiedBalance ?? 0) : 'Aún no sincronizado'}</strong></div>
            </div>
            <form className="verified-balance-form" onSubmit={saveVerifiedBalance}>
              <label>Saldo confirmado<input aria-label="Saldo confirmado en Nu" type="text" inputMode="decimal" autoComplete="off" required value={verifiedBalanceInput} onChange={(event) => setVerifiedBalanceInput(event.target.value)} placeholder="371.335,56" aria-describedby="verified-balance-format" /><small id="verified-balance-format">Formato COP: 371.335,56</small></label>
              <label>Rendimiento acumulado<input aria-label="Rendimiento acumulado que muestra Nu" type="text" inputMode="decimal" autoComplete="off" value={verifiedEarnedInput} onChange={(event) => setVerifiedEarnedInput(event.target.value)} placeholder="Opcional · Ej. 93.063,12" aria-describedby="verified-earned-hint" /><small id="verified-earned-hint">Lo que tu Cajita muestra como rendimiento acumulado. Si lo dejas vacío, la app lo estima con tus movimientos.</small></label>
              <label>Fecha y hora del saldo<input aria-label="Fecha y hora de corte del saldo" type="datetime-local" step="0.001" required value={verifiedAtInput} onChange={(event) => setVerifiedAtInput(event.target.value)} /></label>
              <button type="submit" className="button button-primary">Guardar saldo confirmado</button>
            </form>
          </div>
        </details>

        <div className="account-balance-breakdown" aria-label="Capital, rendimiento y saldo al corte">
          <div><span>TU CAPITAL</span><strong>{formatPreciseCurrency(selectedPerformance?.principal ?? investmentContributions)}</strong><small>{selectedInvestmentRecord?.verifiedAt ? 'Lo que tú pusiste · el resto es el rendimiento' : 'Lo que has aportado, según tus movimientos'}</small></div>
          <div><span>RENDIMIENTO ACUMULADO</span><strong>{formatPesos(selectedInvestmentRecord?.verifiedAt
            ? earnedForCut(selectedInvestmentRecord.verifiedBalance ?? 0, selectedPerformance?.principal ?? 0)
            : selectedPerformance?.earned ?? 0)}</strong><small>{selectedInvestmentRecord?.verifiedAt ? 'Tal como lo muestra tu Cajita en el corte' : 'Saldo actual menos aportes · crece con el tiempo'}</small></div>
          <div><span>SALDO ACTUAL</span><strong>{formatLiveCurrency(selectedPerformance?.currentValue ?? selectedInvestment.value)}</strong></div>
        </div>

        <section className="capital-evolution">
          <div className="performance-chart-heading">
            <div><span className="chart-overline">HISTORIAL DE LA CUENTA</span><h3>Evolución del capital</h3><span>{selectedInvestmentRecord?.verifiedAt ? 'Saldo confirmado y aportes registrados' : 'Saldo y aportes registrados'}</span></div>
            <div className="chart-current-balance"><small>SALDO AL FINAL DEL RANGO</small><strong>{formatLiveCurrency(balanceHistory.at(-1)?.total ?? selectedInvestment.value)}</strong></div>
          </div>
          <div className="chart-horizon-control" aria-label="Periodo de evolución del capital">
            <div className="chart-horizon-heading">
              <strong>Horizonte de esta gráfica</strong><span>No afecta la gráfica siguiente</span>
            </div>
            <div className="chart-horizon-options">
              {HORIZON_OPTIONS.map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  className={balanceChartHorizon === value ? 'chart-horizon-option selected' : 'chart-horizon-option'}
                  aria-pressed={balanceChartHorizon === value}
                  onClick={() => setBalanceChartHorizon(value)}
                >
                  {label}
                </button>
              ))}
            </div>
            {balanceChartHorizon === 'custom' && (
              <div className="custom-chart-range">
                <label>Desde<input aria-label="Desde evolución del capital" type="date" value={balanceCustomStart} max={formatLocalDate(now)} onChange={(event) => setBalanceCustomStart(event.target.value)} /></label>
                <span aria-hidden="true">→</span>
                <label>Hasta<input aria-label="Hasta evolución del capital" type="date" value={balanceCustomEnd} min={balanceCustomStart} max={formatLocalDate(now)} onChange={(event) => setBalanceCustomEnd(event.target.value)} /></label>
                {!balanceChartRange && <small role="alert">Elige fechas válidas para la evolución del capital.</small>}
              </div>
            )}
          </div>
          {balanceChartRange
            ? <InvestmentGrowthChart points={balanceHistory.map((point) => ({ label: point.label, value: point.total, timestamp: point.timestamp }))} />
            : <p className="capital-yield-empty">Corrige las fechas para ver este periodo.</p>}
        </section>

        <section className="capital-yield-panel" aria-label="Separación del capital aportado y el rendimiento">
          <div className="capital-yield-heading">
            <div><span className="section-kicker">DESGLOSE DEL SALDO</span><h3>Capital vs. rendimiento</h3></div>
          </div>
          <p className="capital-yield-explanation">{selectedInvestmentRecord?.verifiedAt ? 'Rendimiento previo estimado con EA; en el corte es la diferencia entre saldo confirmado y capital registrado.' : 'Rendimiento estimado con los aportes y la tasa EA registrada.'} Ambas líneas usan la misma escala COP para que la brecha represente la diferencia real.</p>
          <div className="chart-horizon-control" aria-label="Periodo de capital y rendimiento">
            <div className="chart-horizon-heading">
              <strong>Horizonte de esta gráfica</strong><span>No afecta la gráfica anterior</span>
            </div>
            <div className="chart-horizon-options">
              {HORIZON_OPTIONS.map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  className={breakdownChartHorizon === value ? 'chart-horizon-option selected' : 'chart-horizon-option'}
                  aria-pressed={breakdownChartHorizon === value}
                  onClick={() => setBreakdownChartHorizon(value)}
                >
                  {label}
                </button>
              ))}
            </div>
            {breakdownChartHorizon === 'custom' && (
              <div className="custom-chart-range">
                <label>Desde<input aria-label="Desde capital y rendimiento" type="date" value={breakdownCustomStart} max={formatLocalDate(now)} onChange={(event) => setBreakdownCustomStart(event.target.value)} /></label>
                <span aria-hidden="true">→</span>
                <label>Hasta<input aria-label="Hasta capital y rendimiento" type="date" value={breakdownCustomEnd} min={breakdownCustomStart} max={formatLocalDate(now)} onChange={(event) => setBreakdownCustomEnd(event.target.value)} /></label>
                {!breakdownChartRange && <small role="alert">Elige fechas válidas para capital y rendimiento.</small>}
              </div>
            )}
          </div>
          {breakdownChartRange
            ? <InvestmentCapitalYieldChart points={breakdownHistory} />
            : <p className="capital-yield-empty">Corrige las fechas para ver este periodo.</p>}
        </section>

        <section className="yield-outlook">
          <div className="yield-outlook-heading"><div><span className="section-kicker">SI SE MANTIENE LA TASA ACTUAL</span><h3>Proyección por plazo</h3></div><span>Ganancia estimada</span></div>
          <div className="yield-periods">
            {(selectedPerformance?.periods ?? []).map((period) => (
              <article key={period.label}><span>{period.label.replace('En ', '')}</span><strong>{formatPreciseCurrency(period.amount)}</strong><i aria-hidden="true" /></article>
            ))}
          </div>
        </section>

        <section className="daily-interest-panel">
          <div className="daily-interest-heading">
            <div><span className="section-kicker">REGISTRO DIARIO · ESTIMADO</span><h3>Interés ganado cada día</h3></div>
            <span>Las barras cerradas quedan guardadas y no se recalculan.</span>
          </div>
          <p className="daily-interest-note">Cada barra representa un día; este modo muestra los últimos 30 días disponibles (habrá menos si la cuenta es más reciente). Se guarda el cálculo de cada día y los días sin uso se completan al volver a abrir la app. La barra del corte puede cubrir solo el tiempo posterior a la confirmación. Es una estimación con la EA, no un abono oficial de Nu.</p>
          <div className="chart-horizon-control" aria-label="Periodo del gráfico de interés diario">
            <div className="chart-horizon-heading">
              <strong>Periodo de esta gráfica</strong><span>No afecta las otras gráficas</span>
            </div>
            <div className="chart-horizon-options">
              {([
                ['daily', '1 día · últimos 30'],
                ['7', '7 días'],
                ['30', '30 días'],
                ['90', '90 días'],
                ['180', '6 meses'],
                ['365', '1 año'],
                ['custom', 'Personalizado'],
              ] as const).map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  className={dailyInterestHorizon === value ? 'chart-horizon-option selected' : 'chart-horizon-option'}
                  aria-pressed={dailyInterestHorizon === value}
                  onClick={() => setDailyInterestHorizon(value)}
                >
                  {label}
                </button>
              ))}
            </div>
            {dailyInterestHorizon === 'custom' && (
              <div className="custom-chart-range">
                <label>Desde<input aria-label="Desde interés diario" type="date" value={dailyInterestCustomStart} max={formatLocalDate(now)} onChange={(event) => setDailyInterestCustomStart(event.target.value)} /></label>
                <span aria-hidden="true">→</span>
                <label>Hasta<input aria-label="Hasta interés diario" type="date" value={dailyInterestCustomEnd} min={dailyInterestCustomStart} max={formatLocalDate(now)} onChange={(event) => setDailyInterestCustomEnd(event.target.value)} /></label>
                {!dailyInterestRange && <small role="alert">Elige un rango diario válido que no supere hoy.</small>}
              </div>
            )}
          </div>
          {dailyInterestRange
            ? <DailyInterestChart
              snapshots={visibleDailyInterest}
              startDate={dailyInterestRange.startDate}
              endDate={dailyInterestRange.endDate}
            />
            : <p className="daily-interest-empty">Corrige las fechas para consultar el historial diario.</p>}
        </section>

        <section className="long-term-panel">
          <div className="long-term-heading">
            <div><span className="section-kicker">SI TODO SIGUE IGUAL</span><h3>Proyección a largo plazo</h3></div>
            <span>EA {selectedInvestment.annualYield}% · sin nuevos aportes</span>
          </div>
          <p className="long-term-note">Parte de un saldo estimado de {formatPreciseCurrency(longTermCurrentBalance)} y aplica interés compuesto con la tasa actual. Cada punto indica el saldo estimado de esta inversión a ese plazo.</p>
          <LongTermProjectionChart points={longTermProjection} currentBalance={longTermCurrentBalance} />
        </section>
      </section>

      <section className="panel detail-activity">
        <div className="section-heading"><div><span className="section-kicker">HISTORIAL DE LA CUENTA</span><h2>Actividad y aportes</h2></div><span className="section-count">{investmentMovements.length}</span></div>
        {investmentMovements.length ? (
          <div className="detail-movement-list">
            {investmentMovements.map((movement) => (
              <div className="detail-movement-row" key={movement.id}>
                <span className={`movement-icon ${movement.direction}`}>{movement.direction === 'income' ? '↙' : movement.direction === 'expense' || movement.direction === 'withdrawal' ? '↗' : '↔'}</span>
                <span className="detail-movement-copy"><strong>{movement.title}</strong><small>{movement.category} · {formatDate(movement.date)}{movement.time ? ` · ${movement.time}` : ''}</small></span>
                <strong className={signedFlowAmount(movement) < 0 ? 'movement-expense' : 'movement-income'}>{signedFlowAmount(movement) < 0 ? '−' : '+'}{formatCurrency(movement.amount)}</strong>
              </div>
            ))}
          </div>
        ) : (
          <div className="detail-empty"><span className="detail-empty-orbit">↗</span><strong>Esta cuenta empieza aquí</strong><p>Cuando importes un movimiento y lo asignes a esta cuenta, su actividad aparecerá organizada en este espacio.</p><button className="button button-primary" type="button" onClick={onOpenImport}>Importar movimientos <span>↑</span></button></div>
        )}
      </section>
      <button type="button" className="detail-remove" onClick={() => deleteInvestment(selectedInvestment.id)}>Eliminar esta cuenta</button>
    </section>
  )
}
