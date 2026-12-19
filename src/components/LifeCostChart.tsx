import { useEffect, useMemo, useState } from 'react'
import type { Investment } from '../types'
import { parseCopAmount } from '../lib/currencyInput'

interface LifeCostChartProps {
  investments: Investment[]
  totalPatrimony: number
  monthlyYield: number
  incomeSuggestion?: number
}

interface WorkProfile {
  monthlyIncome: number
  hoursPerDay: number
  daysPerWeek: number
}

const STORAGE_KEY = 'rastreo-patrimonial-work-profile-v1'
const DEFAULT_PROFILE: WorkProfile = { monthlyIncome: 2_000_000, hoursPerDay: 10, daysPerWeek: 5 }
const WEEKS_PER_YEAR = 52
const MAX_ROWS = 40

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max)

function defaultProfile(incomeSuggestion?: number): WorkProfile {
  return incomeSuggestion && Number.isFinite(incomeSuggestion) && incomeSuggestion > 0
    ? { ...DEFAULT_PROFILE, monthlyIncome: Math.round(incomeSuggestion) }
    : DEFAULT_PROFILE
}

function loadProfile(fallback: WorkProfile): WorkProfile {
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null') as Partial<WorkProfile> | null
    if (!raw) return fallback
    return {
      monthlyIncome: Number.isFinite(raw.monthlyIncome) && raw.monthlyIncome! > 0 ? raw.monthlyIncome! : fallback.monthlyIncome,
      hoursPerDay: clamp(Number(raw.hoursPerDay) || DEFAULT_PROFILE.hoursPerDay, 1, 24),
      daysPerWeek: clamp(Math.round(Number(raw.daysPerWeek)) || DEFAULT_PROFILE.daysPerWeek, 1, 7),
    }
  } catch {
    return fallback
  }
}

const currency = (amount: number) =>
  new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 }).format(amount)

const number = (value: number, digits = 0) =>
  new Intl.NumberFormat('es-CO', { maximumFractionDigits: digits }).format(value)

const plural = (count: number, one: string, many: string) => `${number(count)} ${count === 1 ? one : many}`

function InlineNumber({ value, onCommit, format, parse, width, label, suffix }: {
  value: number
  onCommit: (next: number) => void
  format: (value: number) => string
  parse: (text: string) => number | undefined
  width: number
  label: string
  suffix?: string
}) {
  const [text, setText] = useState<string | undefined>()
  return (
    <span className="life-field">
      <input
        aria-label={label}
        inputMode="decimal"
        style={{ width: `${width}ch` }}
        value={text ?? format(value)}
        onFocus={(event) => { setText(String(value)); event.currentTarget.select() }}
        onChange={(event) => {
          setText(event.target.value)
          const parsed = parse(event.target.value)
          if (parsed !== undefined) onCommit(parsed)
        }}
        onBlur={() => setText(undefined)}
        onKeyDown={(event) => { if (event.key === 'Enter') event.currentTarget.blur() }}
      />
      {suffix && <em>{suffix}</em>}
    </span>
  )
}

