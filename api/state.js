// Puente seguro entre la app y Supabase.
// La clave privada (service_role) vive SOLO aquí, en variables de entorno de Vercel:
// nunca viaja al navegador, así que nadie puede leer tus datos con la clave pública.
//
//   GET  /api/state  -> devuelve el estado completo
//   POST /api/state  -> guarda las colecciones que le manden (upsert + borra lo que sobra)
//
// No hay login: todas las filas llevan un dueño fijo (APP_OWNER_ID).

import { createClient } from '@supabase/supabase-js'

const VOID = '00000000-0000-4000-8000-000000000000'
const OWNER = process.env.APP_OWNER_ID || VOID

const supabase = process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_KEY
  ? createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_KEY, { auth: { persistSession: false } })
  : null

const num = (value, fallback = 0) => (Number.isFinite(Number(value)) ? Number(value) : fallback)
const text = (value) => (value === undefined || value === null || value === '' ? null : String(value))
const shortTime = (value) => (value ? String(value).slice(0, 5) : null)
const now = () => new Date().toISOString()

// ---------------------------------------------------------------- cuentas
const accountRow = (account, index) => ({
  id: String(account.id),
  user_id: OWNER,
  name: String(account.name ?? 'Cuenta'),
  institution: text(account.institution),
  type: text(account.type),
  value: num(account.value),
  growth: num(account.growth),
  monthly_income: num(account.monthlyIncome),
  annual_yield: num(account.annualYield),
  yield_history: Array.isArray(account.yieldHistory) ? account.yieldHistory : [],
  status: account.status === 'estimado' ? 'estimado' : 'real',
  accent: text(account.accent),
  opened_on: text(account.date),
  opening_time: shortTime(account.openingTime),
  verified_balance: account.verifiedBalance === undefined || account.verifiedBalance === null ? null : num(account.verifiedBalance),
  verified_at: account.verifiedAt ? String(account.verifiedAt) : null,
  verified_principal: account.verifiedPrincipal === undefined || account.verifiedPrincipal === null ? null : num(account.verifiedPrincipal),
  position: Number.isFinite(index) ? index : 0,
  updated_at: now(),
})

const accountOut = (row) => ({
  id: row.id,
  name: row.name,
  institution: row.institution ?? '',
  type: row.type ?? '',
  value: num(row.value),
  growth: num(row.growth),
  monthlyIncome: num(row.monthly_income),
  annualYield: num(row.annual_yield),
  ...(Array.isArray(row.yield_history) && row.yield_history.length ? { yieldHistory: row.yield_history } : {}),
  status: row.status ?? 'real',
  accent: row.accent ?? '#7fb2ff',
  date: row.opened_on ?? '',
  ...(row.opening_time ? { openingTime: shortTime(row.opening_time) } : {}),
  ...(row.verified_balance === null ? {} : { verifiedBalance: num(row.verified_balance) }),
  ...(row.verified_at ? { verifiedAt: row.verified_at } : {}),
  ...(row.verified_principal === null ? {} : { verifiedPrincipal: num(row.verified_principal) }),
})

// ------------------------------------------------------------ movimientos
const movementRow = (movement) => ({
  id: String(movement.id),
  user_id: OWNER,
  title: String(movement.title ?? 'Movimiento'),
  movement_date: String(movement.date),
  movement_time: shortTime(movement.time),
  amount: num(movement.amount),
  direction: ['income', 'expense', 'transfer', 'withdrawal'].includes(movement.direction) ? movement.direction : 'expense',
  category: text(movement.category),
  income_activity: text(movement.incomeActivity),
  institution: text(movement.institution),
  account: text(movement.account),
  annual_yield: movement.annualYield === undefined || movement.annualYield === null ? null : num(movement.annualYield),
  investment_id: text(movement.investmentId),
  related_movement_id: text(movement.relatedMovementId),
  source_file: text(movement.sourceFile),
  updated_at: now(),
})

const movementOut = (row) => ({
  id: row.id,
  title: row.title,
  date: row.movement_date,
  ...(row.movement_time ? { time: shortTime(row.movement_time) } : {}),
  amount: num(row.amount),
  direction: row.direction,
  category: row.category ?? '',
  ...(row.income_activity ? { incomeActivity: row.income_activity } : {}),
  ...(row.institution ? { institution: row.institution } : {}),
  ...(row.account ? { account: row.account } : {}),
  ...(row.annual_yield === null ? {} : { annualYield: num(row.annual_yield) }),
  ...(row.investment_id ? { investmentId: row.investment_id } : {}),
  ...(row.related_movement_id ? { relatedMovementId: row.related_movement_id } : {}),
  ...(row.source_file ? { sourceFile: row.source_file } : {}),
})

// ------------------------------------------------------------------ metas
const goalRow = (goal) => ({
  id: String(goal.id),
  user_id: OWNER,
  target_amount: num(goal.targetAmount),
  created_at: goal.createdAt ? String(goal.createdAt) : now(),
  achieved_at: goal.achievedAt ? String(goal.achievedAt) : null,
})

const goalOut = (row) => ({
  id: row.id,
  targetAmount: num(row.target_amount),
  createdAt: row.created_at,
  ...(row.achieved_at ? { achievedAt: row.achieved_at } : {}),
})

// ---------------------------------------------------------- interés diario
const interestRow = (snapshot) => ({
  user_id: OWNER,
  investment_id: String(snapshot.investmentId),
  day: String(snapshot.date),
  opening_balance: num(snapshot.openingBalance),
  contributions: num(snapshot.contributions),
  interest: num(snapshot.interest),
  closing_balance: num(snapshot.closingBalance),
  annual_yield: num(snapshot.annualYield),
  anchored_to_confirmation: Boolean(snapshot.anchoredToConfirmation),
  confirmation_key: text(snapshot.confirmationKey),
})

