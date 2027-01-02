import { useEffect, useRef, useState, type FormEvent, type PointerEvent, type RefObject } from 'react'
import { PwaInstallButton } from '../../pwa/pwa'
import type { JoystickState, MovementPosture } from '../Player/AvatarController'
import type { EmoteId } from '../Player/AvatarModel'
import type { ConnectionStatus } from '../../network/colyseusClient'
import type { LeaderboardState } from '../../services/leaderboard'
import type { GraphicsQuality } from '../../state/graphicsQuality'

export type SceneId = 'hub' | 'collecte' | 'tir' | 'shop' | 'terre' | 'vesper' | 'nacre'

const EMOTES: ReadonlyArray<{ id: EmoteId; label: string; key: string; icon: string }> = [
  { id: 'wave', label: 'Salut', key: '1', icon: '👋' },
  { id: 'dance', label: 'Danse', key: '2', icon: '🕺' },
  { id: 'cheer', label: 'Bravo', key: '3', icon: '🎉' },
]

export interface HUDProps {
  joystickRef: RefObject<JoystickState>
  isTutorialOpen: boolean
  isLeaderboardOpen: boolean
  isBagOpen: boolean
  isAccountOpen: boolean
  isGraphicsSettingsOpen: boolean
  graphicsQuality: GraphicsQuality
  accountEmail?: string | null
  delixBalance: number
  leaderboards: LeaderboardState
  isMuted: boolean
  sprintToggled: boolean
  movementPosture: MovementPosture
  disableEmoteShortcuts?: boolean
  nickname: string
  connectionStatus: ConnectionStatus
  playerCount: number
  isVesperActive?: boolean
  onChangeNickname: (nextNickname: string) => void
  onTriggerEmote: (emote: EmoteId) => void
  onToggleSprint: () => void
  onMovementPostureChange: (posture: MovementPosture) => void
  onJump: () => void
  onToggleMute: () => void
  onToggleTutorial: (open: boolean) => void
  onToggleLeaderboard: (open: boolean) => void
  onToggleBag: (open: boolean) => void
  onToggleAccount: (open: boolean) => void
  onToggleGraphicsSettings: (open: boolean) => void
  onGraphicsQualityChange: (quality: GraphicsQuality) => void
  onEnterVR: () => void
}

const JOYSTICK_RADIUS = 44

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

function TouchJoystick({ joystickRef }: { joystickRef: RefObject<JoystickState> }) {
  const baseRef = useRef<HTMLDivElement>(null)
  const knobRef = useRef<HTMLDivElement>(null)
  const activePointerIdRef = useRef<number | null>(null)

  const updateKnob = (clientX: number, clientY: number) => {
    const base = baseRef.current
    const knob = knobRef.current
    if (!base || !knob) return

    const rect = base.getBoundingClientRect()
    const centerX = rect.left + rect.width / 2
    const centerY = rect.top + rect.height / 2

    let dx = clientX - centerX
    let dy = clientY - centerY
    const dist = Math.hypot(dx, dy)

    if (dist > JOYSTICK_RADIUS) {
      dx = (dx / dist) * JOYSTICK_RADIUS
      dy = (dy / dist) * JOYSTICK_RADIUS
    }

    knob.style.transform = `translate(${dx}px, ${dy}px)`
    joystickRef.current.x = dx / JOYSTICK_RADIUS
    joystickRef.current.y = dy / JOYSTICK_RADIUS
  }

  const resetKnob = () => {
    activePointerIdRef.current = null
    if (knobRef.current) {
      knobRef.current.style.transform = 'translate(0px, 0px)'
    }
    joystickRef.current.x = 0
    joystickRef.current.y = 0
  }

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (activePointerIdRef.current !== null) return
    activePointerIdRef.current = event.pointerId
    event.currentTarget.setPointerCapture(event.pointerId)
    updateKnob(event.clientX, event.clientY)
  }

  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (activePointerIdRef.current !== event.pointerId) return
    updateKnob(event.clientX, event.clientY)
  }

  const onPointerUp = (event: PointerEvent<HTMLDivElement>) => {
    if (activePointerIdRef.current !== event.pointerId) return
    resetKnob()
  }

  return (
    <div
      ref={baseRef}
      className="hud-joystick"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      onLostPointerCapture={resetKnob}
      style={{
        position: 'absolute',
        bottom: 24,
        left: 24,
        width: JOYSTICK_RADIUS * 2 + 24,
        height: JOYSTICK_RADIUS * 2 + 24,
        borderRadius: '50%',
        border: '2px solid rgba(0, 240, 255, 0.5)',
        background: 'rgba(11, 14, 20, 0.5)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        pointerEvents: 'auto',
        touchAction: 'none',
        userSelect: 'none',
      }}
    >
      <div
        ref={knobRef}
        style={{
          width: 44,
          height: 44,
          borderRadius: '50%',
          background: 'rgba(0, 240, 255, 0.75)',
          boxShadow: '0 0 12px rgba(0, 240, 255, 0.55)',
          pointerEvents: 'none',
        }}
      />
    </div>
  )
}

