// Operaciones sobre inversiones y movimientos (extraído de src/App.tsx sin cambios de comportamiento).
import type { Investment, Movement } from '../types'
import { createMovement } from './finance'
import { AVAILABLE_ACCOUNT_ID, DEPOSIT_OUTFLOW_CATEGORY, WITHDRAWAL_RECEIVED_CATEGORY } from './investmentFlows'

export const applyValueDeltas = (investments: Investment[], deltas: Map<string, number>): Investment[] =>
  investments.map((investment) => {
    const delta = deltas.get(investment.id)
    if (!delta) return investment
    const value = Math.max(investment.value + delta, 0)
    return { ...investment, value }
  })

// Un retiro resta de la inversión origen y, si hay destino, suma ese mismo monto al dinero disponible.
export const withWithdrawalReceipt = (withdrawal: Movement, destinationInvestmentId?: string): Movement[] => {
  if (!destinationInvestmentId) return [withdrawal]
  const received = createMovement({
    title: `Retiro recibido · ${withdrawal.title}`,
    amount: withdrawal.amount,
    direction: 'transfer',
    category: WITHDRAWAL_RECEIVED_CATEGORY,
    date: withdrawal.date,
    time: withdrawal.time,
    investmentId: destinationInvestmentId,
    sourceFile: withdrawal.sourceFile,
  })
  return [
    { ...withdrawal, relatedMovementId: withdrawal.relatedMovementId ?? received.id },
    { ...received, relatedMovementId: withdrawal.id },
  ]
}

// Espejo del retiro: un aporte que sale de una cuenta propia RESTA de esa cuenta y suma a la
// inversión destino. El total del patrimonio no cambia y no se cuenta como gasto.
export const withDepositSource = (deposit: Movement, sourceInvestmentId?: string): Movement[] => {
  if (!sourceInvestmentId || sourceInvestmentId === deposit.investmentId) return [deposit]
  const outflow = createMovement({
    title: `Salida hacia inversión · ${deposit.title}`,
    amount: deposit.amount,
    direction: 'transfer',
    category: DEPOSIT_OUTFLOW_CATEGORY,
    date: deposit.date,
    time: deposit.time,
    investmentId: sourceInvestmentId,
    sourceFile: deposit.sourceFile,
  })
  return [
    { ...deposit, relatedMovementId: deposit.relatedMovementId ?? outflow.id },
    { ...outflow, relatedMovementId: deposit.id },
  ]
}

// Patas de un movimiento interno (retiro o salida de aporte): se borran juntas para no descuadrar saldos.
const isInternalLeg = (item: Movement) =>
  item.direction === 'withdrawal'
  || item.category === WITHDRAWAL_RECEIVED_CATEGORY
  || item.category === DEPOSIT_OUTFLOW_CATEGORY

/** Movimientos a borrar cuando se elimina `target`: él mismo y su pareja interna ligada. */
export const movementsToDelete = (movements: Movement[], target: Movement): Movement[] =>
  movements.filter((item) =>
    item.id === target.id
    || ((isInternalLeg(target) || isInternalLeg(item))
      && (item.id === target.relatedMovementId || item.relatedMovementId === target.id)),
  )

// Sustituye el marcador de "Dinero disponible" por la cuenta real, creándola si todavía no existe.
export const resolveAvailableAccount = (investments: Investment[], movements: Movement[]): { investments: Investment[]; movements: Movement[] } => {
  if (!movements.some((movement) => movement.investmentId === AVAILABLE_ACCOUNT_ID)) return { investments, movements }
  let account = investments.find((investment) => investment.type.toLowerCase() === 'disponible')
  let nextInvestments = investments
  if (!account) {
    account = {
      id: crypto.randomUUID(),
      name: 'Dinero disponible',
      institution: 'Cuenta de ahorros',
      type: 'Disponible',
      value: 0,
      growth: 0,
      monthlyIncome: 0,
      annualYield: 0,
      status: 'real',
      accent: '#a78bfa',
      date: movements.find((movement) => movement.investmentId === AVAILABLE_ACCOUNT_ID)?.date ?? new Date().toISOString().slice(0, 10),
    }
    nextInvestments = [...investments, account]
  }
  const accountId = account.id
  return {
    investments: nextInvestments,
    movements: movements.map((movement) => movement.investmentId === AVAILABLE_ACCOUNT_ID ? { ...movement, investmentId: accountId } : movement),
  }
}
