import { describe, expect, it } from 'vitest'
import { removePatrimonialGoal } from '../patrimonialGoals'
import type { PatrimonialGoal } from '../patrimonialGoals'

const goal = (id: string, targetAmount = 100): PatrimonialGoal => ({ id, targetAmount, createdAt: '2026-12-19T12:00:00.000Z' })

describe('removePatrimonialGoal', () => {
  it('elimina solo la meta indicada', () => {
    const goals = [goal('a'), goal('b')]
    const out = removePatrimonialGoal(goals, 'a')
    expect(out).toHaveLength(1)
    expect(out[0].id).toBe('b')
  })
  it('devuelve la misma referencia si el id no existe', () => {
    const goals = [goal('a')]
    expect(removePatrimonialGoal(goals, 'zzz')).toBe(goals)
  })
  it('puede eliminar una meta ya alcanzada', () => {
    const achieved: PatrimonialGoal = { ...goal('c'), achievedAt: '2026-12-19T13:00:00.000Z' }
    expect(removePatrimonialGoal([achieved], 'c')).toHaveLength(0)
  })
})
