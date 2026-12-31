interface InstallPrompt extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

let pendingPrompt: InstallPrompt | null = null
let installed = false

export function initializePwa() {
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault()
    pendingPrompt = event as InstallPrompt
    window.dispatchEvent(new Event('mama-install-available'))
  })
  window.addEventListener('appinstalled', () => {
    pendingPrompt = null
    installed = true
    window.dispatchEvent(new Event('mama-install-available'))
  })
  if (import.meta.env.PROD && 'serviceWorker' in navigator) {
    const register = () => {
      void navigator.serviceWorker.register('/sw.js').catch((error: unknown) => {
        console.warn('Installation hors ligne indisponible', error)
      })
    }
    if (document.readyState === 'complete') register()
    else window.addEventListener('load', register, { once: true })
  }
}

export function canInstallPwa() {
  return !installed && pendingPrompt !== null
}

export async function installPwa() {
  const prompt = pendingPrompt
  if (!prompt) return
  await prompt.prompt()
  await prompt.userChoice
  pendingPrompt = null
  window.dispatchEvent(new Event('mama-install-available'))
}
