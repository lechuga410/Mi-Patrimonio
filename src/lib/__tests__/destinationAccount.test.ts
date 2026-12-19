import { describe, expect, it } from 'vitest'
import { matchDestinationAccountId } from '../investmentFlows'
import type { Investment } from '../../types'

const account = (id: string, name: string, type = 'Inversión', institution = ''): Investment => ({
  id, name, institution, type, value: 0, growth: 0, monthlyIncome: 0, annualYield: 0, status: 'real', accent: '#000', date: '2026-01-01',
})

describe('matchDestinationAccountId: a qué cuenta entra un aporte', () => {
  it('asigna la cuenta cuando su nombre aparece en la descripción', () => {
    const investments = [account('a', 'Cajita Nu', 'Inversión', 'Nu')]
    expect(matchDestinationAccountId(investments, 'Agregaste dinero a tu Cajita', 'Nu')).toBe('a')
  })

  it('ignora acentos y mayúsculas', () => {
    const investments = [account('a', 'Ahorro Programado'), account('b', 'Inversión Éxito')]
    expect(matchDestinationAccountId(investments, 'agregaste dinero a tu inversion exito')).toBe('b')
  })

  it('con una sola cuenta posible la usa (el aporte tiene que entrar a alguna)', () => {
    const investments = [account('a', 'Mi ahorro'), account('d', 'Dinero disponible', 'Disponible')]
    expect(matchDestinationAccountId(investments, 'Agregaste dinero a tu Cajita', 'Nu')).toBe('a')
  })

  it('nunca elige la cuenta disponible', () => {
    const investments = [account('d', 'Nu disponible', 'Disponible'), account('a', 'Cajita')]
    expect(matchDestinationAccountId(investments, 'Agregaste dinero a tu Cajita', 'Nu')).toBe('a')
  })

  it('con varias cuentas y ninguna coincidencia no inventa', () => {
    const investments = [account('a', 'Fiduciaria'), account('b', 'CDT')]
    expect(matchDestinationAccountId(investments, 'Agregaste dinero a tu Cajita')).toBeUndefined()
  })

  it('sin cuentas candidatas devuelve indefinido', () => {
    expect(matchDestinationAccountId([account('d', 'Dinero disponible', 'Disponible')], 'Agregaste dinero a tu Cajita')).toBeUndefined()
  })
})
