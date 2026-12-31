import { useEffect, useState } from 'react'
import type { EmoteId } from '../Player/AvatarModel'

export interface EmoteBarProps {
  disableShortcuts: boolean
  onTriggerEmote: (emote: EmoteId) => void
}

const EMOTES: ReadonlyArray<{ id: EmoteId; label: string; key: string; icon: string }> = [
  { id: 'wave', label: 'Salut', key: '1', icon: '👋' },
  { id: 'dance', label: 'Danse', key: '2', icon: '🕺' },
  { id: 'cheer', label: 'Bravo', key: '3', icon: '🎉' },
]

function useIsMobileTouch(): boolean {
  const [isMobile, setIsMobile] = useState(false)

  useEffect(() => {
    const mediaQuery = window.matchMedia('(pointer: coarse)')
    const update = () => {
      setIsMobile(mediaQuery.matches || navigator.maxTouchPoints > 0)
    }
    update()
    mediaQuery.addEventListener('change', update)
    return () => mediaQuery.removeEventListener('change', update)
  }, [])

  return isMobile
}

// Barre d'émotes compacte (raccourcis 1, 2, 3 sur PC, ignorés quand le chat ou une modale est actif)
export function EmoteBar({ disableShortcuts, onTriggerEmote }: EmoteBarProps) {
  const isMobile = useIsMobileTouch()

  useEffect(() => {
    if (disableShortcuts) return
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target
      if (
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        target instanceof HTMLSelectElement
      ) {
        return
      }
      const match = EMOTES.find((e) => e.key === event.key)
      if (!match) return
      event.preventDefault()
      onTriggerEmote(match.id)
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [disableShortcuts, onTriggerEmote])

  return (
    <div
      style={{
        position: 'absolute',
        bottom: isMobile ? 148 : 20,
        left: isMobile ? 96 : 108,
        display: 'flex',
        gap: '6px',
        zIndex: 14,
        pointerEvents: 'none',
        fontFamily: 'system-ui, sans-serif',
      }}
    >
      {EMOTES.map((emote) => (
        <button
          key={emote.id}
          type="button"
          title={`${emote.label} (${emote.key})`}
          onClick={(event) => {
            onTriggerEmote(emote.id)
            event.currentTarget.blur()
          }}
          style={{
            pointerEvents: 'auto',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '4px',
            padding: isMobile ? '7px 9px' : '8px 10px',
            borderRadius: '10px',
            border: '1px solid rgba(148, 163, 184, 0.35)',
            background: 'rgba(11, 14, 20, 0.75)',
            color: '#e2e8f0',
            fontSize: '12px',
            fontWeight: 600,
            cursor: 'pointer',
            userSelect: 'none',
          }}
        >
          <span aria-hidden="true">{emote.icon}</span>
          {!isMobile && <span>{emote.label}</span>}
        </button>
      ))}
    </div>
  )
}
