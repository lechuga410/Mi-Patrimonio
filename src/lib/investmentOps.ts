// Operaciones sobre inversiones y movimientos (extraído de src/App.tsx sin cambios de comportamiento).
import type { Investment, Movement } from '../types'
import { createMovement } from './finance'
import { AVAILABLE_ACCOUNT_ID, WITHDRAWAL_RECEIVED_CATEGORY } from './investmentFlows'

export const applyValueDeltas = (investments: Investment[], deltas: Map<string, number>): Investment[] =>
  investments.map((investment) => {
    const delta = deltas.get(investment.id)
    if (!delta) return investment
    const value = Math.max(investment.value + delta, 0)
    return {
      ...investment,
      value,
      monthlyIncome: investment.type === 'Disponible' ? 0 : (value * (investment.annualYield / 100)) / 12,
    }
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
