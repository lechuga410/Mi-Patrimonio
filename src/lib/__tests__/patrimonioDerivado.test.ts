// Reproduce el caso real del usuario: 2 cuentas y 7 movimientos del 21 de diciembre.
// Objetivo: comprobar si el total que calcula la app puede disparar una meta de 5.000.000
// que en la realidad NO se alcanzo (patrimonio real: 2.315.128).
import { describe, expect, it } from 'vitest'
import type { Investment, Movement } from '../../types'
import { calculatePortfolioSummary } from '../finance'
import { calculateInvestmentPerformance } from '../investmentPerformance'
import { signedFlowAmount } from '../investmentFlows'
import { completeReachedGoals } from '../patrimonialGoals'

const nu: Investment = {
  id: 'ed0ebc8e-e4a9-4fcd-8b54-78719852b01e',
  name: 'Nu',
  institution: 'NU COLOMBIA COMPANIA DE FINANCIAMIENTO S.A.',
  type: 'Inversión',
  value: 2242055,
  growth: 0,
  monthlyIncome: 0,
  annualYield: 9.35,
  status: 'estimado',
  accent: '#6b78b9',
  date: '2026-10-30',
  openingTime: '06:21',
}

const disponible: Investment = {
  id: '910d7d5f-8060-4b72-aaeb-06956abafb1e',
  name: 'Dinero disponible',
  institution: 'Cuenta de ahorros',
  type: 'Disponible',
  value: 73073,
  growth: 0,
  monthlyIncome: 0,
  annualYield: 0,
  status: 'real',
  accent: '#a78bfa',
  date: '2026-12-21',
}

const movimientos: Movement[] = [
  { id: '1', title: 'Recibiste de Bancolombia', date: '2026-12-21', time: '08:34', amount: 2409928, direction: 'income', category: 'Ingreso', incomeActivity: 'Empleo', investmentId: disponible.id },
  { id: '2', title: 'Agregaste dinero a tu Cajita', date: '2026-12-21', time: '08:53', amount: 2082034, direction: 'transfer', category: 'Aporte a inversión', investmentId: nu.id, relatedMovementId: '3' },
  { id: '3', title: 'Salida hacia inversión · Agregaste dinero a tu Cajita', date: '2026-12-21', time: '08:53', amount: 2082034, direction: 'transfer', category: 'Salida hacia inversión', investmentId: disponible.id, relatedMovementId: '2' },
  { id: '4', title: 'Aporte a inversion', date: '2026-12-21', time: '11:35', amount: 160021, direction: 'transfer', category: 'inversion', investmentId: nu.id, relatedMovementId: '5' },
  { id: '5', title: 'Salida hacia inversión · Aporte a inversion', date: '2026-12-21', time: '11:35', amount: 160021, direction: 'transfer', category: 'Salida hacia inversión', investmentId: disponible.id, relatedMovementId: '4' },
  { id: '6', title: 'GOOGLE *ChatGPT', date: '2026-12-21', time: '11:44', amount: 24900, direction: 'expense', category: 'Gasto', investmentId: disponible.id },
  { id: '7', title: 'Pagaste tu tarjeta de credito', date: '2026-12-21', time: '11:46', amount: 69900, direction: 'expense', category: 'credito', investmentId: disponible.id },
]

const ahora = new Date('2026-12-21T23:00:00')

describe('patrimonio derivado con datos reales', () => {
  it('el total ronda el saldo real y NO alcanza la meta de 5.000.000', () => {
    const conRendimiento = [nu, disponible].map((investment) => ({
      ...investment,
      value: calculateInvestmentPerformance(investment, movimientos, ahora).currentValue,
    }))
    const summary = calculatePortfolioSummary(conRendimiento)
    const real = 2242055 + 73073

    // El total calculado debe parecerse al saldo real (se permite el interes devengado del dia).
    expect(Math.abs(summary.totalPatrimonio - real)).toBeLessThan(20000)
    // Y por lo tanto NO debe marcar como alcanzada una meta de 5.000.000.
    const meta = [{ id: 'meta', targetAmount: 5000000, createdAt: '2026-12-21T17:27:22.200Z' }]
    expect(completeReachedGoals(meta, summary.totalPatrimonio, ahora.toISOString())[0].achievedAt).toBeUndefined()
  })

  it('las dos patas de un aporte interno se cancelan: mover dinero no crea dinero', () => {
    const entradas = movimientos.filter((m) => m.category === 'Aporte a inversión' || m.category === 'inversion')
    const salidas = movimientos.filter((m) => m.category === 'Salida hacia inversión')
    const sumaDe = (lista: Movement[]) => lista.reduce((total, m) => total + signedFlowAmount(m), 0)
    // (+160.021 + 2.082.034) y (−160.021 − 2.082.034) se anulan exactamente.
    expect(sumaDe(entradas) + sumaDe(salidas)).toBe(0)
    expect(sumaDe(salidas)).toBe(-2242055)
  })

  it('el saldo guardado se respeta cuando los flujos no lo explican (capital sin registrar)', () => {
    // Cuenta con saldo y SIN movimientos: el valor debe ser exactamente el saldo guardado.
    const sola = { ...disponible, value: 73073 }
    expect(calculateInvestmentPerformance(sola, [], ahora).currentValue).toBe(73073)
  })

  it('el rendimiento acumulado arranca en el corte y SIGUE creciendo (no se congela)', () => {
    const conCorte = {
      ...nu,
      value: 2242112.51,
      verifiedBalance: 2242112.51,
      verifiedAt: '2026-12-21T23:51:49.823Z',
      verifiedPrincipal: 2236404.47,
    }
    const antes = calculateInvestmentPerformance(conCorte, movimientos, new Date('2026-12-22T00:00:00Z'))
    const unaHora = calculateInvestmentPerformance(conCorte, movimientos, new Date('2026-12-22T01:00:00Z'))
    // Arranca en lo declarado (5.708,04)...
    expect(antes.earned).toBeGreaterThan(5700)
    expect(antes.earned).toBeLessThan(5750)
    // ...y una hora después ya avanzó (antes se quedaba congelado en 5.708).
    expect(unaHora.earned).toBeGreaterThan(antes.earned + 15)
    // La diferencia es el interés de una hora al 9,35% EA sobre el saldo confirmado.
    const porHora = 2242112.51 * (Math.pow(1.0935, 1 / (365 * 24)) - 1)
    expect(unaHora.earned - antes.earned).toBeGreaterThan(porHora * 0.9)
    expect(unaHora.earned - antes.earned).toBeLessThan(porHora * 1.1)
  })

  it('SUPUESTO documentado: el motor asume que el saldo guardado NO incluye los flujos registrados', () => {
    // Es el supuesto de diseño del motor de rendimiento (los lotes parten del saldo como capital
    // previo y le suman los movimientos). Cuando un movimiento se registra sin que el saldo lo
    // refleje, el valor derivado se infla por encima del saldo real — y el total del patrimonio
    // con él, hasta poder cruzar una meta que no se alcanzó. Se documenta la estructura, no un
    // número concreto: por eso la app tiene el "Saldo confirmado" (verifiedBalance) como ancla.
    const saldoSinReflejar = { ...disponible, value: 73073 }
    const ingreso: Movement = { ...movimientos[0], investmentId: disponible.id }
    const derivado = calculateInvestmentPerformance(saldoSinReflejar, [ingreso], ahora).currentValue
    expect(derivado).toBeGreaterThan(2400000)
    expect(derivado).not.toBe(73073)
  })
})
