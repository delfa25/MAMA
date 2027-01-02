import { useEffect, type PointerEvent as ReactPointerEvent } from 'react'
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
  activeSlot: 1 | 2 | 3 | 4
  slot1Weapon: RangedWeaponStats
  slot2Weapon: RangedWeaponStats
  slot3Weapon: RangedWeaponStats
  ownedWeaponIds: readonly string[]
  killFeed: VesperKillFeedEntry[]
  banner: string | null
  isGuarding: boolean
  disableShortcuts: boolean
  touchControls: boolean
  onSelectSlot: (slot: 1 | 2 | 3 | 4) => void
  onLockedWeapon: () => void
  onFire: () => void
  onHeavyAttack: () => void
  onGuardChange: (guarding: boolean) => void
  onDodge: () => void
}

const MAX_LIVES = 3

// HUD minimal de guerre pour Vesper : santé, vies, killfeed, armes, réticule et commandes de combat
export function VesperHUD({
  hp,
  deaths,
  kills,
  shieldActive,
  activeSlot,
  slot1Weapon,
  slot2Weapon,
  slot3Weapon,
  ownedWeaponIds,
  killFeed,
  banner,
  isGuarding,
  disableShortcuts,
  touchControls,
  onSelectSlot,
  onLockedWeapon,
  onFire,
  onHeavyAttack,
  onGuardChange,
  onDodge,
}: VesperHUDProps) {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target
      if (
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        target instanceof HTMLSelectElement
      ) {
        return
      }
      if (event.key.toLowerCase() === 'r') {
        if (!disableShortcuts && !event.repeat) onGuardChange(true)
        return
      }
      if (disableShortcuts) return
      if (event.key === '1') {
        onSelectSlot(1)
      } else if (event.key === '2') {
        if (ownedWeaponIds.includes('weapon_precision_crossbow')) onSelectSlot(2)
        else onLockedWeapon()
      } else if (event.key === '3') {
        onSelectSlot(3)
      } else if (event.key === '4') {
        onSelectSlot(4)
      } else if (event.key.toLowerCase() === 'f') {
        onHeavyAttack()
      } else if (event.key.toLowerCase() === 'v' || event.key === 'Alt') {
        event.preventDefault()
        onDodge()
      }
    }
    const onKeyUp = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() === 'r') onGuardChange(false)
    }
    const onBlur = () => onGuardChange(false)
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('keyup', onKeyUp)
    window.addEventListener('blur', onBlur)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('keyup', onKeyUp)
      window.removeEventListener('blur', onBlur)
      onGuardChange(false)
    }
  }, [disableShortcuts, onDodge, onGuardChange, onHeavyAttack, onLockedWeapon, onSelectSlot, ownedWeaponIds])

  const livesLeft = Math.max(0, MAX_LIVES - deaths)
  const hpPct = Math.max(0, Math.min(100, hp))
  const hpColor = hpPct > 55 ? '#22c55e' : hpPct > 25 ? '#f59e0b' : '#ef4444'

  const slots: ReadonlyArray<{
    slot: 1 | 2 | 3 | 4
    label: string
    name: string
    unlocked: boolean
  }> = [
    { slot: 1, label: '1', name: slot1Weapon.name, unlocked: true },
    { slot: 2, label: '2', name: slot2Weapon.name, unlocked: ownedWeaponIds.includes('weapon_precision_crossbow') },
    { slot: 3, label: '3', name: slot3Weapon.name, unlocked: true },
    { slot: 4, label: '4', name: 'Mains nues', unlocked: true },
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
        <span title="3 morts = perte de l'équipement non cosmétique; les skins restent">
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

      {/* Sélecteur rapide d'armes et d'attaques */}
      <div
        style={{
          position: 'absolute',
          bottom: touchControls ? 160 : 72,
          left: touchControls ? 24 : '50%',
          transform: touchControls ? undefined : 'translateX(-50%)',
          flexDirection: touchControls ? 'column' : 'row',
          display: 'flex',
          gap: touchControls ? '7px' : '8px',
          pointerEvents: 'auto',
        }}
      >
        {slots.map(({ slot, label, name, unlocked }) => {
          const active = activeSlot === slot
          return (
            <button
              key={slot}
              type="button"
              disabled={!unlocked}
              onClick={(event) => {
                if (unlocked) onSelectSlot(slot)
                else onLockedWeapon()
                event.currentTarget.blur()
              }}
              style={{
                display: 'inline-flex',
                width: touchControls ? 48 : undefined,
                height: touchControls ? 48 : undefined,
                alignItems: 'center',
                justifyContent: 'center',
                flexDirection: touchControls ? 'column' : 'row',
                gap: touchControls ? 0 : '6px',
                padding: touchControls ? 0 : '6px 11px',
                borderRadius: touchControls ? '50%' : '8px',
                border: `1px solid ${active ? '#f97316' : unlocked ? 'rgba(148, 163, 184, 0.35)' : 'rgba(148, 163, 184, 0.18)'}`,
                background: active ? 'rgba(249, 115, 22, 0.24)' : 'rgba(11, 14, 20, 0.8)',
                color: !unlocked ? '#64748b' : active ? '#fed7aa' : '#cbd5e1',
                fontSize: '12px',
                fontWeight: 700,
                cursor: unlocked ? 'pointer' : 'not-allowed',
                whiteSpace: 'nowrap',
              }}
              title={unlocked ? name : `${name} · à acheter dans la boutique`}
            >
              <span
                style={{
                  padding: touchControls ? 0 : '1px 5px',
                  borderRadius: touchControls ? 0 : '4px',
                  background: touchControls
                    ? 'transparent'
                    : active
                      ? 'rgba(249, 115, 22, 0.4)'
                      : 'rgba(148, 163, 184, 0.2)',
                  fontSize: touchControls ? '10px' : '11px',
                }}
              >
                {label}
              </span>
              <span style={touchControls ? { fontSize: '8px', lineHeight: 1 } : undefined}>
                {touchControls
                  ? unlocked
                    ? slot === 1
                      ? 'PIST'
                      : slot === 2
                        ? 'ARB'
                        : slot === 3
                          ? 'COUT'
                          : 'POING'
                    : 'LOCK'
                  : unlocked
                    ? name
                    : '🔒 Boutique'}
              </span>
            </button>
          )
        })}
      </div>

      {touchControls && (
        <div
          role="group"
          aria-label="Actions de combat Vesper"
          style={{
            position: 'absolute',
            right: 18,
            bottom: 'calc(18px + env(safe-area-inset-bottom))',
            display: 'grid',
            gridTemplateColumns: 'repeat(2, 58px)',
            gap: 8,
            pointerEvents: 'auto',
          }}
        >
          <CombatButton
            label="TIR"
            title="Tirer / attaque rapide pendant le déplacement"
            onPointerDown={(event) => {
              event.preventDefault()
              onFire()
            }}
            accent="#f97316"
          />
          <CombatButton label="LOURD" title="Coup lourd (F)" onClick={onHeavyAttack} accent="#ef4444" />
          <CombatButton
            label="GARDE"
            title="Maintenir pour bloquer ou parer (R)"
            active={isGuarding}
            accent="#38bdf8"
            onPointerDown={(event) => {
              event.preventDefault()
              onGuardChange(true)
            }}
            onPointerUp={() => onGuardChange(false)}
            onPointerCancel={() => onGuardChange(false)}
            onPointerLeave={() => onGuardChange(false)}
          />
          <CombatButton label="ESQ." title="Esquive directionnelle (V)" onClick={onDodge} accent="#a78bfa" />
        </div>
      )}
    </div>
  )
}

function CombatButton({
  label,
  title,
  accent,
  active = false,
  onClick,
  onPointerDown,
  onPointerUp,
  onPointerCancel,
  onPointerLeave,
}: {
  label: string
  title: string
  accent: string
  active?: boolean
  onClick?: () => void
  onPointerDown?: (event: ReactPointerEvent<HTMLButtonElement>) => void
  onPointerUp?: () => void
  onPointerCancel?: () => void
  onPointerLeave?: () => void
}) {
  return (
    <button
      type="button"
      title={title}
      aria-pressed={active}
      onClick={onClick}
      onPointerDown={onPointerDown}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerCancel}
      onPointerLeave={onPointerLeave}
      style={{
        width: 58,
        height: 58,
        padding: 4,
        borderRadius: '50%',
        border: `1px solid ${accent}`,
        background: active ? `${accent}55` : 'rgba(11, 14, 20, 0.82)',
        color: '#f8fafc',
        fontSize: 9,
        fontWeight: 800,
        cursor: 'pointer',
        touchAction: 'none',
      }}
    >
      {label}
    </button>
  )
}
