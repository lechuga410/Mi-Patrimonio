// Pestaña Trading: pinta la telemetría que sube el puente y el fondo para operar.
//
// Aquí no se puede operar: no hay órdenes, ni conexión al broker, ni botones que muevan el mercado.
// Solo se lee lo que MetaTrader ya registró y se mueve dinero ENTRE tus propias cuentas.

import { useEffect, useMemo, useState } from 'react'
import { formatCurrency, formatPreciseCurrency } from '../lib/format'
import { construirLotes, duracion, leerEstadoTrading, resumirLotes, type EstadoTrading } from '../lib/trading'
import type { Investment } from '../types'

interface TradingViewProps {
  investments: Investment[]
  fondo?: Investment
  onCrearFondo: () => void
  onAportarFondo: (monto: number, cuentaOrigen: string) => void
}

const fechaHora = new Intl.DateTimeFormat('es-CO', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })

export function TradingView({ investments, fondo, onCrearFondo, onAportarFondo }: TradingViewProps) {
  const [estado, setEstado] = useState<EstadoTrading | null>(null)
  const [cargando, setCargando] = useState(true)
  const [monto, setMonto] = useState('')
  const [origen, setOrigen] = useState('')

  useEffect(() => {
    let vivo = true
    leerEstadoTrading()
      .then((datos) => {
        if (vivo) setEstado(datos)
      })
      .finally(() => {
        if (vivo) setCargando(false)
      })
    return () => {
      vivo = false
    }
  }, [])

  const lotes = useMemo(() => construirLotes(estado?.deals ?? []), [estado])
  const resumen = useMemo(() => resumirLotes(lotes), [lotes])
  const cerrados = lotes.filter((lote) => lote.closedAt !== null)
  const cuenta = estado?.account ?? null
  const abiertas = estado?.positions ?? []
  const cuentasDisponibles = investments.filter((inversion) => inversion.id !== fondo?.id)

  const aportar = () => {
    const valor = Number(String(monto).replace(/\./g, '').replace(',', '.'))
    if (!Number.isFinite(valor) || valor <= 0) return
    onAportarFondo(valor, origen)
    setMonto('')
  }

  return (
    <section className="section-view trading-view">
      <header className="trading-head">
        <p className="section-kicker">TRADING</p>
        <h2>{cuenta ? `${cuenta.broker || 'MetaTrader 5'} · ${cuenta.login}` : 'MetaTrader 5'}</h2>
        <p className="trading-lead">
          Telemetría de tus operaciones en XAUUSD, leída de tu terminal. Esta página solo muestra: no puede abrir,
          cerrar ni modificar ninguna operación.
        </p>
      </header>

      {cargando && <p className="trading-empty">Leyendo la telemetría…</p>}

      {!cargando && !cuenta && (
        <p className="trading-empty">
          Todavía no hay datos de tu cuenta. Corre el puente en tu PC: <code>python scripts/trading-bridge.py</code>
        </p>
      )}

      {cuenta && (
        <>
          <div className="trading-cards">
            <article className="trading-card">
              <span className="trading-card-label">Cuenta</span>
              <strong className={`trading-badge ${cuenta.mode === 'demo' ? 'is-demo' : 'is-real'}`}>
                {cuenta.mode === 'demo' ? 'DEMO' : 'REAL'}
              </strong>
              <span className="trading-card-note">{cuenta.server}</span>
            </article>
            <article className="trading-card">
              <span className="trading-card-label">Balance</span>
              <strong className="trading-card-value">{formatCurrency(cuenta.balance)}</strong>
              <span className="trading-card-note">{cuenta.currency}</span>
            </article>
            <article className="trading-card">
              <span className="trading-card-label">Equity</span>
              <strong className="trading-card-value">{formatCurrency(cuenta.equity)}</strong>
              <span className="trading-card-note">
                {cuenta.equity - cuenta.balance >= 0 ? '+' : ''}
                {formatPreciseCurrency(cuenta.equity - cuenta.balance)} flotante
              </span>
            </article>
            <article className={`trading-card is-result ${resumen.neto > 0 ? 'is-win' : resumen.neto < 0 ? 'is-loss' : ''}`}>
              <span className="trading-card-label">Resultado cerrado</span>
              <strong className="trading-card-value">
                {resumen.neto > 0 ? '+' : ''}
                {formatCurrency(resumen.neto)}
              </strong>
              <span className="trading-card-note">
                {resumen.cerradas} operaciones · {Math.round(resumen.tasaAcierto)}% acierto
              </span>
            </article>
          </div>

          <article className="trading-block">
            <header className="trading-block-head">
              <h3>Fondo para el trading</h3>
              <p>La plata que sales del saldo principal y pones a operar. Se descuenta de la cuenta que elijas.</p>
            </header>

            {!fondo ? (
              <button type="button" className="button button-primary" onClick={onCrearFondo}>
                Crear el fondo para el trading
              </button>
            ) : (
              <>
                <div className="trading-fondo">
                  <div>
                    <span className="trading-card-label">En el fondo</span>
                    <strong className="trading-fondo-valor">{formatCurrency(fondo.value)}</strong>
                  </div>
                  <div>
                    <span className="trading-card-label">Balance del broker</span>
                    <strong className="trading-fondo-valor">{formatCurrency(cuenta.balance)}</strong>
                  </div>
                  <div>
                    <span className="trading-card-label">Ganado o perdido</span>
                    <strong className={`trading-fondo-valor ${cuenta.balance - fondo.value >= 0 ? 'is-win' : 'is-loss'}`}>
                      {cuenta.balance - fondo.value >= 0 ? '+' : ''}
                      {formatPreciseCurrency(cuenta.balance - fondo.value)}
                    </strong>
                  </div>
                </div>

                <div className="trading-aporte">
                  <label>
                    <span>Monto</span>
                    <input
                      inputMode="decimal"
                      placeholder="100"
                      value={monto}
                      onChange={(evento) => setMonto(evento.target.value)}
                    />
                  </label>
                  <label>
                    <span>Sale de</span>
                    <select value={origen} onChange={(evento) => setOrigen(evento.target.value)}>
                      <option value="">Elige la cuenta…</option>
                      {cuentasDisponibles.map((cuentaOrigen) => (
                        <option key={cuentaOrigen.id} value={cuentaOrigen.id}>
                          {cuentaOrigen.name} · {formatCurrency(cuentaOrigen.value)}
                        </option>
                      ))}
                    </select>
                  </label>
                  <button
                    type="button"
                    className="button button-primary"
                    disabled={!origen || !monto.trim()}
                    onClick={aportar}
                  >
                    Pasar al fondo
                  </button>
                </div>
                {!origen && <p className="trading-hint">Elige de dónde sale el dinero: el aporte se descuenta de esa cuenta.</p>}
              </>
            )}
          </article>

          <article className="trading-block">
            <header className="trading-block-head">
              <h3>Operaciones abiertas</h3>
              <p>{abiertas.length ? `${abiertas.length} lote(s) en el mercado ahora mismo.` : 'Sin operaciones abiertas.'}</p>
            </header>
            {abiertas.length > 0 && (
              <table className="trading-table">
                <thead>
                  <tr>
                    <th>Símbolo</th>
                    <th>Lado</th>
                    <th>Volumen</th>
                    <th>Entrada</th>
                    <th>Actual</th>
                    <th>Flotante</th>
                    <th>Abierta</th>
                  </tr>
                </thead>
                <tbody>
                  {abiertas.map((posicion) => (
                    <tr key={posicion.positionId}>
                      <td>{posicion.symbol}</td>
                      <td>
                        <span className={`trading-side is-${posicion.side}`}>{posicion.side === 'buy' ? 'compra' : 'venta'}</span>
                      </td>
                      <td>{posicion.volume.toFixed(2)}</td>
                      <td>{posicion.priceOpen.toFixed(2)}</td>
                      <td>{posicion.priceCurrent.toFixed(2)}</td>
                      <td className={posicion.profit >= 0 ? 'is-win' : 'is-loss'}>
                        {posicion.profit >= 0 ? '+' : ''}
                        {formatPreciseCurrency(posicion.profit)}
                      </td>
                      <td>{posicion.openedAt ? fechaHora.format(new Date(posicion.openedAt)) : '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </article>

          <article className="trading-block">
            <header className="trading-block-head">
              <h3>Historial de operaciones</h3>
              <p>
                {resumen.cerradas
                  ? `${resumen.ganadas} ganadas · ${resumen.perdidas} perdidas · ${resumen.sinCambios} sin cambios`
                  : 'Todavía no hay operaciones cerradas.'}
              </p>
            </header>

            {cerrados.length > 0 ? (
              <table className="trading-table">
                <thead>
                  <tr>
                    <th>Cierre</th>
                    <th>Símbolo</th>
                    <th>Lado</th>
                    <th>Volumen</th>
                    <th>Entrada</th>
                    <th>Salida</th>
                    <th>Duración</th>
                    <th>Resultado</th>
                  </tr>
                </thead>
                <tbody>
                  {cerrados.map((lote) => (
                    <tr key={lote.positionId}>
                      <td>{lote.closedAt ? fechaHora.format(new Date(lote.closedAt)) : '—'}</td>
                      <td>{lote.symbol}</td>
                      <td>
                        <span className={`trading-side is-${lote.side}`}>{lote.side === 'buy' ? 'compra' : 'venta'}</span>
                      </td>
                      <td>{lote.closedVolume.toFixed(2)}</td>
                      <td>{lote.entryPrice?.toFixed(2) ?? '—'}</td>
                      <td>{lote.exitPrice?.toFixed(2) ?? '—'}</td>
                      <td>{duracion(lote.minutos)}</td>
                      <td>
                        <span className={`trading-result is-${lote.result.replace(' ', '-')}`}>
                          {lote.net > 0 ? '+' : ''}
                          {formatPreciseCurrency(lote.net)}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <p className="trading-empty">
                Cuando cierres tu primera operación aparecerá aquí, con su resultado y cuánto duró.
              </p>
            )}
          </article>
        </>
      )}
    </section>
  )
}
