// Puente de telemetría de trading.
//
//   GET  /api/trading   -> cuenta, posiciones abiertas y deals guardados (lo pinta la app)
//   POST /api/trading   -> el puente local (scripts/trading-bridge.py) sube la foto de MetaTrader
//
// Solo lectura de verdad: este endpoint NO habla con ningún broker, no tiene credenciales de
// trading y no puede enviar órdenes. Solo guarda lo que el script de tu PC ya leyó.
//
// El POST exige el token de ingesta en la cabecera `x-ingest-token`. Se compara contra
// TRADING_INGEST_TOKEN (entorno) o, si no está, contra el que vive en la tabla trading_config
// (que solo ve la service_role). El GET es público, igual que /api/state.

import { createClient } from '@supabase/supabase-js'

const VOID = '00000000-0000-4000-8000-000000000000'
const OWNER = process.env.APP_OWNER_ID || VOID

const supabase = process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_KEY
  ? createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_KEY, { auth: { persistSession: false } })
  : null

const num = (value, fallback = 0) => (Number.isFinite(Number(value)) ? Number(value) : fallback)
const text = (value) => (value === undefined || value === null || value === '' ? null : String(value))
const now = () => new Date().toISOString()
const toIso = (value) => {
  if (!value) return null
  const date = new Date(value)
  return Number.isFinite(date.getTime()) ? date.toISOString() : null
}

const accountOut = (row) => ({
  login: row.login,
  server: row.server,
  broker: row.broker ?? '',
  currency: row.currency ?? 'USD',
  leverage: num(row.leverage),
  mode: row.account_mode ?? 'demo',
  balance: num(row.balance),
  equity: num(row.equity),
  marginFree: num(row.margin_free),
  openPositions: num(row.open_positions),
  updatedAt: row.updated_at,
})

const positionOut = (row) => ({
  positionId: Number(row.position_id),
  symbol: row.symbol,
  side: row.side,
  volume: num(row.volume),
  priceOpen: num(row.price_open),
  priceCurrent: num(row.price_current),
  profit: num(row.profit),
  swap: num(row.swap),
  openedAt: row.opened_at,
})

const dealOut = (row) => ({
  ticket: Number(row.ticket),
  positionId: Number(row.position_id),
  symbol: row.symbol,
  type: row.deal_type,
  entry: row.entry,
  volume: num(row.volume),
  price: num(row.price),
  profit: num(row.profit),
  commission: num(row.commission),
  swap: num(row.swap),
  fee: num(row.fee),
  time: row.deal_time,
  comment: row.comment ?? '',
})

async function readAll() {
  const [account, positions, deals] = await Promise.all([
    supabase.from('trading_accounts').select('*').eq('user_id', OWNER).order('updated_at', { ascending: false }).limit(1),
    supabase.from('trading_positions').select('*').eq('user_id', OWNER).order('opened_at', { ascending: false }),
    supabase.from('trading_deals').select('*').eq('user_id', OWNER).order('deal_time', { ascending: false }).limit(2000),
  ])
  const failed = [account, positions, deals].find((result) => result.error)
  if (failed) throw new Error(failed.error.message)
  return {
    account: account.data && account.data.length ? accountOut(account.data[0]) : null,
    positions: (positions.data ?? []).map(positionOut),
    deals: (deals.data ?? []).map(dealOut),
  }
}

async function expectedToken() {
  if (process.env.TRADING_INGEST_TOKEN) return process.env.TRADING_INGEST_TOKEN
  const { data, error } = await supabase.from('trading_config').select('ingest_token').eq('user_id', OWNER).maybeSingle()
  if (error) throw new Error(`trading_config: ${error.message}`)
  return data?.ingest_token ?? null
}

function iguales(a, b) {
  const x = String(a ?? '')
  const y = String(b ?? '')
  if (!x || !y || x.length !== y.length) return false
  let diferencia = 0
  for (let i = 0; i < x.length; i++) diferencia |= x.charCodeAt(i) ^ y.charCodeAt(i)
  return diferencia === 0
}

