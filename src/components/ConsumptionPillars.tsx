import { useEffect, useState } from 'react'
import type { CSSProperties } from 'react'
import { parseCopAmount } from '../lib/currencyInput'
import { queueRemoteSave } from '../lib/remoteState'

interface ConsumptionPillarsProps {
  monthlyIncome: number
}

interface Pillar {
  id: string
  name: string
  amount: number
  accent: string
}

// Provisional: la parte lógica la definimos después (por ahora el valor se guarda tal cual).
const STORAGE_KEY = 'rastreo-patrimonial-consumption-pillars-v1'

const DEFAULT_PILLARS: Pillar[] = [
  { id: 'arriendo', name: 'Arriendo', amount: 1500000, accent: '#f0b45a' },
  { id: 'comida', name: 'Comida', amount: 900000, accent: '#7fd08a' },
  { id: 'servicios', name: 'Servicios', amount: 450000, accent: '#5fc7e8' },
  { id: 'transporte', name: 'Transporte', amount: 0, accent: '#a98bf5' },
]

const currency = (amount: number) =>
  new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 }).format(amount)

const plain = (amount: number) => new Intl.NumberFormat('es-CO', { maximumFractionDigits: 0 }).format(amount)

function loadPillars(): Pillar[] {
  try {
    const raw = JSON.parse(globalThis.localStorage?.getItem(STORAGE_KEY) ?? 'null') as { id?: string; amount?: number }[] | null
    if (!Array.isArray(raw)) return DEFAULT_PILLARS
    return DEFAULT_PILLARS.map((base, index) => {
      const stored = raw.find((item) => item?.id === base.id) ?? raw[index]
      const amount = Number(stored?.amount)
      return { ...base, amount: Number.isFinite(amount) && amount >= 0 ? amount : base.amount }
    })
  } catch {
    return DEFAULT_PILLARS
  }
}

function PillarAmountInput({ value, onChange, label }: { value: number; onChange: (amount: number) => void; label: string }) {
  const [text, setText] = useState<string | undefined>()
  return (
    <input
      className="pillar-input"
      aria-label={label}
      inputMode="decimal"
      placeholder="0"
      value={text ?? (value > 0 ? plain(value) : '')}
      onFocus={(event) => { setText(String(value || '')); event.currentTarget.select() }}
      onChange={(event) => {
        setText(event.target.value)
        const parsed = parseCopAmount(event.target.value)
        if (parsed !== undefined) onChange(parsed)
      }}
      onBlur={() => setText(undefined)}
      onKeyDown={(event) => { if (event.key === 'Enter') event.currentTarget.blur() }}
    />
  )
}

