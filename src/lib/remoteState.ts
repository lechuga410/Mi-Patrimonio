// Sincronización con la base de datos (a través del puente /api/state).
// El navegador NUNCA ve la clave privada: solo habla con nuestro propio servidor.
//
//  · Al arrancar: si la base tiene datos, se copian a localStorage ANTES de montar la app,
//    así la app sigue leyendo de donde siempre (caché local, rápida y sin conexión).
//  · Al cambiar algo: se envía al servidor con un pequeño retardo (agrupa ráfagas).
//  · Primera vez: si la base está vacía y este navegador ya tenía datos, se suben solos.

export const REMOTE_ENDPOINT = '/api/state'

/** Cajón local donde queda lo que existía solo en el navegador (no se sube solo). */
export const RESCUE_STORAGE_KEY = 'rastreo-patrimonial-solo-local-v1'

const STORAGE_KEYS = {
  investments: 'rastreo-patrimonial-v1',
  movements: 'rastreo-patrimonial-movements-v1',
  goals: 'rastreo-patrimonial-goals-v1',
  dailyInterest: 'rastreo-patrimonial-daily-interest-v1',
  workProfile: 'rastreo-patrimonial-work-profile-v1',
  pillars: 'rastreo-patrimonial-consumption-pillars-v1',
} as const

export interface RemotePayload {
  investments?: unknown[]
  movements?: unknown[]
  goals?: unknown[]
  dailyInterest?: unknown[]
  workProfile?: { monthlyIncome: number; hoursPerDay: number; daysPerWeek: number } | null
  pillars?: unknown[]
}

interface RemoteResponse extends RemotePayload {
  error?: string
}

const readLocal = (key: string): unknown[] | undefined => {
  try {
    const raw = globalThis.localStorage?.getItem(key)
    if (!raw) return undefined
    const parsed: unknown = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed : undefined
  } catch {
    return undefined
  }
}

const readLocalProfile = () => {
  try {
    const raw = globalThis.localStorage?.getItem(STORAGE_KEYS.workProfile)
    if (!raw) return undefined
    const parsed = JSON.parse(raw) as { monthlyIncome?: number; hoursPerDay?: number; daysPerWeek?: number }
    if (!Number.isFinite(Number(parsed?.monthlyIncome))) return undefined
    return {
      monthlyIncome: Number(parsed.monthlyIncome),
      hoursPerDay: Number(parsed.hoursPerDay ?? 10),
      daysPerWeek: Number(parsed.daysPerWeek ?? 5),
    }
  } catch {
    return undefined
  }
}

const writeLocal = (key: string, value: unknown) => {
  try {
    globalThis.localStorage?.setItem(key, JSON.stringify(value))
  } catch {
    // sin almacenamiento local: la app seguirá usando la copia en memoria
  }
}

const hasAnyData = (payload: RemotePayload) =>
  Boolean(
    payload.investments?.length
    || payload.movements?.length
    || payload.goals?.length
    || payload.dailyInterest?.length
    || payload.pillars?.length
    || payload.workProfile,
  )

const idOf = (item: unknown) => String((item as { id?: unknown })?.id ?? '')
const keyOfInterest = (item: unknown) => {
  const row = item as { investmentId?: unknown; date?: unknown }
  return `${String(row?.investmentId ?? '')}|${String(row?.date ?? '')}`
}

/** Separa lo del servidor de lo que solo está abajo (por id). */
const splitById = (remote: unknown[] = [], local: unknown[] = []) => {
  const seen = new Set(remote.map(idOf))
  return { remote, localOnly: local.filter((item) => idOf(item) && !seen.has(idOf(item))) }
}

/** Igual, para el interés diario, cuya clave es inversión + día. */
const splitByInterestKey = (remote: unknown[] = [], local: unknown[] = []) => {
  const seen = new Set(remote.map(keyOfInterest))
  return { remote, localOnly: local.filter((item) => !seen.has(keyOfInterest(item))) }
}

