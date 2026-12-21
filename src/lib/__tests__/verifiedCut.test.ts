// Caso real del 21 de diciembre: el usuario confirmó un saldo de 2.335.110 con movimientos de
// 2.242.055 y la app mostró 93.062 de rendimiento acumulado, aunque parte era capital previo.
import { describe, expect, it } from 'vitest'
import { earnedForCut, principalForCut } from '../verifiedCut'

const base = { recordedContributions: 2242055, storedValue: 2242055 }

describe('capital del saldo confirmado', () => {
  it('con rendimiento declarado, el capital es el saldo menos ese rendimiento', () => {
    // El usuario declara 30.000 de rendimiento real en su Cajita.
    expect(principalForCut({ ...base, balance: 2335110, earned: 30000 })).toBe(2305110)
    expect(earnedForCut(2335110, 2305110)).toBe(30000)
  })

  it('sin rendimiento declarado se conserva la regla anterior', () => {
    expect(principalForCut({ ...base, balance: 2335110 })).toBe(2242055)
    expect(principalForCut({ ...base, balance: 1000000 })).toBe(1000000)
  })

  it('nunca devuelve capital negativo ni mayor que el saldo', () => {
    expect(principalForCut({ ...base, balance: 100000, earned: 500000 })).toBe(0)
    expect(principalForCut({ ...base, balance: 100000, earned: 0 })).toBe(100000)
    expect(principalForCut({ ...base, balance: -5, earned: 10 })).toBe(0)
  })

  it('un rendimiento que no es número válido no rompe el cálculo', () => {
    expect(principalForCut({ ...base, balance: 2335110, earned: Number.NaN })).toBe(2242055)
  })

  it('si el capital guardado ya trae capital sin registrar, se respeta al no declarar rendimiento', () => {
    // Cuenta con 500.000 guardados y solo 200.000 de movimientos: 300.000 son capital previo.
    expect(principalForCut({ balance: 550000, recordedContributions: 200000, storedValue: 500000 })).toBe(500000)
  })
})
