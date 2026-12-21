// Reglas del "saldo confirmado" (el corte con el que el usuario ancla su cuenta).
//
// Bug que corrige esto (21/12/2026): la app asumía que TODO lo que sobra por encima de los
// movimientos registrados era rendimiento. Con un saldo confirmado de 2.335.110 y movimientos
// de 2.242.055, mostraba 93.062 de "rendimiento acumulado" — pero parte de ese dinero no era
// rendimiento, era capital que ya estaba en la cuenta (y por eso el número "pegaba un salto").
// Ahora el usuario puede declarar el rendimiento que le muestra su app del banco: el resto se
// toma como capital.

export interface VerifiedCut {
  /** Saldo que el usuario vio en su app del banco. */
  balance: number
  /** Rendimiento acumulado declarado por el usuario (opcional). */
  earned?: number
  /** Suma de los movimientos registrados hasta el corte. */
  recordedContributions: number
  /** Saldo guardado de la cuenta (el de los movimientos, si no hay corte). */
  storedValue: number
}

/**
 * Capital sin rendimiento que corresponde al corte.
 * Con rendimiento declarado: capital = saldo − rendimiento (nunca negativo ni mayor que el saldo).
 * Sin él: se conserva la regla anterior (aportes + capital que los movimientos no explican).
 */
export function principalForCut({ balance, earned, recordedContributions, storedValue }: VerifiedCut): number {
  if (typeof earned === 'number' && Number.isFinite(earned) && earned >= 0) {
    return Math.max(Math.min(balance - earned, Math.max(balance, 0)), 0)
  }
  const untrackedPrincipal = Math.max(storedValue - recordedContributions, 0)
  return Math.min(Math.max(balance, 0), recordedContributions + untrackedPrincipal)
}

/** Rendimiento que corresponde al corte, para mostrarlo tal como lo declara el usuario. */
export function earnedForCut(balance: number, principal: number): number {
  return Math.max(balance - principal, 0)
}
