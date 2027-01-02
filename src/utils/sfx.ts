// Synthétiseur audio minimaliste (Web Audio API, zéro fichier externe)

type AudioWindow = Window & {
  webkitAudioContext?: typeof AudioContext
}

let audioCtx: AudioContext | null = null
let muted = false

function getAudioContext(): AudioContext | null {
  if (muted || typeof window === 'undefined') return null
  const Ctor = window.AudioContext ?? (window as AudioWindow).webkitAudioContext
  if (!Ctor) return null

  if (!audioCtx) {
    audioCtx = new Ctor()
  }
  if (audioCtx.state === 'suspended') {
    void audioCtx.resume().catch(() => {
      // Autoplay bloqué tant qu'aucune interaction utilisateur n'a eu lieu
    })
  }
  return audioCtx
}

export function isSfxMuted(): boolean {
  return muted
}

export function setSfxMuted(nextMuted: boolean): void {
  muted = nextMuted
}

function playTone(
  ctx: AudioContext,
  type: OscillatorType,
  startFreq: number,
  endFreq: number,
  startOffset: number,
  duration: number,
  peakGain: number,
): void {
  const now = ctx.currentTime + startOffset
  const osc = ctx.createOscillator()
  const gain = ctx.createGain()

  osc.type = type
  osc.frequency.setValueAtTime(startFreq, now)
  if (endFreq !== startFreq) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration)
  }

  gain.gain.setValueAtTime(0.0001, now)
  gain.gain.linearRampToValueAtTime(peakGain, now + 0.015)
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration)

  osc.connect(gain)
  gain.connect(ctx.destination)

  osc.start(now)
  osc.stop(now + duration + 0.02)
}

export function playPortal(): void {
  const ctx = getAudioContext()
  if (!ctx) return
  playTone(ctx, 'triangle', 190, 540, 0, 0.34, 0.09)
  playTone(ctx, 'sine', 285, 810, 0.03, 0.3, 0.05)
}

// Pitch qui monte doucement à chaque orbe collecté
export function playOrbCollect(orbIndex: number): void {
  const ctx = getAudioContext()
  if (!ctx) return
  const step = Math.max(0, Math.min(12, orbIndex))
  const freq = 440 * Math.pow(2, step / 12)
  playTone(ctx, 'sine', freq, freq * 1.04, 0, 0.2, 0.1)
  playTone(ctx, 'triangle', freq * 1.5, freq * 1.5, 0.015, 0.14, 0.04)
}

export function playGameStart(): void {
  const ctx = getAudioContext()
  if (!ctx) return
  playTone(ctx, 'triangle', 523.25, 523.25, 0, 0.14, 0.09) // C5
  playTone(ctx, 'triangle', 783.99, 783.99, 0.1, 0.22, 0.09) // G5
}

export function playWin(): void {
  const ctx = getAudioContext()
  if (!ctx) return
  playTone(ctx, 'sine', 523.25, 523.25, 0, 0.18, 0.09) // C5
  playTone(ctx, 'sine', 659.25, 659.25, 0.09, 0.2, 0.09) // E5
  playTone(ctx, 'sine', 783.99, 783.99, 0.18, 0.24, 0.09) // G5
  playTone(ctx, 'triangle', 1046.5, 1046.5, 0.27, 0.38, 0.1) // C6
}

export function playLose(): void {
  const ctx = getAudioContext()
  if (!ctx) return
  playTone(ctx, 'triangle', 392, 349.23, 0, 0.22, 0.08) // G4 -> F4
  playTone(ctx, 'sine', 293.66, 220, 0.18, 0.32, 0.08) // D4 -> A3
}

export function playPistolShot(isTactical = false): void {
  const ctx = getAudioContext()
  if (!ctx) return
  if (isTactical) {
    playTone(ctx, 'sawtooth', 980, 220, 0, 0.11, 0.07)
    playTone(ctx, 'sine', 1480, 420, 0, 0.08, 0.05)
  } else {
    playTone(ctx, 'square', 460, 110, 0, 0.09, 0.06)
    playTone(ctx, 'triangle', 220, 75, 0, 0.07, 0.05)
  }
}

export function playCrossbowShot(isPrecision = false): void {
  const ctx = getAudioContext()
  if (!ctx) return
  if (isPrecision) {
    playTone(ctx, 'triangle', 680, 1200, 0, 0.09, 0.07)
    playTone(ctx, 'sine', 1120, 320, 0.02, 0.14, 0.05)
  } else {
    playTone(ctx, 'triangle', 320, 140, 0, 0.12, 0.08)
    playTone(ctx, 'sine', 190, 95, 0.02, 0.09, 0.05)
  }
}

export function playKnifeSlash(): void {
  const ctx = getAudioContext()
  if (!ctx) return
  playTone(ctx, 'sawtooth', 820, 190, 0, 0.09, 0.055)
  playTone(ctx, 'triangle', 360, 120, 0.01, 0.08, 0.04)
}

export function playPunchSwing(heavy = false): void {
  const ctx = getAudioContext()
  if (!ctx) return
  const duration = heavy ? 0.16 : 0.1
  playTone(ctx, 'triangle', heavy ? 220 : 320, 70, 0, duration, heavy ? 0.08 : 0.055)
}

export function playCoinPickup(): void {
  const ctx = getAudioContext()
  if (!ctx) return
  playTone(ctx, 'sine', 880, 1320, 0, 0.09, 0.075)
  playTone(ctx, 'triangle', 1320, 1760, 0.06, 0.14, 0.06)
}
