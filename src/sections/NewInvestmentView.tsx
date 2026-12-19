// Formulario de nueva inversión (extraído de src/App.tsx sin cambios de comportamiento).

import type { FormEvent } from 'react'
import type { Investment } from '../types'

interface InvestmentFormState {
  name: string
  institution: string
  type: string
  annualYield: string
  status: Investment['status']
  date: string
  openingTime: string
}

interface NewInvestmentViewProps {
  investmentForm: InvestmentFormState
  setInvestmentForm: (value: InvestmentFormState) => void
  addInvestment: (event: FormEvent<HTMLFormElement>) => void
}

export function NewInvestmentView({ investmentForm, setInvestmentForm, addInvestment }: NewInvestmentViewProps) {
  return (
    <section className="content-grid section-view registration-view">
      <article className="panel form-panel">
        <div className="section-heading">
          <div><span className="section-kicker">NUEVA INVERSIÓN</span><h2>Registrar inversión</h2><p className="registration-intro">Añade una cuenta o inversión para incluirla en tu portafolio activo.</p></div>
          <span className="form-plus">＋</span>
        </div>
        <div className="telemetry-note">
          <span aria-hidden="true">◷</span>
          <p>El seguimiento comienza en <strong>$0</strong>. El saldo se actualizará al importar y asignar los movimientos de esta inversión.</p>
        </div>
        <form className="data-form" onSubmit={addInvestment}>
          <label>Nombre<input required value={investmentForm.name} onChange={(event) => setInvestmentForm({ ...investmentForm, name: event.target.value })} placeholder="Ej. Cuenta de ahorros" /></label>
          <label>Entidad<input value={investmentForm.institution} onChange={(event) => setInvestmentForm({ ...investmentForm, institution: event.target.value })} placeholder="Banco o plataforma" /></label>
          <div className="form-row">
            <label>Tipo<select value={investmentForm.type} onChange={(event) => setInvestmentForm({ ...investmentForm, type: event.target.value })}><option>Inversión</option><option>Ahorro</option><option>Otro</option></select></label>
            <label>Estado<select value={investmentForm.status} onChange={(event) => setInvestmentForm({ ...investmentForm, status: event.target.value as Investment['status'] })}><option value="real">Dato real</option><option value="estimado">Estimado</option></select></label>
          </div>
          <label>Rendimiento anual estimado <span className="label-optional">(opcional)</span><div className="input-suffix"><input type="number" min="0" step="0.1" value={investmentForm.annualYield} onChange={(event) => setInvestmentForm({ ...investmentForm, annualYield: event.target.value })} placeholder="0" /><span>%</span></div></label>
          <div className="form-row">
            <label>Fecha de apertura<input required type="date" value={investmentForm.date} onChange={(event) => setInvestmentForm({ ...investmentForm, date: event.target.value })} /></label>
            <label>Hora de apertura<input required type="time" value={investmentForm.openingTime} onChange={(event) => setInvestmentForm({ ...investmentForm, openingTime: event.target.value })} /></label>
          </div>
          <button className="button button-primary" type="submit">Agregar cuenta <span>→</span></button>
        </form>
      </article>
    </section>
  )
}
