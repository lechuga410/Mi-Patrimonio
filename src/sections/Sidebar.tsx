// Barra lateral de navegación (extraído de src/App.tsx sin cambios de comportamiento).

import { NavIcon } from '../components/NavIcon'
import { ProfessionCrew } from '../components/ProfessionCrew'
import { sections } from '../lib/sections'
import type { SectionId } from '../lib/navigation'

interface SidebarProps {
  activeSection: SectionId
  navigateTo: (section: SectionId, investmentId?: string) => void
  onOpenImport: () => void
  onExport: () => void
  hasData: boolean
  now: Date
}

export function Sidebar({ activeSection, navigateTo, onOpenImport, onExport, hasData }: SidebarProps) {
  const navSection = activeSection === 'investment-detail' ? 'investments' : activeSection

  return (
    <aside className="sidebar">
      <div className="brand-cluster">
        <button type="button" className="brand" aria-label="Ir al dashboard" onClick={() => navigateTo('dashboard')}>
          <svg className="brand-hourglass" viewBox="0 0 40 56" role="img" aria-label="Rastreo Patrimonial">
            <defs>
              <clipPath id="hg-top"><path d="M9 8h22c0 9-7 14-10 20h-2C16 22 9 17 9 8z" /></clipPath>
              <clipPath id="hg-bottom"><path d="M19 28h2c3 6 10 11 10 20H9c0-9 7-14 10-20z" /></clipPath>
              <linearGradient id="hg-sand" x1="0" x2="1" y1="0" y2="1">
                <stop offset="0" stopColor="#f6d27a" />
                <stop offset="1" stopColor="#c8932f" />
              </linearGradient>
              <linearGradient id="hg-cap" x1="0" x2="0" y1="0" y2="1">
                <stop offset="0" stopColor="#4a6b8a" />
                <stop offset="1" stopColor="#1f3a57" />
              </linearGradient>
              <linearGradient id="hg-glass-fill" x1="0" x2="1" y1="0" y2="0">
                <stop offset="0" stopColor="#9fc4e8" stopOpacity="0.35" />
                <stop offset="0.5" stopColor="#ffffff" stopOpacity="0.08" />
                <stop offset="1" stopColor="#9fc4e8" stopOpacity="0.3" />
              </linearGradient>
            </defs>
            <path className="hg-glass-body" d="M9 8c0 9 7 14 10 20-3 6-10 11-10 20h22c0-9-7-14-10-20 3-6 10-11 10-20z" />
            <g clipPath="url(#hg-top)"><rect className="hg-sand-top" x="8" y="8" width="24" height="20" /></g>
            <g clipPath="url(#hg-bottom)"><path className="hg-sand-bottom" d="M20 31L33 48H7z" /></g>
            <line className="hg-stream" x1="20" x2="20" y1="27" y2="47" />
            <circle className="hg-grain g1" cx="20" cy="28" r="0.9" />
            <circle className="hg-grain g2" cx="19.4" cy="28" r="0.8" />
            <circle className="hg-grain g3" cx="20.6" cy="28" r="0.8" />
            <path className="hg-glass-edge" d="M9 8c0 9 7 14 10 20-3 6-10 11-10 20h22c0-9-7-14-10-20 3-6 10-11 10-20z" />
            <path className="hg-shine" d="M12 11c.4 4 2.600 6.500 4.500 9" />
            <rect className="hg-cap" x="4" y="2.500" width="32" height="5.500" rx="2.500" />
            <rect className="hg-cap" x="4" y="48" width="32" height="5.500" rx="2.500" />
            <path className="hg-pillar" d="M6.500 8v40M33.500 8v40" />
          </svg>
        </button>
        <ProfessionCrew compact />
        <div className="brand-actions" aria-label="Acciones de documentos">
          <button type="button" className="button button-primary import-trigger" onClick={onOpenImport}>
            <span aria-hidden="true">↓</span> Importar documentos
          </button>
          <button type="button" className="button button-light" onClick={onExport} disabled={!hasData}>
            <span aria-hidden="true">↑</span> Exportar datos
          </button>
        </div>
      </div>

      <div className="sky" aria-hidden="true">
        <span className="sky-sun" />
        <span className="sky-cloud c1" /><span className="sky-cloud c2" /><span className="sky-cloud c3" /><span className="sky-cloud c4" />
        <div className="sky-plane">
          <span className="sky-contrail" />
          <svg viewBox="0 0 64 24"><path d="M2 12c0-1.500 6-3 12-3h14L20 1h4l14 8h12c6 0 12 1.500 12 3s-6 3-12 3H38l-14 8h-4l8-8H14C8 15 2 13.500 2 12z" /><path className="sky-plane-windows" d="M46 11.200h8M36 11.200h6" /></svg>
        </div>
      </div>
      <nav className="nav" aria-label="Navegación principal">
        {sections.map(({ id, label, icon }) => (
          <button
            key={id}
            type="button"
            className={`${navSection === id ? 'nav-item active' : 'nav-item'}${id === 'new-investment' ? ' nav-item-register' : ''}`}
            data-label={label}
            aria-label={label}
            aria-current={navSection === id ? 'page' : undefined}
            onClick={() => navigateTo(id)}
          >
            <NavIcon name={icon} />
            <span className="nav-label" aria-hidden="true">{label}</span>
          </button>
        ))}
      </nav>

      <div className="sidebar-footer">
        <span className="local-indicator" />
        <div><strong>Espacio privado</strong><small>Tus datos solo están en este navegador.</small></div>
      </div>
    </aside>
  )
}
