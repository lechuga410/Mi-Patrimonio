import { describe, expect, it } from 'vitest'
import { createMovement, calculateMovementSummary } from '../finance'
import { movementsToDelete, withDepositSource, withWithdrawalReceipt } from '../investmentOps'
import { DEPOSIT_OUTFLOW_CATEGORY, signedFlowAmount } from '../investmentFlows'
import type { Movement } from '../../types'

const deposit = () => createMovement({
  title: 'Agregaste dinero a tu Cajita',
  amount: 160000,
  direction: 'transfer',
  category: 'Aporte a inversión',
  date: '2026-12-19',
  investmentId: 'cajita',
})

describe('withDepositSource: aporte que sale de una cuenta propia', () => {
  it('resta del origen y suma al destino sin inflar el patrimonio', () => {
    const pair = withDepositSource(deposit(), 'disponible')
    expect(pair).toHaveLength(2)

    const aporte = pair.find((movement) => movement.investmentId === 'cajita')
    const outflow = pair.find((movement) => movement.investmentId === 'disponible')
    expect(aporte).toBeDefined()
    expect(outflow).toBeDefined()
    expect(signedFlowAmount(aporte!)).toBe(160000)
    expect(signedFlowAmount(outflow!)).toBe(-160000)
    // Invariante clave: las dos patas suman cero, el total del patrimonio no cambia.
    expect(signedFlowAmount(aporte!) + signedFlowAmount(outflow!)).toBe(0)
    expect(aporte!.relatedMovementId).toBe(outflow!.id)
    expect(outflow!.relatedMovementId).toBe(aporte!.id)
  })

  it('la salida es una transferencia (no un gasto) y lleva su categoría marcadora', () => {
    const outflow = withDepositSource(deposit(), 'disponible').find((movement) => movement.investmentId === 'disponible')!
    expect(outflow.direction).toBe('transfer')
    expect(outflow.category).toBe(DEPOSIT_OUTFLOW_CATEGORY)
  })

  it('sin cuenta origen no agrega nada (dinero nuevo de fuera)', () => {
    expect(withDepositSource(deposit(), undefined)).toHaveLength(1)
  })

  it('no resta si el origen es la misma cuenta que recibe', () => {
    expect(withDepositSource(deposit(), 'cajita')).toHaveLength(1)
  })
})

describe('el aporte interno no ensucia el flujo', () => {
  it('no infla ingresos, gastos ni transferencias externas', () => {
    const summary = calculateMovementSummary(withDepositSource(deposit(), 'disponible'))
    expect(summary.income).toBe(0)
    expect(summary.expense).toBe(0)
    expect(summary.transfer).toBe(0)
    expect(summary.net).toBe(0)
  })
})

describe('movementsToDelete: borrar una pata borra la pareja', () => {
  const pair = () => withDepositSource(deposit(), 'disponible')

  it('borrar el aporte arrastra la salida (y no descuadra los saldos)', () => {
    const movements = pair()
    const aporte = movements.find((movement) => movement.investmentId === 'cajita')!
    expect(movementsToDelete(movements, aporte)).toHaveLength(2)
  })

  it('borrar la salida arrastra el aporte', () => {
    const movements = pair()
    const outflow = movements.find((movement) => movement.investmentId === 'disponible')!
    expect(movementsToDelete(movements, outflow)).toHaveLength(2)
  })

  it('mantiene el comportamiento de los retiros (retiro + retiro recibido)', () => {
    const withdrawal = createMovement({ title: 'Retiré de mi CDT', amount: 50000, direction: 'withdrawal', category: 'Retiro de inversión', date: '2026-12-19', investmentId: 'cdt' })
    const movements = withWithdrawalReceipt(withdrawal, 'disponible')
    expect(movementsToDelete(movements, movements[0])).toHaveLength(2)
  })

  it('no borra movimientos ligados que no son internos', () => {
    const a: Movement = { ...createMovement({ title: 'A', amount: 100, direction: 'income', category: 'Salario', date: '2026-12-19' }), relatedMovementId: 'b' }
    const b: Movement = { ...createMovement({ title: 'B', amount: 100, direction: 'income', category: 'Salario', date: '2026-12-19' }), relatedMovementId: 'a' }
    expect(movementsToDelete([a, b], a)).toHaveLength(1)
  })

  it('un movimiento suelto se borra solo', () => {
    const solo = createMovement({ title: 'Mercado', amount: 30000, direction: 'expense', category: 'Mercado', date: '2026-12-19' })
    expect(movementsToDelete([solo], solo)).toHaveLength(1)
  })
})