const interestOut = (row) => ({
  investmentId: row.investment_id,
  date: row.day,
  openingBalance: num(row.opening_balance),
  contributions: num(row.contributions),
  interest: num(row.interest),
  closingBalance: num(row.closing_balance),
  annualYield: num(row.annual_yield),
  anchoredToConfirmation: Boolean(row.anchored_to_confirmation),
  ...(row.confirmation_key ? { confirmationKey: row.confirmation_key } : {}),
})

// ------------------------------------------------------------------ pilares
const pillarRow = (pillar) => ({
  user_id: OWNER,
  pillar_id: String(pillar.id),
  amount: num(pillar.amount),
  updated_at: now(),
})

const pillarOut = (row) => ({ id: row.pillar_id, amount: num(row.amount) })

// ------------------------------------------------------------------ perfil
const profileRow = (profile) => ({
  user_id: OWNER,
  monthly_income: num(profile.monthlyIncome),
  hours_per_day: num(profile.hoursPerDay, 10),
  days_per_week: Math.round(num(profile.daysPerWeek, 5)),
  updated_at: now(),
})

const profileOut = (row) => ({
  monthlyIncome: num(row.monthly_income),
  hoursPerDay: num(row.hours_per_day, 10),
  daysPerWeek: Math.round(num(row.days_per_week, 5)),
})

// ------------------------------------------------------------------ lógica
async function readAll() {
  const [accounts, movements, goals, interest, pillars, profile] = await Promise.all([
    supabase.from('accounts').select('*').eq('user_id', OWNER).order('position', { ascending: true }),
    supabase.from('movements').select('*').eq('user_id', OWNER).order('movement_date', { ascending: false }),
    supabase.from('goals').select('*').eq('user_id', OWNER).order('created_at', { ascending: true }),
    supabase.from('daily_interest').select('*').eq('user_id', OWNER).order('day', { ascending: true }),
    supabase.from('consumption_pillars').select('*').eq('user_id', OWNER),
    supabase.from('work_profile').select('*').eq('user_id', OWNER).maybeSingle(),
  ])
  const failed = [accounts, movements, goals, interest, pillars].find((result) => result.error)
  if (failed) throw new Error(failed.error.message)
  return {
    investments: (accounts.data ?? []).map(accountOut),
    movements: (movements.data ?? []).map(movementOut),
    goals: (goals.data ?? []).map(goalOut),
    dailyInterest: (interest.data ?? []).map(interestOut),
    pillars: (pillars.data ?? []).map(pillarOut),
    workProfile: profile.data ? profileOut(profile.data) : null,
  }
}

async function replaceCollection(table, rows, keyColumns) {
  if (!rows.length) {
    const cleared = await supabase.from(table).delete().eq('user_id', OWNER)
    if (cleared.error) throw new Error(`${table}: ${cleared.error.message}`)
    return
  }
  const upserted = await supabase.from(table).upsert(rows, { onConflict: keyColumns.join(',') })
  if (upserted.error) throw new Error(`${table}: ${upserted.error.message}`)

  const keyOf = (row) => keyColumns.map((column) => String(row[column])).join('|')
  const kept = new Set(rows.map(keyOf))
  const existing = await supabase.from(table).select(keyColumns.join(',')).eq('user_id', OWNER)
  if (existing.error) throw new Error(`${table}: ${existing.error.message}`)
  const stale = (existing.data ?? []).filter((row) => !kept.has(keyOf(row)))
  for (const row of stale) {
    let query = supabase.from(table).delete().eq('user_id', OWNER)
    keyColumns.forEach((column) => { query = query.eq(column, row[column]) })
    const removed = await query
    if (removed.error) throw new Error(`${table}: ${removed.error.message}`)
  }
}

async function writeState(body) {
  if (Array.isArray(body.investments)) await replaceCollection('accounts', body.investments.map(accountRow), ['id'])
  if (Array.isArray(body.movements)) await replaceCollection('movements', body.movements.map(movementRow), ['id'])
  if (Array.isArray(body.goals)) await replaceCollection('goals', body.goals.map(goalRow), ['id'])
  if (Array.isArray(body.dailyInterest)) await replaceCollection('daily_interest', body.dailyInterest.map(interestRow), ['user_id', 'investment_id', 'day'])
  if (Array.isArray(body.pillars)) await replaceCollection('consumption_pillars', body.pillars.map(pillarRow), ['user_id', 'pillar_id'])
  if (body.workProfile && typeof body.workProfile === 'object') {
    const saved = await supabase.from('work_profile').upsert(profileRow(body.workProfile), { onConflict: 'user_id' })
    if (saved.error) throw new Error(`work_profile: ${saved.error.message}`)
  }
  return readAll()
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
      const raw = typeof request.body === 'string' ? request.body : JSON.stringify(request.body ?? {})
      if (raw.length > 8_000_000) {
        response.statusCode = 413
        response.end(JSON.stringify({ error: 'El cuerpo es demasiado grande.' }))
        return
      }
      const body = typeof request.body === 'string' ? JSON.parse(request.body || '{}') : (request.body ?? {})
      response.statusCode = 200
      response.end(JSON.stringify(await writeState(body)))
      return
    }
    response.statusCode = 405
    response.end(JSON.stringify({ error: 'Método no permitido.' }))
  } catch (error) {
    response.statusCode = 500
    response.end(JSON.stringify({ error: error instanceof Error ? error.message : 'Error inesperado' }))
  }
}
