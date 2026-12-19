import { describe, expect, it } from 'vitest'
import { capImportedWithdrawals } from '../financialImport'
import type { ImportedTransaction } from '../financialImport'

let seq = 0
const tx = (over: Partial<ImportedTransaction>): ImportedTransaction => ({
  id: `t${(seq += 1)}`,
  date: '2026-12-01',
  time: '',
  title: 'x',
  amount: '100',
  direction: 'withdrawal',
  category: 'c',
  institution: '',
  account: '',
  annualYield: '',
  confidence: 'high',
  sourceFile: 'f',
  duplicate: false,
  ...over,
})

describe('capImportedWithdrawals (H15 en el importador)', () => {
  it('recorta un retiro mayor al saldo disponible', () => {
    const out = capImportedWithdrawals([tx({ amount: '5000', investmentId: 'a' })], new Map([['a', 2000]]))
    expect(out).toHaveLength(1)
    expect(Number(out[0].amount)).toBe(2000)
  })
  it('dos retiros comparten el mismo saldo en orden', () => {
    const out = capImportedWithdrawals([
      tx({ amount: '1500', investmentId: 'a' }),
      tx({ amount: '1500', investmentId: 'a' }),
    ], new Map([['a', 2000]]))
    expect(out.map((transaction) => Number(transaction.amount))).toEqual([1500, 500])
  })
  it('un aporte dentro del lote aumenta el saldo disponible', () => {
    const out = capImportedWithdrawals([
      tx({ amount: '1000', direction: 'transfer', investmentId: 'a' }),
      tx({ amount: '2500', direction: 'withdrawal', investmentId: 'a' }),
    ], new Map([['a', 2000]]))
    expect(out).toHaveLength(2)
    expect(Number(out[1].amount)).toBe(2500)
  })
  it('descarta el retiro que queda en cero', () => {
    const out = capImportedWithdrawals([tx({ amount: '900', investmentId: 'a' })], new Map())
    expect(out).toHaveLength(0)
  })
  it('no toca transacciones sin cuenta ni gastos', () => {
    const expense = tx({ direction: 'expense', amount: '300', investmentId: 'a' })
    const orphan = tx({ direction: 'withdrawal' })
    const out = capImportedWithdrawals([expense, orphan], new Map([['a', 1000]]))
    expect(out).toHaveLength(2)
    expect(out[0]).toBe(expense)
    expect(out[1]).toBe(orphan)
  })
})
