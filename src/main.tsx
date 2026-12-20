import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { pullRemoteState } from './lib/remoteState'

const root = createRoot(document.getElementById('root')!)

// Antes de montar: traemos el estado de la base. La app arranca ya con tus datos y,
// si la base está vacía pero este navegador tenía datos, los sube sola (migración).
// Si el servidor no responde, la app arranca igual con la copia local.
pullRemoteState()
  .catch(() => 'offline')
  .finally(() => {
    root.render(
      <StrictMode>
        <App />
      </StrictMode>,
    )
  })
