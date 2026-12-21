import type { Investment, Movement } from '../types'

export const WITHDRAWAL_CATEGORY = 'Retiro de inversión'
// Pata de salida de un aporte que sale de una cuenta propia: resta del origen SIN contar como gasto.
export const DEPOSIT_OUTFLOW_CATEGORY = 'Salida hacia inversión'
// Marcador: la cuenta "Dinero disponible" se crea al guardar si aún no existe.
export const AVAILABLE_ACCOUNT_ID = '__available__'
export const WITHDRAWAL_RECEIVED_CATEGORY = 'Retiro recibido'

/** Normaliza una categoría para compararla: sin tildes, sin eñe y sin caracteres de reemplazo. */
export const normalizeCategory = (value: string | undefined): string =>
  (value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\uFFFD/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim()

// Aportes y retiros recibidos suman; retiros y gastos pagados desde la cuenta restan.
export const isInvestmentFlow = (movement: Movement, investment: Pick<Investment, 'id'>) =>
  movement.investmentId === investment.id
  && (movement.direction === 'transfer' || movement.direction === 'withdrawal' || movement.direction === 'expense' || movement.direction === 'income')

/**
 * Compara categorías sin depender de la codificación: quita tildes, la eñe y los
 * caracteres de reemplazo (U+FFFD) que deja un texto mal codificado.
 * Un dato con la codificación rota NO debe cambiar el signo de un flujo (caso real:
 * "Salida hacia inversión" guardada como "Salida hacia inversi\uFFFDn" infló una cuenta).
 * Cada carácter de reemplazo se compara como una letra opcional, porque ocupa el lugar
 * de la letra que se perdió (normalmente la vocal con tilde).
 */
export const matchesCategory = (category: string | undefined, target: string): boolean => {
  if (normalizeCategory(category) === normalizeCategory(target)) return true
  const raw = category ?? ''
  if (!raw.includes('\uFFFD')) return false
  const escapar = (texto: string) => texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const patron = raw
    .split('\uFFFD')
    .map((parte) => escapar(parte).replace(/\s+/g, '\\s+'))
    .join('.?')
  return new RegExp(`^${patron}$`, 'i').test(escapar(target))
}

export const isDepositOutflow = (movement: Movement): boolean =>
  matchesCategory(movement.category, DEPOSIT_OUTFLOW_CATEGORY)

export const isWithdrawalReceipt = (movement: Movement): boolean =>
  matchesCategory(movement.category, WITHDRAWAL_RECEIVED_CATEGORY)

export const signedFlowAmount = (movement: Movement) =>
  isDepositOutflow(movement) || movement.direction === 'withdrawal' || movement.direction === 'expense'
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