/** Copia el estado del servidor a localStorage (antes de montar la app). */
export async function pullRemoteState(): Promise<'empty' | 'hydrated' | 'offline'> {
  let payload: RemoteResponse
  try {
    const stop = new AbortController()
    const timeout = setTimeout(() => stop.abort(), 5000)
    const response = await fetch(REMOTE_ENDPOINT, { headers: { accept: 'application/json' }, signal: stop.signal })
    clearTimeout(timeout)
    if (!response.ok) return 'offline'
    payload = (await response.json()) as RemoteResponse
  } catch {
    return 'offline'
  }
  if (payload.error) return 'offline'

  if (!hasAnyData(payload)) {
    // La base está vacía: si este navegador ya tenía datos, se suben (migración automática).
    const local: RemotePayload = {
      investments: readLocal(STORAGE_KEYS.investments),
      movements: readLocal(STORAGE_KEYS.movements),
      goals: readLocal(STORAGE_KEYS.goals),
      dailyInterest: readLocal(STORAGE_KEYS.dailyInterest),
      pillars: readLocal(STORAGE_KEYS.pillars),
      workProfile: readLocalProfile(),
    }
    if (hasAnyData(local)) {
      await pushRemoteState(local)
      return 'hydrated'
    }
    return 'empty'
  }

  // La NUBE manda: la copia del navegador se reemplaza por la de la base. Es lo correcto
  // porque el caché local puede arrastrar datos viejos o mezclados de otro dispositivo.
  // Lo que exista solo abajo NO se pierde ni se sube solo: se guarda en un cajón aparte.
  const investments = splitById(payload.investments, readLocal(STORAGE_KEYS.investments))
  const movements = splitById(payload.movements, readLocal(STORAGE_KEYS.movements))
  const goals = splitById(payload.goals, readLocal(STORAGE_KEYS.goals))
  const pillars = splitById(payload.pillars, readLocal(STORAGE_KEYS.pillars))
  const dailyInterest = splitByInterestKey(payload.dailyInterest, readLocal(STORAGE_KEYS.dailyInterest))
  const workProfile = payload.workProfile ?? readLocalProfile()

  const soloLocal = {
    investments: investments.localOnly,
    movements: movements.localOnly,
    goals: goals.localOnly,
    pillars: pillars.localOnly,
    dailyInterest: dailyInterest.localOnly,
    guardadoEn: new Date().toISOString(),
  }
  if (Object.values(soloLocal).some((value) => Array.isArray(value) && value.length)) {
    writeLocal(RESCUE_STORAGE_KEY, soloLocal)
  }

  writeLocal(STORAGE_KEYS.investments, payload.investments ?? [])
  writeLocal(STORAGE_KEYS.movements, payload.movements ?? [])
  writeLocal(STORAGE_KEYS.goals, payload.goals ?? [])
  writeLocal(STORAGE_KEYS.pillars, payload.pillars ?? [])
  writeLocal(STORAGE_KEYS.dailyInterest, payload.dailyInterest ?? [])
  if (workProfile) writeLocal(STORAGE_KEYS.workProfile, workProfile)
  return 'hydrated'
}

/** Envía un cambio al servidor. Devuelve el estado completo que quedó guardado. */
export async function pushRemoteState(patch: RemotePayload): Promise<boolean> {
  try {
    const response = await fetch(REMOTE_ENDPOINT, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(patch),
    })
    if (!response.ok) return false
    const saved = (await response.json()) as RemoteResponse
    return !saved.error
  } catch {
    return false
  }
}

let timer: ReturnType<typeof setTimeout> | undefined
let pending: RemotePayload = {}

/** Agrupa ráfagas de cambios (escribir un movimiento dispara varios estados). */
export function queueRemoteSave(patch: RemotePayload, delay = 1200) {
  pending = { ...pending, ...patch }
  if (timer) clearTimeout(timer)
  timer = setTimeout(() => {
    const body = pending
    pending = {}
    void pushRemoteState(body)
  }, delay)
}
