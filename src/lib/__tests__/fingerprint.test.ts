import { describe, expect, it } from 'vitest'
import { transactionFingerprint } from '../financialImport'

const base = { date: '2026-12-19', amount: '3209.78', title: 'Compra Éxito', direction: 'expense' as const }

describe('transactionFingerprint (clave de deduplicación)', () => {
  it('es estable para la misma transacción', () => {
    expect(transactionFingerprint(base)).toBe(transactionFingerprint({ ...base }))
  })
  it('ignora mayúsculas y espacios extra en la descripción', () => {
    expect(transactionFingerprint(base)).toBe(transactionFingerprint({ ...base, title: '  COMPRA   éxito ' }))
  })
  it('distingue montos distintos', () => {
    expect(transactionFingerprint(base)).not.toBe(transactionFingerprint({ ...base, amount: '3209.79' }))
  })
  it('distingue fechas y direcciones distintas', () => {
    expect(transactionFingerprint(base)).not.toBe(transactionFingerprint({ ...base, date: '2026-12-18' }))
    expect(transactionFingerprint(base)).not.toBe(transactionFingerprint({ ...base, direction: 'income' }))
  })
  it('colapsa variantes del GMF 4x1000 en la misma huella', () => {
    const a = transactionFingerprint({ ...base, title: 'GMF 4X1000 CUENTA', direction: 'expense' })
    const b = transactionFingerprint({ ...base, title: 'GMF 4X1000', direction: 'expense' })
    expect(a).toBe(b)
  })
})
