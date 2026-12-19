// Vista de movimientos (extraído de src/App.tsx sin cambios de comportamiento).

import type { FormEvent } from 'react'
import { formatCurrency, formatDate } from '../lib/format'
import { AVAILABLE_ACCOUNT_ID, WITHDRAWAL_RECEIVED_CATEGORY, isAvailableAccount } from '../lib/investmentFlows'
import type { Investment, Movement } from '../types'

type HistoryFilter = 'all' | 'income' | 'expense'

interface MovementFormState {
  title: string
  amount: string
  category: string
  incomeActivity: string
  direction: Movement['direction']
  investmentId: string
  destinationInvestmentId: string
  sourceInvestmentId: string
  date: string
  time: string
}

interface MovementsViewProps {
  movementForm: MovementFormState
  setMovementForm: (value: MovementFormState) => void
  addMovement: (event: FormEvent<HTMLFormElement>) => void
  deleteMovement: (movement: Movement) => void
  movements: Movement[]
  investments: Investment[]
  currentInvestments: Investment[]
  filteredMovements: Movement[]
  historyFilter: HistoryFilter
  setHistoryFilter: (value: HistoryFilter) => void
  incomeActivities: string[]
}

export function MovementsView({
  movementForm,
  setMovementForm,
  addMovement,
  deleteMovement,
  movements,
  investments,
  currentInvestments,
  filteredMovements,
  historyFilter,
  setHistoryFilter,
  incomeActivities,
}: MovementsViewProps) {
  return (
    <section className="content-grid movement-grid section-view">
      <article className="panel form-panel">
        <div className="section-heading"><div><span className="section-kicker">FLUJO DE CAJA</span><h2>Registrar movimiento</h2></div><span className="form-plus">↕</span></div>
        <form className="data-form" onSubmit={addMovement}>
          <label>Descripción<input required value={movementForm.title} onChange={(event) => setMovementForm({ ...movementForm, title: event.target.value })} placeholder={movementForm.direction === 'income' ? 'Ej. Nómina de septiembre' : 'Ej. Pago de servicios'} /></label>
          <div className="form-row">
            <label>Monto<input required inputMode="decimal" pattern="[0-9.,\s$]*" title="Ej. 3.209,78" value={movementForm.amount} onChange={(event) => setMovementForm({ ...movementForm, amount: event.target.value })} placeholder="0" /></label>
            <label>Tipo<select value={movementForm.direction} onChange={(event) => {
              const direction = event.target.value as Movement['direction']
              const possibleAccounts = currentInvestments.filter((investment) => !isAvailableAccount(investment))
              // Con una sola cuenta posible el aporte se asume a esa cuenta (evita guardar sin efecto).
              const defaultAccountId = direction === 'transfer' && possibleAccounts.length === 1 ? possibleAccounts[0].id : ''
              setMovementForm({ ...movementForm, direction, investmentId: defaultAccountId, destinationInvestmentId: '', sourceInvestmentId: '' })
            }}><option value="income">Ingreso</option><option value="expense">Gasto</option>                <option value="transfer">Aporte a una cuenta</option><option value="withdrawal">Retiro de inversión</option></select></label>
          </div>
                          {movementForm.direction === 'withdrawal' && <div className="form-row">
                            <label>Retirar de<select required value={movementForm.investmentId} onChange={(event) => setMovementForm({ ...movementForm, investmentId: event.target.value })}><option value="">Selecciona una inversión</option>{currentInvestments.filter((investment) => investment.type !== 'Disponible').map((investment) => <option key={investment.id} value={investment.id}>{investment.name} · {formatCurrency(investment.value)}</option>)}</select></label>
                            <label>Llega a<select value={movementForm.destinationInvestmentId} onChange={(event) => setMovementForm({ ...movementForm, destinationInvestmentId: event.target.value })}><option value="">No sumar a dinero disponible</option>{!currentInvestments.some((investment) => investment.type === 'Disponible') && <option value={AVAILABLE_ACCOUNT_ID}>Dinero disponible (cuenta de ahorros) · nueva</option>}{currentInvestments.filter((investment) => investment.type === 'Disponible').map((investment) => <option key={investment.id} value={investment.id}>{investment.name} · {formatCurrency(investment.value)}</option>)}</select></label>
                          </div>}
                          {movementForm.direction === 'expense' && <label>Pagado desde (opcional)<select value={movementForm.investmentId} onChange={(event) => setMovementForm({ ...movementForm, investmentId: event.target.value })}><option value="">No descontar de cuentas</option>{!currentInvestments.some((investment) => investment.type === 'Disponible') && <option value={AVAILABLE_ACCOUNT_ID}>Dinero disponible (cuenta de ahorros) · nueva</option>}{currentInvestments.map((investment) => <option key={investment.id} value={investment.id}>{investment.name} · {formatCurrency(investment.value)}</option>)}</select></label>}
                          {movementForm.direction === 'transfer' && (
            <label>Entra a (opcional)<select value={movementForm.investmentId} onChange={(event) => setMovementForm({ ...movementForm, investmentId: event.target.value })}><option value="">No sumar a inversiones</option>{currentInvestments.filter((investment) => !isAvailableAccount(investment)).map((investment) => <option key={investment.id} value={investment.id}>{investment.name} · {formatCurrency(investment.value)}</option>)}</select>
              {!movementForm.investmentId && <span className="review-hint review-hint-warning">Sin cuenta asignada, este aporte no cambia ningún saldo.</span>}
            </label>
          )}
          {movementForm.direction === 'transfer' && (
            <label>Sale de (opcional)<select value={movementForm.sourceInvestmentId} onChange={(event) => setMovementForm({ ...movementForm, sourceInvestmentId: event.target.value })}><option value="">Dinero nuevo (no resta de cuentas)</option>{currentInvestments.filter(isAvailableAccount).map((investment) => <option key={investment.id} value={investment.id}>{investment.name} · {formatCurrency(investment.value)}</option>)}</select>
              {movementForm.sourceInvestmentId
                ? <span className="review-hint">Mueve dinero tuyo: resta de esa cuenta y lo suma al destino. El total no cambia.</span>
                : <span className="review-hint">Si el dinero ya estaba en una de tus cuentas, elígela aquí para moverlo en vez de sumarlo.</span>}
            </label>
          )}
          {movementForm.direction === 'income' && <label>Llega a<select value={movementForm.investmentId} onChange={(event) => setMovementForm({ ...movementForm, investmentId: event.target.value })}><option value="">Dinero disponible (por defecto)</option><option value="none">No sumar a cuentas</option>{currentInvestments.filter((investment) => investment.type !== 'Disponible').map((investment) => <option key={investment.id} value={investment.id}>{investment.name} · {formatCurrency(investment.value)}</option>)}</select></label>}
          {movementForm.direction === 'income' && <label>Actividad que genera el ingreso<input required value={movementForm.incomeActivity} onChange={(event) => setMovementForm({ ...movementForm, incomeActivity: event.target.value })} list="income-activities" placeholder="Ej. Empleo" /><datalist id="income-activities">{incomeActivities.map((activity) => <option key={activity} value={activity} />)}</datalist></label>}
          <div className="form-row">
            <label>Categoría<input value={movementForm.category} onChange={(event) => setMovementForm({ ...movementForm, category: event.target.value })} placeholder="Ej. Vivienda" /></label>
            <label>Fecha<input required type="date" value={movementForm.date} onChange={(event) => setMovementForm({ ...movementForm, date: event.target.value })} /></label>
            <label>Hora <span className="label-optional">(opcional)</span><input type="time" value={movementForm.time} onChange={(event) => setMovementForm({ ...movementForm, time: event.target.value })} /></label>
          </div>
          <button className="button button-primary" type="submit">Guardar movimiento <span>→</span></button>
        </form>
      </article>

      <article className="panel list-panel" aria-label="Historial de movimientos">
        <div className="section-heading">
          <div><span className="section-kicker">ACTIVIDAD</span><h2>Movimientos</h2></div>
          <div className="filter-switch">
            {(['all', 'income', 'expense'] as const).map((filter) => <button key={filter} type="button" className={historyFilter === filter ? 'filter-option selected' : 'filter-option'} onClick={() => setHistoryFilter(filter)}>{filter === 'all' ? 'Todos' : filter === 'income' ? 'Ingresos' : 'Gastos'}</button>)}
          </div>
        </div>
        {filteredMovements.length ? (
          <div className="movement-list">
            {filteredMovements.map((movement) => {
              const relatedMovement = movements.find((item) =>
                item.id === movement.relatedMovementId || item.relatedMovementId === movement.id,
              )
              return (
                <div className="movement-row" key={movement.id}>
                  <span className={`movement-icon ${movement.direction}`}>{movement.direction === 'income' ? '↙' : movement.direction === 'expense' || movement.direction === 'withdrawal' ? '↗' : '↔'}</span>
                  <div className="movement-details"><strong>{movement.title}</strong><span>{movement.category}{movement.direction === 'income' ? ` · Actividad: ${movement.incomeActivity?.trim() || 'Empleo'}` : ''} · {formatDate(movement.date)}{movement.time ? ` · ${movement.time}` : ''}{movement.account ? ` · ${movement.account}` : ''}{movement.investmentId ? ` · ${movement.direction === 'withdrawal' ? 'Retiro de' : movement.direction === 'expense' ? 'Pagado desde' : movement.category === WITHDRAWAL_RECEIVED_CATEGORY ? 'Recibido en' : 'Aporte a'} ${investments.find((item) => item.id === movement.investmentId)?.name ?? 'inversión'}` : ''}{relatedMovement ? ` · Vinculado con ${relatedMovement.title}` : ''}</span></div>
                  <strong className={movement.direction === 'income' ? 'movement-income' : movement.direction === 'expense' ? 'movement-expense' : 'movement-transfer'}>{movement.direction === 'income' ? '+' : movement.direction === 'expense' ? '−' : movement.direction === 'withdrawal' ? '⇄' : '↔'}{formatCurrency(movement.amount)}</strong>
                  <button type="button" className="delete-button" aria-label={`Eliminar movimiento ${movement.title}`} onClick={() => deleteMovement(movement)}>×</button>
                </div>
              )
            })}
          </div>
        ) : (
          <div className="empty-list"><span>02</span><div><strong>{movements.length ? 'No hay resultados' : 'Todavía no hay actividad'}</strong><p>{movements.length ? 'Prueba otro filtro.' : 'Tus ingresos y gastos registrados aparecerán en esta lista.'}</p></div></div>
        )}
      </article>
    </section>
  )
}
