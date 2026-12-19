// Carga de colecciones persistidas en localStorage (extraído de src/App.tsx).

export const loadCollection = <T extends { id: string }>(key: string, exampleIds: string[]): T[] => {
  try {
    const stored = localStorage.getItem(key)
    if (!stored) return []
    const parsed: unknown = JSON.parse(stored)
    if (!Array.isArray(parsed)) return []
    return parsed.filter((item): item is T => Boolean(item && typeof item.id === 'string' && !exampleIds.includes(item.id)))
  } catch (error) {
    console.error(`No se pudieron leer los datos locales (${key}).`, error)
    return []
  }
}

export const investmentExamples = ['nu-cajita', 'meta-ahorro', 'cuenta-banco']
export const movementExamples = ['mov-1', 'mov-2', 'mov-3', 'mov-4', 'mov-5', 'mov-6']