function TouchActionButton({
  label,
  title,
  active = false,
  disabled = false,
  onClick,
}: {
  label: string
  title: string
  active?: boolean
  disabled?: boolean
  onClick: () => void
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      title={title}
      disabled={disabled}
      onClick={(event) => {
        onClick()
        event.currentTarget.blur()
      }}
      style={{
        width: 52,
        height: 52,
        padding: 0,
        borderRadius: '50%',
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        border: `1px solid ${active ? 'rgba(0, 240, 255, 0.85)' : 'rgba(148, 163, 184, 0.4)'}`,
        background: active ? 'rgba(0, 240, 255, 0.2)' : 'rgba(11, 14, 20, 0.82)',
        color: disabled ? '#64748b' : active ? '#00f0ff' : '#e2e8f0',
        fontSize: '11px',
        fontWeight: 700,
        cursor: disabled ? 'not-allowed' : 'pointer',
        touchAction: 'manipulation',
      }}
    >
      {label}
    </button>
  )
}

// Interface minimale : badge réseau/pseudo, "Entrer en VR", Mute/Unmute, "? Tutoriel" et joystick mobile
export function HUD({
  joystickRef,
  isTutorialOpen,
  isLeaderboardOpen,
  isBagOpen,
  isAccountOpen,
  isGraphicsSettingsOpen,
  graphicsQuality,
  accountEmail = null,
  delixBalance,
  leaderboards,
  isMuted,
  sprintToggled,
  movementPosture,
  disableEmoteShortcuts = false,
  nickname,
  connectionStatus,
  playerCount,
  isVesperActive = false,
  onChangeNickname,
  onTriggerEmote,
  onToggleSprint,
  onMovementPostureChange,
  onJump,
  onToggleMute,
  onToggleTutorial,
  onToggleLeaderboard,
  onToggleBag,
  onToggleAccount,
  onToggleGraphicsSettings,
  onGraphicsQualityChange,
  onEnterVR,
}: HUDProps) {
  const isMobile = useIsMobileTouch()
  const [isEditingName, setIsEditingName] = useState(false)
  const [isEmoteMenuOpen, setIsEmoteMenuOpen] = useState(false)
  const [draftName, setDraftName] = useState(nickname)
  const emoteMenuRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (disableEmoteShortcuts) return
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
      setIsEmoteMenuOpen(false)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [disableEmoteShortcuts, onTriggerEmote])

  useEffect(() => {
    if (!isEmoteMenuOpen) return
    const onPointerDown = (event: MouseEvent) => {
      if (emoteMenuRef.current && !emoteMenuRef.current.contains(event.target as Node)) {
        setIsEmoteMenuOpen(false)
      }
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsEmoteMenuOpen(false)
      }
    }
    window.addEventListener('mousedown', onPointerDown)
    window.addEventListener('keydown', onKeyDown)
    return () => {
      window.removeEventListener('mousedown', onPointerDown)
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [isEmoteMenuOpen])

  const commitNickname = () => {
    const clean = draftName.trim().slice(0, 20)
    if (clean.length > 0 && clean !== nickname) {
      onChangeNickname(clean)
    } else {
      setDraftName(nickname)
    }
    setIsEditingName(false)
  }

  const handleNicknameSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    commitNickname()
  }

  const statusColor =
    connectionStatus === 'connected'
      ? '#22c55e'
      : connectionStatus === 'connecting'
        ? '#f59e0b'
        : '#64748b'

  const statusLabel =
    connectionStatus === 'connected'
      ? `Connecté · ${playerCount}`
      : connectionStatus === 'connecting'
        ? 'Connexion…'
        : 'Hors ligne'

  useEffect(() => {
    if (!isTutorialOpen && !isLeaderboardOpen && !isGraphicsSettingsOpen) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        if (isTutorialOpen) onToggleTutorial(false)
        if (isLeaderboardOpen) onToggleLeaderboard(false)
        if (isGraphicsSettingsOpen) onToggleGraphicsSettings(false)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [
    isTutorialOpen,
    isLeaderboardOpen,
    isGraphicsSettingsOpen,
    onToggleTutorial,
    onToggleLeaderboard,
    onToggleGraphicsSettings,
  ])

  return (
    <>
      <div
        style={{
          position: 'absolute',
          inset: 0,
          pointerEvents: 'none',
          zIndex: 10,
          fontFamily: 'system-ui, sans-serif',
        }}
      >
        {/* Badge discret de connexion + pseudo local en haut à gauche */}
        <div
          className="hud-top-left"
          style={{
            position: 'absolute',
            top: 16,
            left: 16,
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            padding: '6px 10px',
            borderRadius: '8px',
            border: '1px solid rgba(148, 163, 184, 0.35)',
            background: 'rgba(11, 14, 20, 0.78)',
            color: '#e2e8f0',
            fontSize: '12px',
            fontWeight: 600,
            pointerEvents: 'auto',
          }}
        >
          <span
            aria-hidden="true"
            style={{
              width: 8,
              height: 8,
              borderRadius: '50%',
              background: statusColor,
              flexShrink: 0,
            }}
          />
          <span style={{ color: '#cbd5e1', whiteSpace: 'nowrap' }}>{statusLabel}</span>
          <span style={{ opacity: 0.3 }}>|</span>
          {isEditingName ? (
            <form onSubmit={handleNicknameSubmit} style={{ display: 'inline-flex' }}>
              <input
                type="text"
                value={draftName}
                maxLength={20}
                autoFocus
                aria-label="Pseudo"
                onChange={(event) => setDraftName(event.target.value)}
                onBlur={commitNickname}
                onKeyDown={(event) => {
                  if (event.key === 'Escape') {
                    setDraftName(nickname)
                    setIsEditingName(false)
                  }
                }}
                style={{
                  width: '96px',
                  padding: '2px 6px',
                  borderRadius: '4px',
                  border: '1px solid rgba(0, 240, 255, 0.6)',
                  background: '#0f172a',
                  color: '#f8fafc',
                  fontSize: '12px',
                  outline: 'none',
                }}
              />
            </form>
          ) : (
            <button
              type="button"
              title="Modifier le pseudo"
              onClick={() => {
                setDraftName(nickname)
                setIsEditingName(true)
              }}
              style={{
                background: 'transparent',
                border: 'none',
                padding: 0,
                color: '#00f0ff',
                fontSize: '12px',
                fontWeight: 600,
                cursor: 'pointer',
                maxWidth: '110px',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              }}
            >
              {nickname}
            </button>
          )}
          <span style={{ opacity: 0.3 }}>|</span>
          <button
            type="button"
            title={accountEmail ? `Connecté : ${accountEmail}` : 'Connexion / Créer un compte'}
            onClick={() => {
              onToggleTutorial(false)
              onToggleLeaderboard(false)
              onToggleBag(false)
              onToggleAccount(!isAccountOpen)
            }}
            style={{
              background: accountEmail ? 'rgba(34, 197, 94, 0.16)' : 'rgba(15, 23, 42, 0.85)',
              color: accountEmail ? '#4ade80' : '#cbd5e1',
              border: `1px solid ${accountEmail ? 'rgba(34, 197, 94, 0.55)' : 'rgba(148, 163, 184, 0.35)'}`,
              borderRadius: '5px',
              padding: '2px 7px',
              fontSize: '11px',
              fontWeight: 700,
              cursor: 'pointer',
              whiteSpace: 'nowrap',
            }}
          >
            {accountEmail ? 'Compte ✓' : 'Compte'}
          </button>
        </div>

        {/* Contrôles discrets en haut à droite : Solde Delix, Mute, Classement, Tutoriel */}
        <div
          className="hud-top-right"
          style={{
            position: 'absolute',
            top: 16,
            right: 16,
            display: 'flex',
            gap: '8px',
            alignItems: 'center',
            flexWrap: 'wrap',
            justifyContent: 'flex-end',
            maxWidth: '58vw',
          }}
        >
          <div
            title="Solde Delix strictement privé"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '5px',
              padding: '8px 11px',
              borderRadius: '8px',
              border: '1px solid rgba(251, 191, 36, 0.55)',
              background: 'rgba(11, 14, 20, 0.78)',
              color: '#fbbf24',
              fontSize: '13px',
              fontWeight: 700,
              whiteSpace: 'nowrap',
            }}
          >
            {delixBalance} DLX
          </div>

          <button
            type="button"
            onClick={() => {
              onToggleTutorial(false)
              onToggleLeaderboard(false)
              onToggleBag(!isBagOpen)
            }}
            style={{
              pointerEvents: 'auto',
              padding: '8px 12px',
              borderRadius: '8px',
              border: `1px solid ${isBagOpen ? 'rgba(0, 240, 255, 0.9)' : 'rgba(0, 240, 255, 0.45)'}`,
              background: isBagOpen ? 'rgba(0, 240, 255, 0.2)' : 'rgba(11, 14, 20, 0.78)',
              color: '#e2e8f0',
              fontSize: '13px',
              fontWeight: 600,
              cursor: 'pointer',
              whiteSpace: 'nowrap',
            }}
          >
            Sac (I)
          </button>
          <button
            type="button"
            aria-label={isMuted ? 'Activer le son' : 'Couper le son'}
            aria-pressed={isMuted}
            title={isMuted ? 'Activer le son' : 'Couper le son'}
            onClick={onToggleMute}
            style={{
              pointerEvents: 'auto',
              padding: '8px 10px',
              borderRadius: '8px',
              border: `1px solid ${isMuted ? 'rgba(148, 163, 184, 0.45)' : 'rgba(0, 240, 255, 0.5)'}`,
              background: 'rgba(11, 14, 20, 0.78)',
              color: isMuted ? '#94a3b8' : '#00f0ff',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
            }}
          >
            {isMuted ? (
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M11 5L6 9H2v6h4l5 4V5z" />
                <line x1="23" y1="9" x2="17" y2="15" />
                <line x1="17" y1="9" x2="23" y2="15" />
              </svg>
            ) : (
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M11 5L6 9H2v6h4l5 4V5z" />
                <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
                <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
              </svg>
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              onToggleTutorial(false)
              onToggleBag(false)
              onToggleLeaderboard(!isLeaderboardOpen)
            }}
            style={{
              pointerEvents: 'auto',
              padding: '8px 12px',
              borderRadius: '8px',
              border: '1px solid rgba(251, 191, 36, 0.55)',
              background: 'rgba(11, 14, 20, 0.78)',
              color: '#fbbf24',
              fontSize: '13px',
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            Classement
          </button>

          <button
            type="button"
            onClick={() => {
              onToggleLeaderboard(false)
              onToggleBag(false)
              onToggleTutorial(!isTutorialOpen)
            }}
            style={{
              pointerEvents: 'auto',
              padding: '8px 14px',
              borderRadius: '8px',
              border: '1px solid rgba(0, 240, 255, 0.5)',
              background: 'rgba(11, 14, 20, 0.78)',
              color: '#00f0ff',
              fontSize: '13px',
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            ? Tutoriel
          </button>
          <button
            type="button"
            aria-label="Paramètres graphiques"
            aria-pressed={isGraphicsSettingsOpen}
            title="Paramètres graphiques"
            onClick={() => {
              const next = !isGraphicsSettingsOpen
              onToggleTutorial(false)
              onToggleLeaderboard(false)
              onToggleBag(false)
              onToggleAccount(false)
              onToggleGraphicsSettings(next)
            }}
            style={{
              pointerEvents: 'auto',
              width: 36,
              height: 36,
              borderRadius: '8px',
              border: '1px solid rgba(148, 163, 184, 0.45)',
              background: isGraphicsSettingsOpen ? 'rgba(0, 240, 255, 0.2)' : 'rgba(11, 14, 20, 0.78)',
              color: '#e2e8f0',
              fontSize: '17px',
              cursor: 'pointer',
            }}
          >
            ⚙
          </button>
        </div>

        {/* Joystick tactile affiché uniquement sur mobile */}
        {isMobile && <TouchJoystick joystickRef={joystickRef} />}

        {isMobile &&
          !isTutorialOpen &&
          !isLeaderboardOpen &&
          !isBagOpen &&
          !isAccountOpen &&
          !isGraphicsSettingsOpen && (
            <div
              role="group"
              aria-label="Actions de déplacement"
              style={{
                position: 'absolute',
                top: '50%',
                right: 16,
                transform: 'translateY(-50%)',
                display: 'flex',
                flexDirection: 'column',
                gap: 8,
                pointerEvents: 'auto',
              }}
            >
              <TouchActionButton
                label="Bas"
                title="Accroupissement"
                active={movementPosture === 'crouch'}
                onClick={() =>
                  onMovementPostureChange(movementPosture === 'crouch' ? 'stand' : 'crouch')
                }
              />
              <TouchActionButton
                label="Ramper"
                title="Ramper"
                active={movementPosture === 'crawl'}
                onClick={() =>
                  onMovementPostureChange(movementPosture === 'crawl' ? 'stand' : 'crawl')
                }
              />
              <TouchActionButton
                label="Sauter"
                title="Sauter"
                disabled={movementPosture === 'crawl'}
                onClick={onJump}
              />
            </div>
          )}

        {/* Boutons bas à droite : Émotes (popup) + Toggle Marche / Course */}
        <div
          ref={emoteMenuRef}
          className="hud-actions"
          style={{
            position: 'absolute',
            bottom: isMobile && isVesperActive ? 148 : 24,
            right: 20,
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            pointerEvents: 'auto',
          }}
        >
          <div style={{ position: 'relative' }}>
            {isEmoteMenuOpen && (
              <div
                role="menu"
                aria-label="Émotes"
                style={{
                  position: 'absolute',
                  bottom: 'calc(100% + 8px)',
                  right: 0,
                  minWidth: '142px',
                  padding: '6px',
                  borderRadius: '10px',
                  border: '1px solid rgba(0, 240, 255, 0.45)',
                  background: 'rgba(11, 14, 20, 0.92)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '4px',
                  boxShadow: '0 8px 24px rgba(0, 0, 0, 0.45)',
                }}
              >
                {EMOTES.map((emote) => (
                  <button
                    key={emote.id}
                    type="button"
                    role="menuitem"
                    onClick={(event) => {
                      onTriggerEmote(emote.id)
                      setIsEmoteMenuOpen(false)
                      event.currentTarget.blur()
                    }}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '8px',
                      width: '100%',
                      padding: '7px 10px',
                      borderRadius: '7px',
                      border: '1px solid transparent',
                      background: 'rgba(30, 41, 59, 0.65)',
                      color: '#f1f5f9',
                      fontSize: '12px',
                      fontWeight: 600,
                      cursor: 'pointer',
                      textAlign: 'left',
                    }}
                  >
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '7px' }}>
                      <span aria-hidden="true">{emote.icon}</span>
                      <span>{emote.label}</span>
                    </span>
                    <span style={{ fontSize: '10px', color: '#94a3b8' }}>{emote.key}</span>
                  </button>
                ))}
              </div>
            )}

            <button
              type="button"
              aria-expanded={isEmoteMenuOpen}
              aria-haspopup="menu"
              title="Émotes rapides (1, 2, 3)"
              onClick={(event) => {
                setIsEmoteMenuOpen((prev) => !prev)
                event.currentTarget.blur()
              }}
              style={{
                padding: '10px 12px',
                borderRadius: '10px',
                border: `1px solid ${isEmoteMenuOpen ? 'rgba(0, 240, 255, 0.85)' : 'rgba(148, 163, 184, 0.4)'}`,
                background: isEmoteMenuOpen ? 'rgba(0, 240, 255, 0.2)' : 'rgba(11, 14, 20, 0.78)',
                color: isEmoteMenuOpen ? '#00f0ff' : '#cbd5e1',
                fontSize: '12px',
                fontWeight: 700,
                cursor: 'pointer',
                userSelect: 'none',
                whiteSpace: 'nowrap',
              }}
            >
              Émotes
            </button>
          </div>

          <button
            type="button"
            aria-pressed={sprintToggled}
            title="Basculer Marche / Course (Shift maintenu sur PC)"
            onClick={(event) => {
              onToggleSprint()
              event.currentTarget.blur()
            }}
            style={{
              padding: '10px 14px',
              borderRadius: '10px',
              border: `1px solid ${sprintToggled ? 'rgba(0, 240, 255, 0.85)' : 'rgba(148, 163, 184, 0.4)'}`,
              background: sprintToggled ? 'rgba(0, 240, 255, 0.2)' : 'rgba(11, 14, 20, 0.78)',
              color: sprintToggled ? '#00f0ff' : '#cbd5e1',
              fontSize: '12px',
              fontWeight: 700,
              cursor: 'pointer',
              userSelect: 'none',
              whiteSpace: 'nowrap',
            }}
          >
            {sprintToggled ? 'Course ON' : 'Marche'}
          </button>
        </div>

        {/* Bouton Entrer en VR */}
        <button
          className="hud-vr"
          type="button"
          onClick={onEnterVR}
          style={{
            position: 'absolute',
            bottom: 20,
            left: '50%',
            transform: 'translateX(-50%)',
            pointerEvents: 'auto',
            padding: '10px 20px',
            background: '#00f0ff',
            color: '#0b0e14',
            border: 'none',
            borderRadius: '8px',
            fontWeight: 'bold',
            cursor: 'pointer',
          }}
        >
          Entrer en VR
        </button>
      </div>

      {/* Modale Tutoriel légère et fermable */}
      {isTutorialOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Tutoriel"
          onClick={() => onToggleTutorial(false)}
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(11, 14, 20, 0.65)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '16px',
            zIndex: 30,
            fontFamily: 'system-ui, sans-serif',
          }}
        >
          <div
            onClick={(event) => event.stopPropagation()}
            style={{
              width: '100%',
              maxWidth: '380px',
              borderRadius: '12px',
              background: '#0f172a',
              border: '1px solid rgba(0, 240, 255, 0.55)',
              color: '#f1f5f9',
              padding: '20px',
              display: 'flex',
              flexDirection: 'column',
              gap: '14px',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h2 style={{ margin: 0, fontSize: '18px', color: '#00f0ff' }}>Aide rapide</h2>
              <button
                type="button"
                aria-label="Fermer le tutoriel"
                onClick={() => onToggleTutorial(false)}
                style={{
                  background: 'transparent',
                  border: 'none',
                  color: '#94a3b8',
                  fontSize: '20px',
                  lineHeight: 1,
                  cursor: 'pointer',
                  padding: '2px 6px',
                }}
              >
                ×
              </button>
            </div>

            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: '10px',
                fontSize: '14px',
                lineHeight: 1.45,
                color: '#cbd5e1',
              }}
            >
              <div>
                <strong style={{ color: '#f8fafc' }}>Déplacement &amp; Caméra :</strong> ZQSD / WASD
                / Flèches sur PC (+ <em>Shift</em> ou bouton <em>Marche / Course</em> pour courir),
                joystick tactile sur mobile. <em>C</em> pour s’accroupir, <em>X</em> pour ramper et{' '}
                <em>J</em> ou <em>Espace</em> pour sauter (impossible en rampant) ; sur mobile, utilise les boutons
                d’action à côté du joystick. Glisse la souris ou le doigt sur l’écran pour orienter
                la vue (gauche, droite, haut, bas).
              </div>
              <div>
                <strong style={{ color: '#f8fafc' }}>Portails :</strong> traverse un portail de
                planète pour explorer Terre, Vesper ou Nacre. Le portail doré mène à la boutique.
                Le portail Hub MAMA permet de revenir à la capitale.
              </div>
              <div>
                <strong style={{ color: '#f8fafc' }}>Planètes &amp; Défis :</strong> la planète{' '}
                <em>Terre</em> (grande vallée à ciel ouvert) réunit deux défis bien espacés :{' '}
                <em>Collecte d&apos;Orbes</em> à l’ouest (12 orbes en 2 vagues) et{' '}
                <em>Stand de Tir</em> à l’est (armes <em>1</em> Pistolet / <em>2</em> Arbalète).
                Marche sur le socle <em>START</em> / <em>REJOUER</em> (ou <em>Entrée</em> /{' '}
                <em>Espace</em>) pour lancer et gagner des <em>Delix (DLX)</em>. Les versions
                d’armes optimisées s’achètent à la <em>Boutique</em>.
              </div>
              <div>
                <strong style={{ color: '#f97316' }}>Vesper · Zone de Guerre (PvP) :</strong>{' '}
                immense champ de bataille vallonné : vise au réticule et clique pour tirer/attaquer,
                même en mouvement ; <em>1</em> Pistolet standard, <em>3</em> Couteau et <em>4</em>{' '}
                Mains nues sont toujours disponibles. Le pistolet Impulsion et l’arbalète Cryo se
                débloquent à la boutique avec les touches <em>1</em> et <em>2</em>. <em>F</em>{' '}
                donne un coup lourd, maintiens <em>R</em> pour bloquer/parrer et <em>V</em> pour
                esquiver dans la direction du mouvement (<em>Alt</em> fonctionne aussi). Sur mobile,
                utilise les boutons de combat. Courir (<em>Maj</em>) et sauter (<em>Espace</em>)
                restent possibles pendant le combat. Après <strong>3 morts</strong>, le joueur perd
                son équipement et ses objets non cosmétiques, garde ses skins, puis retourne au Hub
                avec <em>50 DLX</em> ; seuls ses <em>Delix</em> tombent au sol.
              </div>
              <div>
                <strong style={{ color: '#f8fafc' }}>Chat, Émotes &amp; Salon :</strong> appuie sur{' '}
                <em>T</em> pour discuter (<em>Échap</em> pour fermer), clique sur <em>Émotes</em>{' '}
                (ou <em>1 / 2 / 3</em>) pour <em>Salut / Danse / Bravo</em>, et sur <em>E</em> (ou
                clique) près d’un canapé/fauteuil pour t’asseoir.
              </div>
              <div>
                <strong style={{ color: '#f8fafc' }}>Sac, Skins &amp; Échanges :</strong> appuie sur{' '}
                <em>I</em> / <em>Tab</em> (ou <em>Sac</em>) pour changer de <em>Skin</em>,
                activer/désactiver un article, le déposer au sol ou proposer un échange par
                consentement après discussion dans le chat. Ton solde <em>Delix</em> reste
                strictement privé.
              </div>
            </div>

            <PwaInstallButton />
            <button
              type="button"
              onClick={() => onToggleTutorial(false)}
              style={{
                alignSelf: 'flex-end',
                padding: '8px 16px',
                borderRadius: '8px',
                border: 'none',
                background: '#00f0ff',
                color: '#0b0e14',
                fontWeight: 700,
                fontSize: '13px',
                cursor: 'pointer',
              }}
            >
              Fermer
            </button>
          </div>
        </div>
      )}

      {isGraphicsSettingsOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Paramètres graphiques"
          onClick={() => onToggleGraphicsSettings(false)}
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(11, 14, 20, 0.72)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '16px',
            zIndex: 35,
            fontFamily: 'system-ui, sans-serif',
          }}
        >
          <div
            onClick={(event) => event.stopPropagation()}
            style={{
              width: '100%',
              maxWidth: '380px',
              borderRadius: '12px',
              background: '#0f172a',
              border: '1px solid rgba(0, 240, 255, 0.55)',
              color: '#f1f5f9',
              padding: '20px',
              display: 'flex',
              flexDirection: 'column',
              gap: '14px',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h2 style={{ margin: 0, fontSize: '18px', color: '#00f0ff' }}>Graphismes</h2>
              <button
                type="button"
                aria-label="Fermer les paramètres graphiques"
                onClick={() => onToggleGraphicsSettings(false)}
                style={{
                  background: 'transparent',
                  border: 'none',
                  color: '#94a3b8',
                  fontSize: '20px',
                  lineHeight: 1,
                  cursor: 'pointer',
                  padding: '2px 6px',
                }}
              >
                ×
              </button>
            </div>
            <label
              htmlFor="graphics-quality"
              style={{ display: 'flex', flexDirection: 'column', gap: '8px', fontSize: '14px' }}
            >
              Qualité graphique
              <select
                id="graphics-quality"
                value={graphicsQuality}
                onChange={(event) => {
                  if (event.target.value === 'low' || event.target.value === 'high') {
                    onGraphicsQualityChange(event.target.value)
                  }
                }}
                style={{
                  padding: '10px',
                  borderRadius: '7px',
                  border: '1px solid rgba(148, 163, 184, 0.5)',
                  background: '#111c30',
                  color: '#f1f5f9',
                  fontSize: '14px',
                }}
              >
                <option value="low">Basse · fluidité (mobile / GPU modeste)</option>
                <option value="high">Haute · rendu cinématographique</option>
              </select>
            </label>
            <p style={{ margin: 0, color: '#94a3b8', fontSize: '12px', lineHeight: 1.5 }}>
              Le mode Haute active les ombres, textures 1024 px, reflets et effets lumineux.
              Post-traitement et reflets sont suspendus pendant une session WebXR.
            </p>
          </div>
        </div>
      )}

      {/* Modale Classement Top 5 (local + Colyseus) */}
      {isLeaderboardOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Classement"
          onClick={() => onToggleLeaderboard(false)}
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(11, 14, 20, 0.65)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '16px',
            zIndex: 30,
            fontFamily: 'system-ui, sans-serif',
          }}
        >
          <div
            onClick={(event) => event.stopPropagation()}
            style={{
              width: '100%',
              maxWidth: '420px',
              borderRadius: '12px',
              background: '#0f172a',
              border: '1px solid rgba(251, 191, 36, 0.55)',
              color: '#f1f5f9',
              padding: '20px',
              display: 'flex',
              flexDirection: 'column',
              gap: '14px',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h2 style={{ margin: 0, fontSize: '18px', color: '#fbbf24' }}>Classement Top 5</h2>
              <button
                type="button"
                aria-label="Fermer le classement"
                onClick={() => onToggleLeaderboard(false)}
                style={{
                  background: 'transparent',
                  border: 'none',
                  color: '#94a3b8',
                  fontSize: '20px',
                  lineHeight: 1,
                  cursor: 'pointer',
                  padding: '2px 6px',
                }}
              >
                ×
              </button>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px', fontSize: '13px' }}>
              <div>
                <div style={{ fontWeight: 700, color: '#00f0ff', marginBottom: '6px' }}>
                  Collecte d&apos;Orbes
                </div>
                {leaderboards.collecte.length === 0 ? (
                  <div style={{ color: '#64748b' }}>Aucun score</div>
                ) : (
                  leaderboards.collecte.map((entry, idx) => (
                    <div
                      key={`${entry.nickname}-${idx}`}
                      style={{ display: 'flex', justifyContent: 'space-between', padding: '3px 0' }}
                    >
                      <span style={{ color: idx === 0 ? '#fbbf24' : '#e2e8f0' }}>
                        {idx + 1}. {entry.nickname}
                      </span>
                      <span style={{ color: '#94a3b8' }}>{entry.value.toFixed(1)} s</span>
                    </div>
                  ))
                )}
              </div>

              <div>
                <div style={{ fontWeight: 700, color: '#c084fc', marginBottom: '6px' }}>
                  Stand de Tir
                </div>
                {leaderboards.tir.length === 0 ? (
                  <div style={{ color: '#64748b' }}>Aucun score</div>
                ) : (
                  leaderboards.tir.map((entry, idx) => (
                    <div
                      key={`${entry.nickname}-${idx}`}
                      style={{ display: 'flex', justifyContent: 'space-between', padding: '3px 0' }}
                    >
                      <span style={{ color: idx === 0 ? '#fbbf24' : '#e2e8f0' }}>
                        {idx + 1}. {entry.nickname}
                      </span>
                      <span style={{ color: '#94a3b8' }}>{entry.value} pts</span>
                    </div>
                  ))
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={() => onToggleLeaderboard(false)}
              style={{
                alignSelf: 'flex-end',
                padding: '8px 16px',
                borderRadius: '8px',
                border: 'none',
                background: '#fbbf24',
                color: '#0b0e14',
                fontWeight: 700,
                fontSize: '13px',
                cursor: 'pointer',
              }}
            >
              Fermer
            </button>
          </div>
        </div>
      )}
    </>
  )
}