export function ConsumptionPillars({ monthlyIncome }: ConsumptionPillarsProps) {
  const [pillars, setPillars] = useState<Pillar[]>(loadPillars)

  useEffect(() => {
    const plain = pillars.map(({ id, amount }) => ({ id, amount }))
    try {
      globalThis.localStorage?.setItem(STORAGE_KEY, JSON.stringify(plain))
    } catch {
      // sin almacenamiento: la vista sigue funcionando
    }
    queueRemoteSave({ pillars: plain })
  }, [pillars])

  const income = monthlyIncome > 0 ? monthlyIncome : 0
  const total = pillars.reduce((sum, pillar) => sum + pillar.amount, 0)
  const absorbed = income > 0 ? (total / income) * 100 : 0
  const remaining = income - total
  const litCount = pillars.filter((pillar) => pillar.amount > 0).length

  const updateAmount = (id: string, amount: number) =>
    setPillars((current) => current.map((pillar) => (pillar.id === id ? { ...pillar, amount } : pillar)))

  return (
    <section className="panel consumption-pillars" aria-label="Pilares del consumo">
      <header className="pillars-head">
        <div>
          <span className="section-kicker">ESTRUCTURA DEL MES</span>
          <h2>Pilares del consumo</h2>
          <p>Cada pilar absorbe una parte de tu sueldo del mes y se enciende con lo que le entra. Pasa el cursor sobre un pilar para ver cuánto cuesta mantenerlo encendido.</p>
        </div>
        <div className="pillars-source">
          <span>INGRESOS DEL MES</span>
          <strong>{income > 0 ? currency(income) : 'Escribe tu sueldo'}</strong>
          <div className="pillars-bar" role="img" aria-label={`Los pilares absorben ${Math.round(absorbed)} por ciento de tus ingresos`}>
            <span style={{ width: `${Math.min(Math.max(absorbed, 0), 100)}%` }} />
          </div>
          <small>
            {litCount} de {pillars.length} pilares encendidos · absorben el {Math.round(absorbed)} %
            {remaining >= 0 ? ` · quedan ${currency(remaining)}` : ` · exceden ${currency(Math.abs(remaining))}`}
          </small>
        </div>
      </header>

      <div className="pillars-stage">
        <div className="pillars-beam" aria-hidden="true"><span /></div>
        <div className="pillars-row">
          {pillars.map((pillar) => {
            const share = income > 0 ? (pillar.amount / income) * 100 : 0
            const fill = Math.min(Math.max(share, 0), 100)
            const workDays = income > 0 ? pillar.amount / (income / 30) : 0
            const off = pillar.amount <= 0
            return (
              <article
                key={pillar.id}
                className={`pillar${off ? ' is-off' : ''}`}
                style={{ '--accent': pillar.accent, '--fill': `${fill}%` } as CSSProperties}
                tabIndex={0}
                aria-label={`${pillar.name}: ${off ? 'apagado, sin gasto asignado' : `${currency(pillar.amount)} al mes, ${Math.round(share)} por ciento de tu sueldo`}`}
              >
                <span className="pillar-current" aria-hidden="true" />
                <header className="pillar-head">
                  <h3>{pillar.name}</h3>
                  <span className="pillar-state">{off ? 'APAGADO' : 'ENCENDIDO'}</span>
                </header>

                <div className="pillar-tube">
                  <div className="pillar-liquid" aria-hidden="true">
                    <span className="pillar-surface" />
                    <span className="pillar-bubble" style={{ '--delay': '0s', '--dur': '4.2s', '--size': '5px' } as CSSProperties} />
                    <span className="pillar-bubble" style={{ '--delay': '1.4s', '--dur': '5.1s', '--size': '7px' } as CSSProperties} />
                    <span className="pillar-bubble" style={{ '--delay': '2.6s', '--dur': '3.8s', '--size': '4px' } as CSSProperties} />
                  </div>
                  <span className="pillar-glow" aria-hidden="true" />
                  {off && <span className="pillar-off-mark" aria-hidden="true" />}
                </div>

                <label className="pillar-foot">
                  <span className="pillar-foot-label">Gasto del mes</span>
                  <PillarAmountInput label={`Gasto mensual en ${pillar.name}`} value={pillar.amount} onChange={(amount) => updateAmount(pillar.id, amount)} />
                  <span className="pillar-share">{off ? 'sin consumo' : `${Math.round(share)} % del sueldo`}</span>
                </label>

                <div className="pillar-hover" aria-hidden="true">
                  <span className="pillar-hover-title">Mantenerlo encendido cuesta</span>
                  <strong>{currency(pillar.amount)}<em> /mes</em></strong>
                  <span>{Math.round(share)} % de tus ingresos del mes</span>
                  <span>{workDays < 1 ? 'menos de un día' : `${plain(workDays)} días`} de trabajo</span>
                  {!off && <span className="pillar-hover-note">Consume {currency(pillar.amount)} de tu combustible mensual</span>}
                </div>
              </article>
            )
          })}
        </div>
        <div className="pillars-plinth" aria-hidden="true" />
      </div>
    </section>
  )
}
