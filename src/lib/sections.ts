// Secciones de navegación (extraído de src/App.tsx sin cambios de comportamiento).
import type { SectionId } from './navigation'

export const sections: { id: SectionId; label: string; icon: 'grid' | 'wallet' | 'chart' | 'star' | 'add' | 'arrows' | 'target' }[] = [
  { id: 'dashboard', label: 'Dashboard', icon: 'grid' },
  { id: 'investments', label: 'Inversiones', icon: 'wallet' },
  { id: 'trading', label: 'Trading', icon: 'chart' },
  { id: 'achievements', label: 'Logros', icon: 'star' },
  { id: 'new-investment', label: 'Registrar inversión', icon: 'add' },
  { id: 'movements', label: 'Movimientos', icon: 'arrows' },
  { id: 'projections', label: 'Proyecciones', icon: 'target' },
]