export function LifeCostChart({ investments, totalPatrimony, monthlyYield, incomeSuggestion }: LifeCostChartProps) {
  const [profile, setProfile] = useState<WorkProfile>(() => loadProfile(defaultProfile(incomeSuggestion)))

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(profile))
  }, [profile])

  const model = useMemo(() => {
    const hoursPerWeek = profile.hoursPerDay * profile.daysPerWeek
    const hoursPerMonth = (hoursPerWeek * WEEKS_PER_YEAR) / 12
    const hourly = profile.monthlyIncome / hoursPerMonth
    const lifeHours = totalPatrimony / hourly
    const workDays = lifeHours / profile.hoursPerDay
    const workWeeks = lifeHours / hoursPerWeek
    const workMonths = totalPatrimony / profile.monthlyIncome
    const years = Math.floor(workMonths / 12)
    const months = Math.floor(workMonths - years * 12)
    const coverage = clamp(monthlyYield / profile.monthlyIncome, 0, 1)
    const accounts = investments
      .filter((investment) => investment.value > 0)
      .map((investment) => ({
        id: investment.id,
        name: investment.name,
        accent: investment.accent || '#d9a441',
        hours: investment.value / hourly,
        days: investment.value / hourly / profile.hoursPerDay,
        share: totalPatrimony > 0 ? investment.value / totalPatrimony : 0,
      }))
      .sort((a, b) => b.hours - a.hours)
    return { hoursPerWeek, hourly, lifeHours, workDays, workWeeks, workMonths, years, months, coverage, accounts }
  }, [profile, totalPatrimony, monthlyYield, investments])

  const totalRows = Math.max(Math.ceil(model.workWeeks / WEEKS_PER_YEAR), 1)
  const rows = Math.min(totalRows, MAX_ROWS)
  const weekCells = useMemo(() => {
    const cells: number[] = []
    for (let index = 0; index < rows * WEEKS_PER_YEAR; index += 1) {
      cells.push(clamp(model.workWeeks - index, 0, 1))
    }
    return cells
  }, [model.workWeeks, rows])

  const coveredHours = model.coverage * profile.hoursPerDay
  const hourSlots = Array.from({ length: Math.ceil(profile.hoursPerDay) }, (_, index) => clamp(coveredHours - index, 0, 1))
  const freedHoursMonth = monthlyYield / model.hourly

  const update = (patch: Partial<WorkProfile>) => setProfile((current) => ({ ...current, ...patch }))

  return (
    <section className="panel life-panel" aria-label="El costo real de tu ahorro en tiempo de vida">
      <div className="life-sky" aria-hidden="true" />
      <header className="life-head">
        <div>
          <span className="section-kicker">EL COSTO REAL</span>
          <h2>Lo que te costó ahorrar</h2>
          <p>Cada peso que hoy trabaja por ti salió primero de tus horas. Esto es lo que entregaste para construirlo.</p>
        </div>
        <div className="life-profile" aria-label="Tu perfil de trabajo">
          <span>Ganas</span>
          <InlineNumber label="Ingreso mensual" value={profile.monthlyIncome} width={11} format={currency} parse={(text) => { const parsed = parseCopAmount(text); return parsed && parsed > 0 ? parsed : undefined }} onCommit={(next) => update({ monthlyIncome: next })} suffix="/mes" />
          <span>trabajando</span>
          <InlineNumber label="Horas por día" value={profile.hoursPerDay} width={3} format={(value) => number(value, 1)} parse={(text) => { const parsed = Number(text.replace(',', '.')); return Number.isFinite(parsed) && parsed >= 1 && parsed <= 24 ? parsed : undefined }} onCommit={(next) => update({ hoursPerDay: next })} suffix="h/día" />
          <InlineNumber label="Días por semana" value={profile.daysPerWeek} width={2} format={(value) => String(value)} parse={(text) => { const parsed = Math.round(Number(text)); return Number.isFinite(parsed) && parsed >= 1 && parsed <= 7 ? parsed : undefined }} onCommit={(next) => update({ daysPerWeek: next })} suffix="días/sem" />
        </div>
      </header>

      <div className="life-hero">
        <div className="life-hours">
          <span>TU AHORRO EQUIVALE A</span>
          <strong>{number(model.lifeHours)}<small>horas de tu vida · {number(model.workDays)} días de trabajo</small></strong>
          <p>
            Tu hora vale <b>{currency(model.hourly)}</b>. Para juntar {currency(totalPatrimony)} trabajaste el equivalente a{' '}
            <b>{model.years > 0 ? `${plural(model.years, 'año', 'años')} y ${plural(model.months, 'mes', 'meses')}` : plural(Math.round(model.workMonths * 10) / 10, 'mes', 'meses')}</b>{' '}
            de jornadas completas, sin un solo día libre.
          </p>
        </div>
        <dl className="life-equivalences">
          <div><dt>Días de trabajo ({number(profile.hoursPerDay, 1)} h)</dt><dd>{number(model.workDays)}</dd></div>
          <div><dt>Días de vida (24 h)</dt><dd>{number(model.lifeHours / 24, 1)}</dd></div>
          <div><dt>Semanas laborales</dt><dd>{number(model.workWeeks, 1)}</dd></div>
          <div><dt>Meses de sueldo</dt><dd>{number(model.workMonths, 1)}</dd></div>
        </dl>
      </div>

      <div className="life-mosaic-wrap">
        <div className="life-mosaic-title">
          <strong>Tu línea de vida laboral</strong>
          <span>Cada fila es un año de trabajo · cada cuadro, una semana de {number(model.hoursPerWeek, 1)} h</span>
        </div>
        <div className="life-mosaic" style={{ gridTemplateColumns: `repeat(${WEEKS_PER_YEAR}, minmax(0, 1fr))` }} role="img" aria-label={`${number(model.workWeeks, 1)} semanas de trabajo`}>
          {weekCells.map((fill, index) => (
            <i
              key={index}
              className={fill >= 1 ? 'week full' : fill > 0 ? 'week partial' : 'week'}
              style={{ ...(fill > 0 ? { animationDelay: `${Math.min(index * 6, 1400)}ms` } : {}), ...(fill > 0 && fill < 1 ? { '--fill': `${fill * 100}%` } as React.CSSProperties : {}) }}
            />
          ))}
        </div>
        <div className="life-mosaic-legend">
          <span><i className="week full" /> Semana ya trabajada y convertida en capital</span>
          <span><i className="week" /> Semana aún por delante</span>
          {totalRows > MAX_ROWS && <span>Se muestran los primeros {MAX_ROWS} años</span>}
        </div>
      </div>

      <div className="life-columns">
        <div className="life-accounts">
          <strong className="life-sub">¿En qué se convirtieron tus horas?</strong>
          {model.accounts.length ? model.accounts.map((account) => (
            <div className="life-account" key={account.id}>
              <div><span>{account.name}</span><b>{number(account.days, 1)} jornadas · {number(account.hours)} h</b></div>
              <div className="life-bar"><span style={{ width: `${Math.max(account.share * 100, 1.5)}%`, background: account.accent }} /></div>
            </div>
          )) : <p className="life-empty">Cuando registres cuentas verás cuántas horas de vida hay detrás de cada una.</p>}
        </div>

        <div className="life-relief">
          <strong className="life-sub">Relevo de guardia</strong>
          <p>Tus inversiones ya trabajan por ti. De cada jornada de {number(profile.hoursPerDay, 1)} h, ellas cubren:</p>
          <div className="life-hour-slots" role="img" aria-label={`${number(coveredHours, 2)} horas cubiertas por tus inversiones`}>
            {hourSlots.map((fill, index) => (
              <i key={index} style={{ '--fill': `${fill * 100}%` } as React.CSSProperties} />
            ))}
          </div>
          <div className="life-relief-stats">
            <div><strong>{number(coveredHours, 2)} h</strong><span>al día trabajando por ti</span></div>
            <div><strong>{number(freedHoursMonth, 1)} h</strong><span>de vida recuperadas cada mes</span></div>
            <div><strong>{number(model.coverage * 100, 1)}%</strong><span>de tu sueldo ya es renta</span></div>
          </div>
        </div>
      </div>
    </section>
  )
}
