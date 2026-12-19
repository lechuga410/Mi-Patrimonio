import { describe, expect, it } from 'vitest'
import {
  DEFAULT_WORK_PROFILE,
  FUEL_ALLOWANCE_RATE,
  defaultWorkProfile,
  monthlyFuelAllowance,
  normalizeWorkProfile,
} from '../workProfile'

describe('perfil de trabajo: el sueldo del usuario manda', () => {
  it('sin nada guardado usa la sugerencia de ingresos reales', () => {
    expect(defaultWorkProfile(3800000).monthlyIncome).toBe(3800000)
    expect(defaultWorkProfile(undefined)).toEqual(DEFAULT_WORK_PROFILE)
    expect(defaultWorkProfile(0).monthlyIncome).toBe(DEFAULT_WORK_PROFILE.monthlyIncome)
  })

  it('conserva el sueldo guardado aunque llegue otra sugerencia', () => {
    const saved = { monthlyIncome: 5000000, hoursPerDay: 8, daysPerWeek: 5 }
    expect(normalizeWorkProfile(saved, defaultWorkProfile(1200000))).toEqual(saved)
  })

  it('solo cae a la sugerencia si el valor guardado es inválido o cero', () => {
    const fallback = defaultWorkProfile(3800000)
    expect(normalizeWorkProfile({ monthlyIncome: 0 }, fallback).monthlyIncome).toBe(3800000)
    expect(normalizeWorkProfile({ monthlyIncome: Number.NaN }, fallback).monthlyIncome).toBe(3800000)
    expect(normalizeWorkProfile(null, fallback).monthlyIncome).toBe(3800000)
  })

  it('acota horas y días a rangos válidos', () => {
    const profile = normalizeWorkProfile({ monthlyIncome: 1000000, hoursPerDay: 30, daysPerWeek: 9 }, DEFAULT_WORK_PROFILE)
    expect(profile.hoursPerDay).toBe(24)
    expect(profile.daysPerWeek).toBe(7)
  })
})

describe('techo de gasto del mes: 15 % del sueldo', () => {
  it('la tasa es 15 %', () => {
    expect(FUEL_ALLOWANCE_RATE).toBe(0.15)
  })

  it('calcula el 15 % del sueldo mensual', () => {
    expect(monthlyFuelAllowance(3800000)).toBe(570000)
    expect(monthlyFuelAllowance(5000000)).toBe(750000)
  })

  it('sin sueldo (o inválido) el techo es cero, no NaN', () => {
    expect(monthlyFuelAllowance(0)).toBe(0)
    expect(monthlyFuelAllowance(-100)).toBe(0)
    expect(monthlyFuelAllowance(Number.NaN)).toBe(0)
  })
})
