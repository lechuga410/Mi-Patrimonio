// Ruteo por hash (extraído de src/App.tsx sin cambios de comportamiento).

export type SectionId = 'dashboard' | 'investments' | 'trading' | 'achievements' | 'new-investment' | 'investment-detail' | 'movements' | 'projections'

export interface AppRoute {
  section: SectionId
  investmentId?: string
}

export function readRoute(): AppRoute {
  const hash = window.location.hash.replace(/^#\/?/, '')
  const investmentMatch = hash.match(/^investment\/(.+)$/)
  if (investmentMatch) {
    try {
      return { section: 'investment-detail', investmentId: decodeURIComponent(investmentMatch[1]) }
    } catch {
      return { section: 'investments' }
    }
  }

  const validSections: SectionId[] = ['dashboard', 'investments', 'trading', 'achievements', 'new-investment', 'movements', 'projections']
  return validSections.includes(hash as SectionId) ? { section: hash as SectionId } : { section: 'dashboard' }
}
