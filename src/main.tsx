import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './mobile.css'
import App from './App.tsx'
import { LandscapeHint } from './pwa/pwa'
import { initializePwa } from './pwa/pwaClient'

initializePwa()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
    <LandscapeHint />
  </StrictMode>,
)
