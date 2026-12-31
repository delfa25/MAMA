import { useEffect, useState } from 'react'
import { canInstallPwa, installPwa } from './pwaClient'

export function PwaInstallButton() {
  const [, refresh] = useState(0)
  useEffect(() => {
    const update = () => refresh((n) => n + 1)
    window.addEventListener('mama-install-available', update)
    return () => window.removeEventListener('mama-install-available', update)
  }, [])
  const standalone = window.matchMedia('(display-mode: standalone)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  if (standalone) return null
  if (canInstallPwa()) {
    return (
      <button className="pwa-install" type="button" onClick={async () => {
        await installPwa()
      }}>
        Installer MAMA
      </button>
    )
  }
  return ios ? <p className="pwa-help">Pour installer MAMA, ouvre Partager puis « Sur l’écran d’accueil ».</p> : null
}

export function LandscapeHint() {
  const [dismissed, setDismissed] = useState(false)
  useEffect(() => {
    const media = window.matchMedia('(orientation: landscape)')
    const reset = () => { if (media.matches) setDismissed(false) }
    media.addEventListener('change', reset)
    return () => media.removeEventListener('change', reset)
  }, [])
  if (dismissed) return null
  return (
    <div className="landscape-hint" role="dialog" aria-label="Orientation conseillée">
      <div className="landscape-hint-card">
        <span className="landscape-hint-icon" aria-hidden="true">↻</span>
        <strong>Tourne ton appareil</strong>
        <p>MAMA est plus confortable en mode paysage.</p>
        <button type="button" onClick={() => setDismissed(true)}>Continuer en portrait</button>
      </div>
    </div>
  )
}