async function ingest(body, token) {
  const esperado = await expectedToken()
  if (!esperado) throw Object.assign(new Error('No hay token de ingesta configurado.'), { status: 500 })
  if (!iguales(token, esperado)) throw Object.assign(new Error('Token de ingesta inválido.'), { status: 401 })

  const cuenta = body.account
  if (!cuenta || !cuenta.login || !cuenta.server) {
    throw Object.assign(new Error('Falta la cuenta (login y server son obligatorios).'), { status: 400 })
  }
  const login = String(cuenta.login)
  const server = String(cuenta.server)

  const filaCuenta = {
    user_id: OWNER,
    login,
    server,
    broker: text(cuenta.broker),
    currency: text(cuenta.currency) ?? 'USD',
    leverage: Math.round(num(cuenta.leverage)),
    account_mode: cuenta.mode === 'real' ? 'real' : 'demo',
    balance: num(cuenta.balance),
    equity: num(cuenta.equity),
    margin_free: num(cuenta.marginFree),
    open_positions: Math.round(num(cuenta.openPositions)),
    updated_at: now(),
  }
  const guardadoCuenta = await supabase.from('trading_accounts').upsert(filaCuenta, { onConflict: 'user_id,login,server' })
  if (guardadoCuenta.error) throw new Error(`trading_accounts: ${guardadoCuenta.error.message}`)

  // Deals: append-only e idempotente por ticket (correr el puente dos veces no duplica nada).
  let dealsGuardados = 0
  const deals = Array.isArray(body.deals) ? body.deals : []
  if (deals.length) {
    const filas = deals
      .filter((deal) => deal && deal.ticket !== undefined && deal.time)
      .map((deal) => ({
        ticket: Number(deal.ticket),
        user_id: OWNER,
        login,
        server,
        position_id: Number(deal.positionId ?? deal.position_id ?? 0),
        symbol: String(deal.symbol ?? ''),
        deal_type: String(deal.type ?? deal.dealType ?? ''),
        entry: String(deal.entry ?? ''),
        volume: num(deal.volume),
        price: num(deal.price),
        profit: num(deal.profit),
        commission: num(deal.commission),
        swap: num(deal.swap),
        fee: num(deal.fee),
        deal_time: toIso(deal.time),
        comment: text(deal.comment),
      }))
      .filter((fila) => fila.deal_time)
    for (let i = 0; i < filas.length; i += 200) {
      const lote = filas.slice(i, i + 200)
      const { error } = await supabase.from('trading_deals').upsert(lote, { onConflict: 'ticket', ignoreDuplicates: true })
      if (error) throw new Error(`trading_deals: ${error.message}`)
      dealsGuardados += lote.length
    }
  }

  // Posiciones abiertas: se reemplaza la foto (lo que ya no está abierto, se borra).
  const posiciones = Array.isArray(body.positions) ? body.positions : []
  const vigentes = posiciones
    .filter((posicion) => posicion && posicion.positionId !== undefined)
    .map((posicion) => ({
      position_id: Number(posicion.positionId),
      user_id: OWNER,
      login,
      server,
      symbol: String(posicion.symbol ?? ''),
      side: posicion.side === 'sell' ? 'sell' : 'buy',
      volume: num(posicion.volume),
      price_open: num(posicion.priceOpen),
      price_current: num(posicion.priceCurrent),
      profit: num(posicion.profit),
      swap: num(posicion.swap),
      opened_at: toIso(posicion.openedAt),
      updated_at: now(),
    }))

  if (vigentes.length) {
    const { error } = await supabase.from('trading_positions').upsert(vigentes, { onConflict: 'position_id' })
    if (error) throw new Error(`trading_positions: ${error.message}`)
  }
  const existentes = await supabase.from('trading_positions').select('position_id').eq('user_id', OWNER).eq('login', login)
  if (existentes.error) throw new Error(`trading_positions: ${existentes.error.message}`)
  const vivas = new Set(vigentes.map((fila) => fila.position_id))
  const sobran = (existentes.data ?? []).map((fila) => Number(fila.position_id)).filter((id) => !vivas.has(id))
  if (sobran.length) {
    const { error } = await supabase.from('trading_positions').delete().eq('user_id', OWNER).eq('login', login).in('position_id', sobran)
    if (error) throw new Error(`trading_positions: ${error.message}`)
  }

  const estado = await readAll()
  return {
    ...estado,
    recibido: { deals: deals.length, posiciones: posiciones.length, dealsGuardados },
  }
}

export default async function handler(request, response) {
  response.setHeader('content-type', 'application/json; charset=utf-8')
  response.setHeader('cache-control', 'no-store')

  if (!supabase) {
    response.statusCode = 500
    response.end(JSON.stringify({ error: 'Faltan SUPABASE_URL o SUPABASE_SERVICE_KEY en el entorno.' }))
    return
  }

  try {
    if (request.method === 'GET') {
      response.statusCode = 200
      response.end(JSON.stringify(await readAll()))
      return
    }
    if (request.method === 'POST') {
      const body = typeof request.body === 'string' ? JSON.parse(request.body || '{}') : (request.body ?? {})
      const cabeceras = request.headers ?? {}
      const token = cabeceras['x-ingest-token'] ?? cabeceras['X-Ingest-Token']
      response.statusCode = 200
      response.end(JSON.stringify(await ingest(body, token)))
      return
    }
    response.statusCode = 405
    response.end(JSON.stringify({ error: 'Método no permitido.' }))
  } catch (error) {
    response.statusCode = error?.status ?? 500
    response.end(JSON.stringify({ error: error instanceof Error ? error.message : 'Error inesperado' }))
  }
}
