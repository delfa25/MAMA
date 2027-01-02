import { useEffect } from 'react'
import type { RangedWeaponStats } from '../../procedural/weaponStats'

export interface VesperKillFeedEntry {
  id: number
  text: string
  eliminated: boolean
}

export interface VesperHUDProps {
  hp: number
  deaths: number
  kills: number
  shieldActive: boolean
  activeSlot: 1 | 2 | 3
  slot1Weapon: RangedWeaponStats
  slot2Weapon: RangedWeaponStats
  slot3Weapon: RangedWeaponStats
  killFeed: VesperKillFeedEntry[]
  banner: string | null
  disableShortcuts: boolean
  onSelectSlot: (slot: 1 | 2 | 3) => void
}

const MAX_LIVES = 3

// HUD minimal de guerre pour Vesper : Vie, 3 vies avant perte totale, Kills, Killfeed, Armes 1/2/3 et réticule
export function VesperHUD({
  hp,
  deaths,
  kills,
  shieldActive,
  activeSlot,
  slot1Weapon,
  slot2Weapon,
  slot3Weapon,
  killFeed,
  banner,
  disableShortcuts,
  onSelectSlot,
}: VesperHUDProps) {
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
      if (event.key === '1') {
        onSelectSlot(1)
      } else if (event.key === '2') {
        onSelectSlot(2)
      } else if (event.key === '3') {
        onSelectSlot(3)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [disableShortcuts, onSelectSlot])

  const livesLeft = Math.max(0, MAX_LIVES - deaths)
  const hpPct = Math.max(0, Math.min(100, hp))
  const hpColor = hpPct > 55 ? '#22c55e' : hpPct > 25 ? '#f59e0b' : '#ef4444'

  const slots: ReadonlyArray<{ slot: 1 | 2 | 3; label: string; weapon: RangedWeaponStats }> = [
    { slot: 1, label: '1', weapon: slot1Weapon },
    { slot: 2, label: '2', weapon: slot2Weapon },
    { slot: 3, label: '3', weapon: slot3Weapon },
  ]

  return (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        pointerEvents: 'none',
        zIndex: 14,
        fontFamily: 'system-ui, sans-serif',
      }}
    >
      {/* Barre combat compacte en haut au centre */}
      <div
        style={{
          position: 'absolute',
          top: 16,
          left: '50%',
          transform: 'translateX(-50%)',
          display: 'flex',
          alignItems: 'center',
          gap: '12px',
          padding: '8px 14px',
          borderRadius: '10px',
          background: 'rgba(18, 12, 10, 0.84)',
          border: '1px solid rgba(249, 115, 22, 0.65)',
          color: '#fef3c7',
          fontSize: '12px',
          fontWeight: 700,
          whiteSpace: 'nowrap',
        }}
      >
        <span style={{ color: '#f97316', letterSpacing: '0.06em' }}>VESPER</span>
        <span style={{ opacity: 0.35 }}>|</span>
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          <span>PV</span>
          <div
            style={{
              width: 82,
              height: 9,
              borderRadius: '999px',
              background: 'rgba(255, 255, 255, 0.14)',
              overflow: 'hidden',
            }}
          >
            <div
              style={{
                width: `${hpPct}%`,
                height: '100%',
                background: shieldActive ? '#38bdf8' : hpColor,
                transition: 'width 120ms ease-out',
              }}
            />
          </div>
          <span style={{ minWidth: 24 }}>{hpPct}</span>
        </div>
        <span style={{ opacity: 0.35 }}>|</span>
        <span title="3 morts = perte totale de l'équipement et retour au Hub">
          Vies{' '}
          <span style={{ color: livesLeft <= 1 ? '#ef4444' : '#fbbf24' }}>
            {'♥'.repeat(livesLeft)}
            {'♡'.repeat(MAX_LIVES - livesLeft)}
          </span>
        </span>
        <span style={{ opacity: 0.35 }}>|</span>
        <span style={{ color: '#fb923c' }}>Kills {kills}</span>
      </div>

      {/* Killfeed discret à droite */}
      {killFeed.length > 0 && (
        <div
          style={{
            position: 'absolute',
            top: 70,
            right: 16,
            display: 'flex',
            flexDirection: 'column',
            gap: '4px',
            alignItems: 'flex-end',
          }}
        >
          {killFeed.slice(-3).map((entry) => (
            <div
              key={entry.id}
              style={{
                padding: '4px 10px',
                borderRadius: '6px',
                background: entry.eliminated
                  ? 'rgba(127, 29, 29, 0.88)'
                  : 'rgba(15, 23, 42, 0.78)',
                border: `1px solid ${entry.eliminated ? 'rgba(251, 191, 36, 0.85)' : 'rgba(249, 115, 22, 0.45)'}`,
                color: entry.eliminated ? '#fde68a' : '#f1f5f9',
                fontSize: '11px',
                fontWeight: 600,
              }}
            >
              {entry.text}
            </div>
          ))}
        </div>
      )}

      {/* Bannière éphémère (bouclier / mort / élimination) */}
      {banner && (
        <div
          style={{
            position: 'absolute',
            top: 132,
            left: '50%',
            transform: 'translateX(-50%)',
            padding: '8px 18px',
            borderRadius: '999px',
            background: 'rgba(127, 29, 29, 0.88)',
            border: '1px solid rgba(251, 146, 60, 0.8)',
            color: '#fef3c7',
            fontSize: '13px',
            fontWeight: 700,
            whiteSpace: 'nowrap',
          }}
        >
          {banner}
        </div>
      )}

      {/* Réticule tactique central */}
      <div
        aria-hidden="true"
        style={{
          position: 'absolute',
          top: '50%',
          left: '50%',
          width: 18,
          height: 18,
          transform: 'translate(-50%, -50%)',
          opacity: 0.72,
        }}
      >
        <div
          style={{
            position: 'absolute',
            top: 8,
            left: 0,
            right: 0,
            height: 2,
            background: 'linear-gradient(90deg, #f97316 0 32%, transparent 32% 68%, #f97316 68% 100%)',
          }}
        />
        <div
          style={{
            position: 'absolute',
            left: 8,
            top: 0,
            bottom: 0,
            width: 2,
            background: 'linear-gradient(180deg, #f97316 0 32%, transparent 32% 68%, #f97316 68% 100%)',
          }}
        />
      </div>

      {/* Sélecteur rapide d'armes : 1 Pistolet / 2 Arbalète / 3 Couteau */}
      <div
        style={{
          position: 'absolute',
          bottom: 72,
          left: '50%',
          transform: 'translateX(-50%)',
          display: 'flex',
          gap: '8px',
          pointerEvents: 'auto',
        }}
      >
        {slots.map(({ slot, label, weapon }) => {
          const active = activeSlot === slot
          return (
            <button
              key={slot}
              type="button"
              onClick={(event) => {
                onSelectSlot(slot)
                event.currentTarget.blur()
              }}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '6px 11px',
                borderRadius: '8px',
                border: `1px solid ${active ? '#f97316' : 'rgba(148, 163, 184, 0.35)'}`,
                background: active ? 'rgba(249, 115, 22, 0.24)' : 'rgba(11, 14, 20, 0.8)',
                color: active ? '#fed7aa' : '#cbd5e1',
                fontSize: '12px',
                fontWeight: 700,
                cursor: 'pointer',
                whiteSpace: 'nowrap',
              }}
            >
              <span
                style={{
                  padding: '1px 5px',
                  borderRadius: '4px',
                  background: active ? 'rgba(249, 115, 22, 0.4)' : 'rgba(148, 163, 184, 0.2)',
                  fontSize: '11px',
                }}
              >
                {label}
              </span>
              <span>{weapon.name}</span>
            </button>
          )
        })}
      </div>
    </div>
  )
}
