import { describe, expect, it } from 'vitest'
import { anillosAnuales, formatHito, patrimonioHitos, recordMensual, rendimientoHitos } from '../achievements'
import type { Investment, Movement } from '../../types'

// Cuenta Nu real (de la base, 24 dic 2026): saldo confirmado 2.242.112,51 el 21/12 23:51 UTC
// con 2.236.404,47 de capital declarado → 5.708,04 de rendimiento ya ganado.
const nu: Investment = {
  id: 'ed0ebc8e-e4a9-4fcd-8b54-78719852b01e',
  name: 'Nu',
  institution: 'NU COLOMBIA COMPAÑIA DE FINANCIAMIENTO S.A.',
  type: 'Inversión',
  value: 2242055,
  growth: 0,
  monthlyIncome: 0,
  annualYield: 9.4,
  yieldHistory: [
    { from: 0, rate: 9.3 },
    { from: 1797874250900, rate: 9.35 },
    { from: 1798147025994, rate: 9.4 },
  ],
  status: 'estimado',
  accent: '#6b78b9',
  date: '2026-10-30',
  openingTime: '06:21',
  verifiedBalance: 2242112.51,
  verifiedAt: '2026-12-21T23:51:49.823+00:00',
  verifiedPrincipal: 2236404.47,
}

const aportes: Movement[] = [
  { id: '1', title: 'Agregaste dinero a tu Cajita', date: '2026-12-21', time: '08:53', amount: 2082034, direction: 'transfer', category: 'Aporte a inversión', investmentId: nu.id, relatedMovementId: '2' },
  { id: '2', title: 'Salida hacia inversión · Agregaste dinero a tu Cajita', date: '2026-12-21', time: '08:53', amount: 2082034, direction: 'transfer', category: 'Salida hacia inversión', investmentId: 'disponible', relatedMovementId: '1' },
  { id: '3', title: 'Aporte a inversion', date: '2026-12-21', time: '11:35', amount: 160021, direction: 'transfer', category: 'inversion', investmentId: nu.id, relatedMovementId: '4' },
  { id: '4', title: 'Salida hacia inversión · Aporte a inversion', date: '2026-12-21', time: '11:35', amount: 160021, direction: 'transfer', category: 'Salida hacia inversión', investmentId: 'disponible', relatedMovementId: '3' },
]

const disponible: Investment = {
  id: 'disponible', name: 'Dinero disponible', institution: 'Cuenta de ahorros', type: 'Disponible',
  value: 73073, growth: 0, monthlyIncome: 0, annualYield: 0, status: 'real', accent: '#a78bfa', date: '2026-12-21',
}

const hoy = new Date(2026, 11, 24, 12, 0, 0)

describe('hitos del rendimiento acumulado', () => {
  it('hoy (~6.000) todavía no llega a los primeros 10.000 y los proyecta para finales de diciembre', () => {
    const { hitos, earnedNow } = rendimientoHitos([nu], aportes, hoy)
    expect(earnedNow).toBeGreaterThan(5708)
    expect(earnedNow).toBeLessThan(9000)

    const primero = hitos.find((hito) => hito.amount === 10_000)!
    expect(primero.reached).toBe(false)
    expect(primero.projectedOn).toBeDefined()
    const fecha = new Date(primero.projectedOn!)
    expect(fecha.getTime()).toBeGreaterThan(new Date(2026, 11, 26).getTime())
    expect(fecha.getTime()).toBeLessThan(new Date(2027, 0, 5).getTime())
  })

  it('los hitos se proyectan en orden y los más lejanos llegan después', () => {
    const { hitos } = rendimientoHitos([nu], aportes, hoy)
    const pendientes = hitos.filter((hito) => !hito.reached)
    expect(pendientes.length).toBeGreaterThan(3)
    for (let i = 1; i < pendientes.length; i++) {
      expect(pendientes[i].projectedOn!).toBeGreaterThan(pendientes[i - 1].projectedOn!)
    }
  })

  it('la fecha real de un hito sale del libro diario de intereses', () => {
    const libro = [
      { date: '2026-12-22', interest: 549.13 },
      { date: '2026-12-23', interest: 549.27 },
      { date: '2026-12-25', interest: 3500 },
      { date: '2026-12-27', interest: 1000 },
    ]
    const { hitos } = rendimientoHitos([nu], aportes, hoy, libro)
    const primero = hitos.find((hito) => hito.amount === 10_000)!
    // 5.708 + 549,13 + 549,27 + 3.500 = 10.306,40 → cruza el 25 de diciembre.
    expect(primero.reached).toBe(true)
    expect(new Date(primero.reachedOn!).getDate()).toBe(25)
  })

  it('los intereses registrados antes del corte no cuentan', () => {
    const libro = [{ date: '2026-12-01', interest: 999_999 }]
    const { hitos } = rendimientoHitos([nu], aportes, hoy, libro)
    expect(hitos.every((hito) => hito.reachedOn === undefined)).toBe(true)
  })
})

describe('hitos del patrimonio', () => {
  it('con 2,3 millones ya alcanzó los 2 M y proyecta los 3 M', () => {
    const { hitos, totalNow } = patrimonioHitos([nu, disponible], aportes, hoy, 2_315_185)
    expect(totalNow).toBe(2_315_185)
    expect(hitos.find((hito) => hito.amount === 2_000_000)!.reached).toBe(true)
    expect(hitos.find((hito) => hito.amount === 1_000_000)!.reached).toBe(true)
    const tresMillones = hitos.find((hito) => hito.amount === 3_000_000)!
    expect(tresMillones.reached).toBe(false)
    expect(tresMillones.projectedOn).toBeDefined()
  })
})

describe('anillos del árbol', () => {
  it('un año completo al 10% deja un anillo con lo ganado', () => {
    const cuenta: Investment = {
      id: 'a', name: 'A', institution: '', type: 'Inversión', value: 1000, growth: 0, monthlyIncome: 0,
      annualYield: 10, status: 'estimado', accent: '#000', date: '2024-01-01',
    }
    const anillos = anillosAnuales([cuenta], [], new Date(2026, 2, 1, 12, 0, 0))
    const anio2025 = anillos.find((anillo) => anillo.year === 2025)!
    expect(anio2025.progress).toBe(1)
    expect(anio2025.earned).toBeGreaterThan(0)
  })

  it('el año en curso queda parcial', () => {
    const anillos = anillosAnuales([nu], aportes, hoy)
    const actual = anillos.find((anillo) => anillo.year === 2026)!
    expect(actual.progress).toBeGreaterThan(0.9)
    expect(actual.progress).toBeLessThan(1)
  })
})

describe('récord mensual', () => {
  it('diciembre de 2026 es el mejor mes porque es el único con datos', () => {
    const record = recordMensual([nu], aportes, hoy)!
    expect(record.label).toContain('diciembre')
    expect(record.label).toContain('2026')
    expect(record.amount).toBeGreaterThan(0)
    expect(record.enCurso).toBe(true)
  })
})

describe('formato corto de los hitos', () => {
  it('redondea a k y M', () => {
    expect(formatHito(10_000)).toBe('$10 k')
    expect(formatHito(250_000)).toBe('$250 k')
    expect(formatHito(1_000_000)).toBe('$1 M')
    expect(formatHito(2_500_000)).toBe('$2,5 M')
  })
})
