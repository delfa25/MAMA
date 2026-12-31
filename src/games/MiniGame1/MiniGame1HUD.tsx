import { useEffect } from 'react'
import type { MiniGame1HudState } from './constants'

export interface MiniGame1HUDProps {
  hud: MiniGame1HudState
  disableShortcuts: boolean
  onStart: () => void
}

function formatTime(seconds: number): string {
  return `${Math.max(0, seconds).toFixed(1)} s`
}

// HUD minimal du Salon Collecte d'Orbes (sans boutons d'action)
export function MiniGame1HUD({ hud, disableShortcuts, onStart }: MiniGame1HUDProps) {
  useEffect(() => {
    if (disableShortcuts) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Enter' && event.key !== ' ') return
      if (
        event.target instanceof HTMLInputElement ||
        event.target instanceof HTMLTextAreaElement ||
        event.target instanceof HTMLButtonElement
      ) {
        return
      }
      if (hud.phase === 'ready' || hud.phase === 'won' || hud.phase === 'lost') {
        event.preventDefault()
        onStart()
      }
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [hud.phase, disableShortcuts, onStart])

  const isUrgent = hud.phase === 'playing' && hud.timeLeft <= 5

  return (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        pointerEvents: 'none',
        zIndex: 12,
        fontFamily: 'system-ui, sans-serif',
      }}
    >
      <div
        style={{
          position: 'absolute',
          top: 58,
          left: '50%',
          transform: 'translateX(-50%)',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: '6px',
        }}
      >
        <div
          style={{
            display: 'flex',
            gap: '10px',
            alignItems: 'center',
            padding: '7px 14px',
            borderRadius: '10px',
            background: 'rgba(11, 14, 20, 0.78)',
            border: `1px solid ${isUrgent ? 'rgba(239, 68, 68, 0.8)' : hud.wave === 2 ? 'rgba(251, 191, 36, 0.65)' : 'rgba(0, 240, 255, 0.5)'}`,
            color: '#f8fafc',
            fontSize: '12px',
            fontWeight: 600,
            whiteSpace: 'nowrap',
          }}
        >
          <span style={{ color: hud.wave === 2 ? '#fbbf24' : '#38bdf8' }}>
            Collecte · V{hud.wave}/2
          </span>
          <span style={{ opacity: 0.35 }}>|</span>
          <span>
            Orbes : <span style={{ color: '#00f0ff' }}>{hud.collected}</span> / {hud.total}
          </span>
          {hud.combo > 1 && (
            <>
              <span style={{ opacity: 0.35 }}>|</span>
              <span style={{ color: '#fbbf24' }}>x{hud.combo}</span>
            </>
          )}
          <span style={{ opacity: 0.35 }}>|</span>
          <span style={{ color: isUrgent ? '#f87171' : '#f8fafc' }}>
            {formatTime(hud.timeLeft)}
          </span>
          <span style={{ opacity: 0.35 }}>|</span>
          <span style={{ color: '#fbbf24' }}>
            Record : {hud.bestTime !== null ? formatTime(hud.bestTime) : '—'}
          </span>
        </div>

        {(hud.phase === 'won' || hud.phase === 'lost') && (
          <div
            style={{
              padding: '6px 14px',
              borderRadius: '8px',
              background: 'rgba(11, 14, 20, 0.84)',
              border: `1px solid ${hud.phase === 'won' ? 'rgba(0, 240, 255, 0.6)' : 'rgba(239, 68, 68, 0.6)'}`,
              color: hud.phase === 'won' ? '#00f0ff' : '#f87171',
              fontSize: '13px',
              fontWeight: 600,
              whiteSpace: 'nowrap',
            }}
          >
            {hud.phase === 'won' && hud.lastRunTime !== null
              ? `Collecte terminée en ${formatTime(hud.lastRunTime)}${hud.isNewRecord ? ' — Nouveau record !' : ''}`
              : `Temps écoulé (${hud.collected} / ${hud.total})`}
          </div>
        )}
      </div>
    </div>
  )
}
