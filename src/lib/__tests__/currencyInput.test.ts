import { describe, expect, it } from 'vitest'
import { parseCopAmount } from '../currencyInput'

describe('parseCopAmount', () => {
  it('parsea el formato del README con separador de miles', () => {
    expect(parseCopAmount('3.209,78')).toBeCloseTo(3209.78)
  })
  it('parsea miles sin decimales', () => {
    expect(parseCopAmount('1.000')).toBe(1000)
  })
  it('parsea coma decimal sola', () => {
    expect(parseCopAmount('1,5')).toBeCloseTo(1.5)
  })
  it('devuelve undefined con texto inválido', () => {
    expect(parseCopAmount('abc')).toBeUndefined()
  })
  it('acepta cero', () => {
    expect(parseCopAmount('0')).toBe(0)
  })
})
