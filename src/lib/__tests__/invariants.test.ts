import { describe, expect, it } from 'vitest'
import { withWithdrawalReceipt } from '../investmentOps'
import { createMovement } from '../finance'
import { signedFlowAmount } from '../investmentFlows'

describe('invariantes de dinero', () => {
  it('un retiro con recibo netea 0 entre cuentas y queda vinculado', () => {
    const withdrawal = createMovement({
      title: 'Retiro', amount: 500_000, direction: 'withdrawal', category: 'Retiro de inversión',
      date: '2026-12-01', time: '12:00', investmentId: 'a',
    })
    const pair = withWithdrawalReceipt(withdrawal, 'b')
    expect(pair).toHaveLength(2)
    expect(pair[1].direction).toBe('transfer')
    expect(pair[1].investmentId).toBe('b')
    expect(pair[0].relatedMovementId).toBe(pair[1].id)
    expect(pair[1].relatedMovementId).toBe(pair[0].id)
    expect(pair.reduce((sum, movement) => sum + signedFlowAmount(movement), 0)).toBe(0)
  })
  it('un retiro sin destino no genera recibo', () => {
    const withdrawal = createMovement({ title: 'Retiro', amount: 100, direction: 'withdrawal', category: 'x', investmentId: 'a' })
    expect(withWithdrawalReceipt(withdrawal)).toHaveLength(1)
  })
  it('createMovement siempre normaliza el monto a positivo', () => {
    expect(createMovement({ title: 'x', amount: -250, direction: 'expense', category: 'y' }).amount).toBe(250)
  })
})
