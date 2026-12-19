// Perfil de trabajo del usuario (sueldo mensual, horas/día, días/semana).
// Vive en su propia clave de almacenamiento: el sueldo que el usuario escribe se
// mantiene hasta que él lo edite (la sugerencia por movimientos solo rellena el vacío).
export const WORK_PROFILE_STORAGE_KEY = 'rastreo-patrimonial-work-profile-v1'

// Techo de gasto del mes = 15 % del sueldo mensual (panel "Combustible de misión").
export const FUEL_ALLOWANCE_RATE = 0.15

export interface WorkProfile {
  monthlyIncome: number
  hoursPerDay: number
  daysPerWeek: number
}

export const DEFAULT_WORK_PROFILE: WorkProfile = { monthlyIncome: 2_000_000, hoursPerDay: 10, daysPerWeek: 5 }

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max)

/** Primer valor sin nada guardado: el sueldo sugerido por los ingresos reales. */
export function defaultWorkProfile(incomeSuggestion?: number): WorkProfile {
  return incomeSuggestion && Number.isFinite(incomeSuggestion) && incomeSuggestion > 0
    ? { ...DEFAULT_WORK_PROFILE, monthlyIncome: Math.round(incomeSuggestion) }
    : DEFAULT_WORK_PROFILE
}

/** Normaliza un perfil guardado (o parcial) sin tocar el sueldo válido del usuario. */
export function normalizeWorkProfile(raw: Partial<WorkProfile> | null | undefined, fallback: WorkProfile): WorkProfile {
  if (!raw) return fallback
  const monthlyIncome = Number(raw.monthlyIncome)
  return {
    monthlyIncome: Number.isFinite(monthlyIncome) && monthlyIncome > 0 ? monthlyIncome : fallback.monthlyIncome,
    hoursPerDay: clamp(Number(raw.hoursPerDay) || DEFAULT_WORK_PROFILE.hoursPerDay, 1, 24),
    daysPerWeek: clamp(Math.round(Number(raw.daysPerWeek)) || DEFAULT_WORK_PROFILE.daysPerWeek, 1, 7),
  }
}

export function loadWorkProfile(fallback: WorkProfile): WorkProfile {
  try {
    const raw = JSON.parse(globalThis.localStorage?.getItem(WORK_PROFILE_STORAGE_KEY) ?? 'null') as Partial<WorkProfile> | null
    return normalizeWorkProfile(raw, fallback)
  } catch {
    return fallback
  }
}

export function saveWorkProfile(profile: WorkProfile): boolean {
  try {
    globalThis.localStorage?.setItem(WORK_PROFILE_STORAGE_KEY, JSON.stringify(profile))
    return true
  } catch {
    return false
  }
}

/** Techo de gasto del mes: 15 % del sueldo mensual (nunca negativo). */
export function monthlyFuelAllowance(monthlyIncome: number, rate = FUEL_ALLOWANCE_RATE): number {
  if (!Number.isFinite(monthlyIncome) || monthlyIncome <= 0) return 0
  return monthlyIncome * rate
}

/** Días del mes de una fecha (28/29/30/31). Nunca asumas 30. */
export function daysInMonth(date: Date): number {
  return new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate()
}
