import { describe, expect, it } from 'vitest'
import { resolveIncomeAccountId, isAvailableAccount, AVAILABLE_ACCOUNT_ID } from '../investmentFlows'
import type { Investment } from '../../types'

const cuenta = (type: string, id = 'a1') => ({ id, type } as Investment)

describe('resolveIncomeAccountId (ruteo único de ingresos)', () => {
  it('explicito "none" no asigna cuenta', () => {
    expect(resolveIncomeAccountId('none', [])).toBeUndefined()
  })
  it('cuenta elegida gana', () => {
    expect(resolveIncomeAccountId('inv-9', [cuenta('Disponible')])).toBe('inv-9')
  })
  it('auto-asigna la disponible existente (case-insensitive)', () => {
    expect(resolveIncomeAccountId(undefined, [cuenta('disponible', 'disp-1')])).toBe('disp-1')
    expect(resolveIncomeAccountId('', [cuenta('DISPONIBLE', 'disp-2')])).toBe('disp-2')
  })
  it('sin disponible devuelve el marcador', () => {
    expect(resolveIncomeAccountId(undefined, [])).toBe(AVAILABLE_ACCOUNT_ID)
  })
  it('isAvailableAccount ignora mayúsculas', () => {
    expect(isAvailableAccount(cuenta('Disponible'))).toBe(true)
    expect(isAvailableAccount(cuenta('INVERSIÓN'))).toBe(false)
  })
})
