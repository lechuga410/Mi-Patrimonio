// Sincronización con la base de datos (a través del puente /api/state).
// El navegador NUNCA ve la clave privada: solo habla con nuestro propio servidor.
//
//  · Al arrancar: si la base tiene datos, se copian a localStorage ANTES de montar la app,
//    así la app sigue leyendo de donde siempre (caché local, rápida y sin conexión).
//  · Al cambiar algo: se envía al servidor con un pequeño retardo (agrupa ráfagas).
//  · Primera vez: si la base está vacía y este navegador ya tenía datos, se suben solos.

export const REMOTE_ENDPOINT = '/api/state'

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

/** Une por id: primero lo del servidor y después lo local que todavía no está arriba (nunca borra). */
const mergeById = (remote: unknown[] = [], local: unknown[] = []) => {
  const seen = new Set(remote.map(idOf))
  const extra = local.filter((item) => idOf(item) && !seen.has(idOf(item)))
  return { list: [...remote, ...extra], extra: extra.length }
}

/** Igual, para el interés diario, cuya clave es inversión + día. */
const mergeByInterestKey = (remote: unknown[] = [], local: unknown[] = []) => {
  const seen = new Set(remote.map(keyOfInterest))
  const extra = local.filter((item) => !seen.has(keyOfInterest(item)))
  return { list: [...remote, ...extra], extra: extra.length }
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

  // Fusión (no reemplazo): lo del servidor + lo local que todavía no había subido.
  // Así, si un día el navegador guardó algo que no llegó a la nube, se sube en vez de perderse.
  const investments = mergeById(payload.investments, readLocal(STORAGE_KEYS.investments))
  const movements = mergeById(payload.movements, readLocal(STORAGE_KEYS.movements))
  const goals = mergeById(payload.goals, readLocal(STORAGE_KEYS.goals))
  const pillars = mergeById(payload.pillars, readLocal(STORAGE_KEYS.pillars))
  const dailyInterest = mergeByInterestKey(payload.dailyInterest, readLocal(STORAGE_KEYS.dailyInterest))
  // El perfil de trabajo es un único valor: si ya está en la nube, manda el de la nube.
  const workProfile = payload.workProfile ?? readLocalProfile()

  writeLocal(STORAGE_KEYS.investments, investments.list)
  writeLocal(STORAGE_KEYS.movements, movements.list)
  writeLocal(STORAGE_KEYS.goals, goals.list)
  writeLocal(STORAGE_KEYS.pillars, pillars.list)
  writeLocal(STORAGE_KEYS.dailyInterest, dailyInterest.list)
  if (workProfile) writeLocal(STORAGE_KEYS.workProfile, workProfile)

  const recuperados = investments.extra + movements.extra + goals.extra + pillars.extra + dailyInterest.extra
  if (recuperados > 0) {
    await pushRemoteState({
      investments: investments.list,
      movements: movements.list,
      goals: goals.list,
      pillars: pillars.list,
      dailyInterest: dailyInterest.list,
    })
  }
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
