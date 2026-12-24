import { useEffect, useRef, useState } from 'react'
import { formatRateDigits, rateFromDigits, rateToDigits, RATE_MAX_DIGITS } from '../lib/yieldRates'

interface YieldRateInputProps {
  rate: number
  onCommit: (rate: number) => void
}

/**
 * Campo de la tasa EA: solo dígitos, con el punto antes de los dos últimos (940 → 9.40).
 *
 * Antes: guardaba un número y al re-renderizar mostraba `String(rate)`, así que `9.40` volvía a
 * `9.4` (el cero se perdía) y un temporizador de 1,2 s competía con la escritura (no dejaba
 * escribir el cero). Además se podía teclear cualquier cosa y se descartaba en silencio.
 *
 * Ahora: el borrador son los dígitos, se formatea a la vista, lo que supera el tope se rechaza
 * al teclear (no en silencio) y el valor se guarda al salir del campo o con Enter.
 */
export function YieldRateInput({ rate, onCommit }: YieldRateInputProps) {
  const [digits, setDigits] = useState<string | null>(null)
  const digitsRef = useRef<string | null>(null)
  const rateRef = useRef(rate)
  const onCommitRef = useRef(onCommit)
  const inputRef = useRef<HTMLInputElement | null>(null)

  useEffect(() => {
    rateRef.current = rate
    onCommitRef.current = onCommit
  })

  const commit = () => {
    const pending = digitsRef.current
    if (pending === null) return
    digitsRef.current = null
    setDigits(null)
    const value = rateFromDigits(pending)
    if (value !== undefined && value !== rateRef.current) onCommitRef.current(value)
  }

  // Guarda también si el usuario cierra la pestaña o cambia de pantalla sin salir del campo.
  useEffect(() => {
    window.addEventListener('pagehide', commit)
    return () => {
      window.removeEventListener('pagehide', commit)
      commit()
    }
  }, [])

  const visible = formatRateDigits(digits ?? rateToDigits(rate))

  return (
    <input
      ref={inputRef}
      className="yield-rate-input"
      inputMode="numeric"
      aria-label="Rendimiento anual (EA)"
      autoComplete="off"
      size={Math.max(visible.length, 4)}
      value={visible}
      onFocus={(event) => event.currentTarget.select()}
      onChange={(event) => {
        const onlyDigits = event.target.value.replace(/\D/g, '').replace(/^0+(?=\d)/, '')
        // Se rechaza al teclear: ni más dígitos de los posibles ni valores por encima del tope.
        if (onlyDigits.length > RATE_MAX_DIGITS || rateFromDigits(onlyDigits) === undefined) return
        digitsRef.current = onlyDigits
        setDigits(onlyDigits)
        requestAnimationFrame(() => {
          const input = inputRef.current
          if (input) input.setSelectionRange(input.value.length, input.value.length)
        })
      }}
      onBlur={commit}
      onKeyDown={(event) => {
        if (event.key === 'Enter') {
          event.preventDefault()
          event.currentTarget.blur()
        }
        if (event.key === 'Escape') {
          digitsRef.current = null
          setDigits(null)
          event.currentTarget.blur()
        }
      }}
    />
  )
}
