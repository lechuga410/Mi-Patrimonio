import { useEffect, useState } from 'react'

const TICK_INTERVAL_MS = 1_000

// Reloj de la app: tick de 1s (solo con la pestaña visible) + refresco al
// recuperar foco/visibilidad y al recibir eventos de localStorage de otras pestañas.
// onStorageKey debe ser estable (useCallback con deps [] en el consumidor).
export function useNowTick(onStorageKey: (key: string) => void) {
  const [now, setNow] = useState(() => new Date())

  useEffect(() => {
    const refreshNow = () => setNow(new Date())
    const refreshStoredData = (event: StorageEvent) => {
      if (event.key) onStorageKey(event.key)
    }
    const interval = window.setInterval(() => {
      if (document.visibilityState === 'visible') refreshNow()
    }, TICK_INTERVAL_MS)
    const refreshWhenVisible = () => {
      if (document.visibilityState === 'visible') refreshNow()
    }
    window.addEventListener('focus', refreshNow)
    window.addEventListener('storage', refreshStoredData)
    document.addEventListener('visibilitychange', refreshWhenVisible)
    return () => {
      window.clearInterval(interval)
      window.removeEventListener('focus', refreshNow)
      window.removeEventListener('storage', refreshStoredData)
      document.removeEventListener('visibilitychange', refreshWhenVisible)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- onStorageKey es estable por contrato
  }, [])

  return now
}
