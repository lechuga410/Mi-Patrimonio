import type { Investment, Movement } from '../types'

export const WITHDRAWAL_CATEGORY = 'Retiro de inversión'
// Pata de salida de un aporte que sale de una cuenta propia: resta del origen SIN contar como gasto.
export const DEPOSIT_OUTFLOW_CATEGORY = 'Salida hacia inversión'
// Marcador: la cuenta "Dinero disponible" se crea al guardar si aún no existe.
export const AVAILABLE_ACCOUNT_ID = '__available__'
export const WITHDRAWAL_RECEIVED_CATEGORY = 'Retiro recibido'

// Aportes y retiros recibidos suman; retiros y gastos pagados desde la cuenta restan.
export const isInvestmentFlow = (movement: Movement, investment: Pick<Investment, 'id'>) =>
  movement.investmentId === investment.id
  && (movement.direction === 'transfer' || movement.direction === 'withdrawal' || movement.direction === 'expense' || movement.direction === 'income')

export const signedFlowAmount = (movement: Movement) =>
  movement.category === DEPOSIT_OUTFLOW_CATEGORY || movement.direction === 'withdrawal' || movement.direction === 'expense'
    ? -movement.amount
    : movement.amount

export const affectsInvestment = (movement: Pick<Movement, 'direction' | 'investmentId'>) =>
  Boolean(movement.investmentId)
  && (movement.direction === 'transfer' || movement.direction === 'withdrawal' || movement.direction === 'expense' || movement.direction === 'income')

export const isAvailableAccount = (investment: Pick<Investment, 'type'>) =>
  investment.type.toLocaleLowerCase() === 'disponible'

// Cuenta donde aterriza un ingreso: la elegida, o la cuenta disponible, o el marcador a crear.
// 'none' significa explícitamente "no asignar a ninguna cuenta".
export function resolveIncomeAccountId(
  chosen: string | undefined,
  investments: Investment[],
): string | undefined {
  if (chosen === 'none') return undefined
  if (chosen) return chosen
  return investments.find(isAvailableAccount)?.id ?? AVAILABLE_ACCOUNT_ID
}

const normalizeWords = (value: string) =>
  value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()

/**
 * Cuenta que RECIBE un aporte (dirección 'transfer').
 * Coincide por palabras del nombre de la cuenta (≥3 letras) contra la descripción del
 * movimiento; si no hay coincidencia y solo existe una cuenta posible, la usa: un aporte
 * tiene que entrar a alguna. Nunca devuelve una cuenta de tipo "disponible".
 */
export function matchDestinationAccountId(
  investments: Investment[],
  text: string,
  institution?: string,
): string | undefined {
  const candidates = investments.filter((investment) => !isAvailableAccount(investment))
  if (!candidates.length) return undefined
  const haystack = normalizeWords(`${text} ${institution ?? ''}`)
  if (!haystack) return candidates.length === 1 ? candidates[0].id : undefined

  let best: { id: string; score: number } | undefined
  for (const candidate of candidates) {
    const words = normalizeWords(candidate.name).split(' ').filter((word) => word.length >= 3)
    const score = words.reduce((total, word) => (haystack.includes(word) ? total + word.length : total), 0)
    if (score > 0 && (!best || score > best.score)) best = { id: candidate.id, score }
  }
  if (best) return best.id
  return candidates.length === 1 ? candidates[0].id : undefined
}
