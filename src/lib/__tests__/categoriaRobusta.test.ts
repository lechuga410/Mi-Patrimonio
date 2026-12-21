// Blindaje contra el fallo real del 21 de diciembre de 2026: un texto con la codificación
// rota ("Salida hacia inversión" guardado con la "ó" perdida) hacía que la pata de salida de
// un aporte se contara como ENTRADA, inflando la cuenta (73.073 -> 4.557.183) y con ella el
// patrimonio total, hasta dar por alcanzada una meta de 5.000.000 que no se llegó.
import { describe, expect, it } from 'vitest'
import type { Movement } from '../../types'
import { DEPOSIT_OUTFLOW_CATEGORY, isDepositOutflow, matchesCategory, signedFlowAmount } from '../investmentFlows'
import { calculateMovementSummary } from '../finance'

// El carácter de reemplazo se construye aquí para no depender de escapes en el archivo.
const ROTO = String.fromCharCode(0xfffd)
const salida = (category: string): Movement => ({
  id: 'salida',
  title: `Salida hacia inversión · Aporte`,
  date: '2026-12-21',
  amount: 2082034,
  direction: 'transfer',
  category,
  investmentId: 'cuenta',
})

describe('una categoría con la codificación rota no cambia el signo', () => {
  it('reconoce la pata de salida aunque la vocal venga perdida', () => {
    expect(isDepositOutflow(salida(DEPOSIT_OUTFLOW_CATEGORY))).toBe(true)
    expect(isDepositOutflow(salida(`Salida hacia inversi${ROTO}n`))).toBe(true)
    expect(isDepositOutflow(salida('SALIDA HACIA INVERSION'))).toBe(true)
    expect(isDepositOutflow(salida('salida hacia inversión'))).toBe(true)
  })

  it('la salida SIEMPRE resta (antes se sumaba por el texto roto)', () => {
    expect(signedFlowAmount(salida(DEPOSIT_OUTFLOW_CATEGORY))).toBe(-2082034)
    expect(signedFlowAmount(salida(`Salida hacia inversi${ROTO}n`))).toBe(-2082034)
  })

  it('no confunde otras categorías', () => {
    expect(isDepositOutflow(salida('Aporte a inversión'))).toBe(false)
    expect(isDepositOutflow(salida('Salida hacia otro sitio'))).toBe(false)
    expect(matchesCategory(undefined, DEPOSIT_OUTFLOW_CATEGORY)).toBe(false)
  })

  it('la pareja de un aporte interno no cuenta como transferencia aunque venga rota', () => {
    const pareja: Movement[] = [
      { ...salida(`Salida hacia inversi${ROTO}n`), id: 'b', relatedMovementId: 'a' },
      { ...salida('Aporte a inversión'), id: 'a', direction: 'transfer', relatedMovementId: 'b', amount: 2082034 },
    ]
    expect(calculateMovementSummary(pareja).transfer).toBe(0)
  })
})
