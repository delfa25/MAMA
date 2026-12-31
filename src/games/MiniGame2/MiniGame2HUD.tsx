import { useEffect } from 'react'
import type { RangedWeaponStats } from '../../procedural/weaponStats'
import type { MiniGame2HudState } from './constants'

export interface MiniGame2HUDProps {
  hud: MiniGame2HudState
  disableShortcuts: boolean
  activeSlot: 1 | 2
  slot1Weapon: RangedWeaponStats
  slot2Weapon: RangedWeaponStats
  onSelectSlot: (slot: 1 | 2) => void
  onStart: () => void
}

function formatTime(seconds: number): string {
  return `${Math.max(0, seconds).toFixed(1)} s`
}

// HUD minimal du Stand de Tir : stats, précision, sélecteur d'arme 1/2 (aucun bouton de jeu start/rejouer)
export function MiniGame2HUD({
  hud,
  disableShortcuts,
  activeSlot,
  slot1Weapon,
  slot2Weapon,
  onSelectSlot,
  onStart,
}: MiniGame2HUDProps) {
  useEffect(() => {
    if (disableShortcuts) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (
        event.target instanceof HTMLInputElement ||
        event.target instanceof HTMLTextAreaElement ||
        event.target instanceof HTMLButtonElement
      ) {
        return
      }
      if ((event.key === 'Enter' || event.key === ' ') && (hud.phase === 'ready' || hud.phase === 'won' || hud.phase === 'lost')) {
        event.preventDefault()
        onStart()
      } else if (event.key === '&' || event.key === '1') {
        onSelectSlot(1)
      } else if (event.key === 'é' || event.key === '2') {
        onSelectSlot(2)
      }
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [hud.phase, disableShortcuts, onSelectSlot, onStart])

  const isUrgent = hud.phase === 'playing' && hud.timeLeft <= 5
  const activeWeapon = activeSlot === 1 ? slot1Weapon : slot2Weapon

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
      {/* Barre supérieure : cibles, score, précision, combo, chrono et record */}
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
            gap: '9px',
            alignItems: 'center',
            padding: '7px 14px',
            borderRadius: '10px',
            background: 'rgba(11, 14, 20, 0.78)',
            border: `1px solid ${isUrgent ? 'rgba(239, 68, 68, 0.8)' : 'rgba(168, 85, 247, 0.55)'}`,
            color: '#f8fafc',
            fontSize: '12px',
            fontWeight: 600,
            whiteSpace: 'nowrap',
          }}
        >
          <span style={{ color: '#c084fc' }}>Stand de Tir</span>
          <span style={{ opacity: 0.35 }}>|</span>
          <span>
            <span style={{ color: '#c084fc' }}>{hud.hits}</span>/{hud.total}
          </span>
          <span style={{ opacity: 0.35 }}>|</span>
          <span style={{ color: '#38bdf8' }}>{hud.accuracy}%</span>
          <span style={{ opacity: 0.35 }}>|</span>
          <span style={{ color: '#f472b6' }}>{hud.score} pts</span>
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
            Record : {hud.bestScore !== null ? hud.bestScore : '—'}
          </span>
        </div>

        {(hud.phase === 'won' || hud.phase === 'lost') && (
          <div
            style={{
              padding: '6px 14px',
              borderRadius: '8px',
              background: 'rgba(11, 14, 20, 0.84)',
              border: `1px solid ${hud.phase === 'won' ? 'rgba(168, 85, 247, 0.65)' : 'rgba(239, 68, 68, 0.6)'}`,
              color: hud.phase === 'won' ? '#c084fc' : '#f87171',
              fontSize: '13px',
              fontWeight: 600,
              whiteSpace: 'nowrap',
            }}
          >
            {hud.phase === 'won'
              ? `Stand nettoyé · ${hud.score} pts · Précision ${hud.accuracy}%${hud.isNewRecord ? ' — Nouveau record !' : ''}`
              : `Temps écoulé (${hud.hits}/${hud.total} · ${hud.score} pts)`}
          </div>
        )}
      </div>

      {/* Sélecteur d'arme à distance compact (bas centre, actif uniquement dans le Stand de Tir) */}
      <div
        style={{
          position: 'absolute',
          bottom: 72,
          left: '50%',
          transform: 'translateX(-50%)',
          display: 'flex',
          alignItems: 'center',
          gap: '8px',
          pointerEvents: 'auto',
        }}
      >
        {[
          { slot: 1 as const, weapon: slot1Weapon },
          { slot: 2 as const, weapon: slot2Weapon },
        ].map(({ slot, weapon }) => {
          const isSelected = activeSlot === slot
          return (
            <button
              key={slot}
              type="button"
              onClick={() => onSelectSlot(slot)}
              style={{
                padding: '6px 12px',
                borderRadius: '8px',
                border: isSelected
                  ? `1px solid ${weapon.accentColor}`
                  : '1px solid rgba(148, 163, 184, 0.35)',
                background: isSelected ? 'rgba(15, 23, 42, 0.92)' : 'rgba(11, 14, 20, 0.72)',
                color: isSelected ? weapon.accentColor : '#cbd5e1',
                fontSize: '12px',
                fontWeight: 700,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                whiteSpace: 'nowrap',
              }}
            >
              <span
                style={{
                  fontSize: '10px',
                  padding: '1px 5px',
                  borderRadius: '4px',
                  background: isSelected ? `${weapon.accentColor}2e` : 'rgba(148, 163, 184, 0.16)',
                }}
              >
                {slot}
              </span>
              {weapon.shortLabel}
              {!weapon.isStandard && (
                <span style={{ fontSize: '10px', color: '#fbbf24' }}>★</span>
              )}
            </button>
          )
        })}
        <div
          style={{
            padding: '5px 10px',
            borderRadius: '8px',
            background: 'rgba(11, 14, 20, 0.72)',
            border: '1px solid rgba(148, 163, 184, 0.25)',
            color: '#94a3b8',
            fontSize: '11px',
            whiteSpace: 'nowrap',
          }}
        >
          {activeWeapon.fireRateLabel} · Préc. {activeWeapon.precisionLabel}
        </div>
      </div>
    </div>
  )
}
