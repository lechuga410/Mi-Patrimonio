// Icono de navegación (extraído de src/App.tsx sin cambios de comportamiento).

export function NavIcon({ name }: { name: 'grid' | 'wallet' | 'chart' | 'star' | 'add' | 'arrows' | 'target' }) {
  const paths = {
    grid: <><rect x="3" y="3" width="7" height="7" rx="1.5" /><rect x="14" y="3" width="7" height="7" rx="1.5" /><rect x="3" y="14" width="7" height="7" rx="1.5" /><rect x="14" y="14" width="7" height="7" rx="1.5" /></>,
    wallet: <><rect x="3" y="5" width="18" height="15" rx="2.5" /><path d="M3 9h18M16 14h2" /><path d="M6 5V4a1 1 0 0 1 1-1h11" /></>,
    chart: <><path d="M4 20V9M9.5 20V4M15 20v-7M20.5 20V7" /><path d="M3 20h18" /></>,
    star: <><path d="M12 3.2l2.6 5.6 6.1.8-4.5 4.2 1.2 6-5.4-3-5.4 3 1.2-6L3.3 9.6l6.1-.8z" /><path d="M8.4 20.2l1.2-4.2M15.6 20.2l-1.2-4.2" /></>,
    add: <><circle cx="12" cy="12" r="9" /><path d="M12 8v8M8 12h8" /></>,
    arrows: <><path d="M7 7h13l-3-3M17 17H4l3 3" /><path d="M20 7v4M4 17v-4" /></>,
    target: <><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="5" /><circle cx="12" cy="12" r="1" /></>,
  }

  return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">{paths[name]}</svg>
}
