import { useEffect, useRef, useState, type RefObject } from 'react'
import { useFrame } from '@react-three/fiber'
import { type Group } from 'three'
import { AvatarModel, type AvatarAnim, type EmoteId } from './AvatarModel'
import { ChatBubble } from './ChatBubble'
import { getAvatarDef, type AvatarId } from '../../constants/avatars'
import type { RangedWeaponId } from '../../procedural/weaponStats'
import {
  findNearestAvailableSeat,
  PLAYER_COLLISION_RADIUS,
  resolveHorizontalCollisions,
  type AABBCollider,
  type RoomBounds,
  type SeatSpot,
} from '../../scenes/Hub/hubLayout'

export interface JoystickState {
  x: number
  y: number
}

export type MovementPosture = 'stand' | 'crouch' | 'crawl'

export interface EmoteTrigger {
  id: number
  emote: EmoteId
}

export interface AvatarControllerProps {
  playerRef: RefObject<Group | null>
  joystickRef: RefObject<JoystickState>
  cameraYawRef: RefObject<number>
  isRunningRef: RefObject<boolean>
  sprintToggled: boolean
  movementPosture: MovementPosture
  onMovementPostureChange: (posture: MovementPosture) => void
  jumpTrigger: number
  dodgeTrigger?: number
  isChatFocused?: boolean
  chatBubble?: string | null
  emoteTrigger?: EmoteTrigger | null
  avatarId?: AvatarId
  outfitId?: string
  weaponId?: string
  accessoryId?: string
  activeRangeWeaponId?: RangedWeaponId | null
  recoilTrigger?: number
  color?: string
  roomBounds?: RoomBounds
  colliders?: readonly AABBCollider[]
  seats?: readonly SeatSpot[]
  occupiedSeatIds?: ReadonlySet<string>
  activeSeat?: SeatSpot | null
  onRequestStand?: () => void
  onNearbySeatChange?: (seat: SeatSpot | null) => void
  onMoveSample?: (
    x: number,
    z: number,
    rotY: number,
    anim: AvatarAnim,
    seatId: string,
    jumpY: number,
  ) => void
  getGroundY?: (x: number, z: number) => number
  walkSpeed?: number
  runSpeed?: number
  bounds?: number
}

const MOVE_KEYS = new Set([
  'z',
  'q',
  's',
  'd',
  'w',
  'a',
  'arrowup',
  'arrowdown',
  'arrowleft',
  'arrowright',
])

const EMOTE_DURATION_MS: Record<EmoteId, number> = {
  wave: 2500,
  cheer: 2600,
  dance: 3500,
}

const SEAT_PROMPT_DISTANCE = 2.6

// Déplacement PC (ZQSD / WASD / Flèches + Shift) + Mobile (joystick + toggle course) + Émotes + Collisions + Assise
export function AvatarController({
  playerRef,
  joystickRef,
  cameraYawRef,
  isRunningRef,
  sprintToggled,
  movementPosture,
  onMovementPostureChange,
  jumpTrigger,
  dodgeTrigger = 0,
  isChatFocused = false,
  chatBubble = null,
  emoteTrigger = null,
  avatarId,
  outfitId = '',
  weaponId = '',
  accessoryId = '',
  activeRangeWeaponId = null,
  recoilTrigger = 0,
  color = '#e2e8f0',
  roomBounds,
  colliders,
  seats,
  occupiedSeatIds,
  activeSeat = null,
  onRequestStand,
  onNearbySeatChange,
  onMoveSample,
  getGroundY,
  walkSpeed = 4.5,
  runSpeed = 8.0,
  bounds = 45,
}: AvatarControllerProps) {
  const pressedKeysRef = useRef<Set<string>>(new Set())
  const shiftHeldRef = useRef(false)
  const sprintToggledRef = useRef(sprintToggled)
  const chatFocusedRef = useRef(isChatFocused)
  const animRef = useRef<AvatarAnim>('idle')
  const activeEmoteRef = useRef<EmoteId | null>(null)
  const emoteUntilRef = useRef(0)
  const handledEmoteIdRef = useRef(0)
  const activeSeatRef = useRef<SeatSpot | null>(activeSeat)
  const nearbySeatIdRef = useRef<string | null>(null)
  const seatCheckTimerRef = useRef(0)
  const standingCooldownRef = useRef(0)
  const jumpRequestedRef = useRef(false)
  const jumpVelocityRef = useRef(0)
  const jumpOffsetRef = useRef(0)
  const handledJumpTriggerRef = useRef(jumpTrigger)
  const dodgeRequestedRef = useRef(false)
  const dodgeRemainingRef = useRef(0)
  const dodgeCooldownUntilRef = useRef(0)
  const dodgeDirectionXRef = useRef(0)
  const dodgeDirectionZRef = useRef(1)
  const handledDodgeTriggerRef = useRef(dodgeTrigger)
  const [anim, setAnim] = useState<AvatarAnim>('idle')

  useEffect(() => {
    sprintToggledRef.current = sprintToggled
  }, [sprintToggled])

  useEffect(() => {
    if (jumpTrigger === handledJumpTriggerRef.current) return
    handledJumpTriggerRef.current = jumpTrigger
    if (chatFocusedRef.current) return
    jumpRequestedRef.current = true
  }, [jumpTrigger])

  useEffect(() => {
    if (dodgeTrigger === handledDodgeTriggerRef.current) return
    handledDodgeTriggerRef.current = dodgeTrigger
    dodgeRequestedRef.current = true
  }, [dodgeTrigger])

  useEffect(() => {
    const prev = activeSeatRef.current
    activeSeatRef.current = activeSeat
    if (activeSeat) {
      activeEmoteRef.current = null
      emoteUntilRef.current = 0
      animRef.current = 'sit'
      const player = playerRef.current
      if (player) {
        player.position.set(activeSeat.x, activeSeat.y, activeSeat.z)
        player.rotation.y = activeSeat.yaw
      }
      if (nearbySeatIdRef.current !== null) {
        nearbySeatIdRef.current = null
        onNearbySeatChange?.(null)
      }
    } else if (prev) {
      standingCooldownRef.current = performance.now() + 260
      animRef.current = 'idle'
    }
  }, [activeSeat, onNearbySeatChange, playerRef])

  useEffect(() => {
    chatFocusedRef.current = isChatFocused
    if (isChatFocused) {
      pressedKeysRef.current.clear()
      shiftHeldRef.current = false
      jumpRequestedRef.current = false
    }
  }, [isChatFocused])

  // Déclenchement d'une émote rapide avec retour automatique vers 'idle' (ignorée si assis)
  useEffect(() => {
    if (!emoteTrigger || emoteTrigger.id === handledEmoteIdRef.current) return
    handledEmoteIdRef.current = emoteTrigger.id
    if (activeSeatRef.current) return
    activeEmoteRef.current = emoteTrigger.emote
    emoteUntilRef.current = performance.now() + EMOTE_DURATION_MS[emoteTrigger.emote]
    animRef.current = emoteTrigger.emote
    setAnim(emoteTrigger.emote)
  }, [emoteTrigger])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (chatFocusedRef.current) return
      if (
        event.target instanceof HTMLInputElement ||
        event.target instanceof HTMLTextAreaElement ||
        event.target instanceof HTMLSelectElement
      ) {
        return
      }
      if (event.key === 'Shift') {
        shiftHeldRef.current = true
        return
      }
      const key = event.key.toLowerCase()
      if (key === 'c' || key === 'x') {
        if (event.repeat) return
        event.preventDefault()
        const target = key === 'c' ? 'crouch' : 'crawl'
        onMovementPostureChange(movementPosture === target ? 'stand' : target)
        return
      }
      if (key === 'j' || event.code === 'Space') {
        if (event.repeat) return
        event.preventDefault()
        jumpRequestedRef.current = true
        return
      }
      if (!MOVE_KEYS.has(key)) return
      pressedKeysRef.current.add(key)
    }

    const onKeyUp = (event: KeyboardEvent) => {
      if (event.key === 'Shift') {
        shiftHeldRef.current = false
        return
      }
      pressedKeysRef.current.delete(event.key.toLowerCase())
    }

    const onBlur = () => {
      pressedKeysRef.current.clear()
      shiftHeldRef.current = false
    }

    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('keyup', onKeyUp)
    window.addEventListener('blur', onBlur)

    return () => {
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('keyup', onKeyUp)
      window.removeEventListener('blur', onBlur)
    }
  }, [movementPosture, onMovementPostureChange])

  useFrame((_state, delta) => {
    const player = playerRef.current
    if (!player) return

    const dt = Math.min(delta, 0.05)
    const keys = pressedKeysRef.current
    const joystick = joystickRef.current

    let inputRight = 0
    let inputForward = 0

    if (!chatFocusedRef.current) {
      inputRight = joystick.x
      inputForward = -joystick.y

      if (keys.has('q') || keys.has('a') || keys.has('arrowleft')) inputRight -= 1
      if (keys.has('d') || keys.has('arrowright')) inputRight += 1
      if (keys.has('z') || keys.has('w') || keys.has('arrowup')) inputForward += 1
      if (keys.has('s') || keys.has('arrowdown')) inputForward -= 1
    }

    const inputLenSq = inputRight * inputRight + inputForward * inputForward
    const isMoving = inputLenSq >= 0.01
    const now = performance.now()
    if (dodgeRequestedRef.current) {
      dodgeRequestedRef.current = false
      if (now >= dodgeCooldownUntilRef.current && movementPosture !== 'crawl') {
        const camYaw = cameraYawRef.current
        const forwardX = Math.sin(camYaw)
        const forwardZ = Math.cos(camYaw)
        const rightX = -forwardZ
        const rightZ = forwardX
        let dodgeX = rightX * inputRight + forwardX * inputForward
        let dodgeZ = rightZ * inputRight + forwardZ * inputForward
        const dodgeLength = Math.hypot(dodgeX, dodgeZ)
        if (dodgeLength > 0.01) {
          dodgeX /= dodgeLength
          dodgeZ /= dodgeLength
        } else {
          dodgeX = forwardX
          dodgeZ = forwardZ
        }
        dodgeDirectionXRef.current = dodgeX
        dodgeDirectionZRef.current = dodgeZ
        dodgeRemainingRef.current = 0.22
        dodgeCooldownUntilRef.current = now + 1600
      }
    }
    const isDodging = dodgeRemainingRef.current > 0

    // État assis : verrouille la marche jusqu'à ce que le joueur se lève (ou touche une direction)
    const currentSeat = activeSeatRef.current
    if (currentSeat) {
      jumpRequestedRef.current = false
      dodgeRequestedRef.current = false
      dodgeRemainingRef.current = 0
      jumpVelocityRef.current = 0
      jumpOffsetRef.current = 0
      isRunningRef.current = false
      player.position.set(currentSeat.x, currentSeat.y, currentSeat.z)
      player.rotation.y = currentSeat.yaw
      if (isMoving && onRequestStand) {
        onRequestStand()
        return
      }
      if (animRef.current !== 'sit') {
        animRef.current = 'sit'
        setAnim('sit')
      }
      if (onMoveSample) {
        onMoveSample(player.position.x, player.position.z, player.rotation.y, 'sit', currentSeat.id, 0)
      }
      return
    }

    if (jumpRequestedRef.current) {
      jumpRequestedRef.current = false
      if (movementPosture !== 'crawl' && jumpVelocityRef.current <= 0) {
        jumpVelocityRef.current = 5.2
        activeEmoteRef.current = null
        emoteUntilRef.current = 0
      }
    }

    if (jumpVelocityRef.current !== 0 || jumpOffsetRef.current > 0) {
      jumpVelocityRef.current -= 16 * dt
      jumpOffsetRef.current = Math.max(0, jumpOffsetRef.current + jumpVelocityRef.current * dt)
      if (jumpOffsetRef.current === 0) jumpVelocityRef.current = 0
    }
    const groundY = getGroundY ? getGroundY(player.position.x, player.position.z) : 0
    const jumpY = jumpOffsetRef.current
    player.position.y = groundY + jumpY

    // Détection légère du siège libre le plus proche pour le prompt [E] S'asseoir
    if (seats && seats.length > 0 && onNearbySeatChange) {
      seatCheckTimerRef.current += dt
      if (seatCheckTimerRef.current >= 0.12) {
        seatCheckTimerRef.current = 0
        const emptySet = occupiedSeatIds ?? EMPTY_SEAT_SET
        const found = findNearestAvailableSeat(
          player.position.x,
          player.position.z,
          seats,
          emptySet,
          SEAT_PROMPT_DISTANCE,
        )
        const nextId = found ? found.id : null
        if (nextId !== nearbySeatIdRef.current) {
          nearbySeatIdRef.current = nextId
          onNearbySeatChange(found)
        }
      }
    } else if (nearbySeatIdRef.current !== null) {
      nearbySeatIdRef.current = null
      onNearbySeatChange?.(null)
    }

    if ((!isMoving && !isDodging) || performance.now() < standingCooldownRef.current) {
      isRunningRef.current = false

      // Gestion de l'émote active et retour automatique vers 'idle'
      const currentEmote = activeEmoteRef.current
      if (jumpY > 0.02) {
        if (animRef.current !== 'jump') {
          animRef.current = 'jump'
          setAnim('jump')
        }
      } else if (currentEmote) {
        if (performance.now() >= emoteUntilRef.current) {
          activeEmoteRef.current = null
          animRef.current = 'idle'
          setAnim('idle')
        } else if (animRef.current !== currentEmote) {
          animRef.current = currentEmote
          setAnim(currentEmote)
        }
      } else {
        const postureAnim: AvatarAnim = movementPosture === 'crawl' ? 'crawl' : movementPosture === 'crouch' ? 'crouch' : 'idle'
        if (animRef.current !== postureAnim) {
          animRef.current = postureAnim
          setAnim(postureAnim)
        }
      }

      if (onMoveSample) {
        onMoveSample(player.position.x, player.position.z, player.rotation.y, animRef.current, '', jumpY)
      }
      return
    }

    // Dès que le joueur marche/court, l'émote s'annule immédiatement
    if (activeEmoteRef.current !== null) {
      activeEmoteRef.current = null
      emoteUntilRef.current = 0
    }

    let mag = Math.sqrt(inputLenSq)
    if (mag > 1) {
      const invLen = 1 / mag
      inputRight *= invLen
      inputForward *= invLen
      mag = 1
    }

    const wantsRun =
      movementPosture === 'stand' && (shiftHeldRef.current || sprintToggledRef.current)
    const postureSpeed = movementPosture === 'crawl' ? 0.32 : movementPosture === 'crouch' ? 0.55 : 1
    const activeSpeed = (wantsRun ? runSpeed : walkSpeed) * postureSpeed

    // Repère horizontal aligné sur la direction de la caméra (aucune allocation)
    const camYaw = cameraYawRef.current
    const forwardX = Math.sin(camYaw)
    const forwardZ = Math.cos(camYaw)
    const rightX = -forwardZ
    const rightZ = forwardX

    const moveX = rightX * inputRight + forwardX * inputForward
    const moveZ = rightZ * inputRight + forwardZ * inputForward

    const dodgeStep = Math.min(dt, dodgeRemainingRef.current)
    const rawX =
      player.position.x +
      moveX * activeSpeed * dt +
      dodgeDirectionXRef.current * 12 * dodgeStep
    const rawZ =
      player.position.z +
      moveZ * activeSpeed * dt +
      dodgeDirectionZRef.current * 12 * dodgeStep
    dodgeRemainingRef.current = Math.max(0, dodgeRemainingRef.current - dt)

    if (roomBounds) {
      const [rx, rz] = resolveHorizontalCollisions(
        rawX,
        rawZ,
        PLAYER_COLLISION_RADIUS,
        roomBounds,
        colliders,
      )
      player.position.x = rx
      player.position.z = rz
    } else {
      player.position.x = Math.max(-bounds, Math.min(bounds, rawX))
      player.position.z = Math.max(-bounds, Math.min(bounds, rawZ))
    }
    player.position.y = (getGroundY ? getGroundY(player.position.x, player.position.z) : 0) + jumpY

    // Orientation fluide vers la direction de déplacement
    const targetYaw = Math.atan2(moveX, moveZ)
    let angleDiff = targetYaw - player.rotation.y
    while (angleDiff > Math.PI) angleDiff -= Math.PI * 2
    while (angleDiff < -Math.PI) angleDiff += Math.PI * 2
    player.rotation.y += angleDiff * Math.min(1, dt * 12)

    const currentSpeed = mag * activeSpeed
    const nextAnim: AvatarAnim =
      jumpY > 0.02
        ? 'jump'
        : isDodging
          ? 'run'
        : movementPosture === 'crawl'
          ? 'crawl_move'
          : movementPosture === 'crouch'
            ? currentSpeed <= 0.1
              ? 'crouch'
              : 'crouch_walk'
            : currentSpeed <= 0.1
              ? 'idle'
              : wantsRun && currentSpeed > walkSpeed * 0.6
                ? 'run'
                : 'walk'
    isRunningRef.current = nextAnim === 'run'

    if (animRef.current !== nextAnim) {
      animRef.current = nextAnim
      setAnim(nextAnim)
    }

    if (onMoveSample) {
      onMoveSample(player.position.x, player.position.z, player.rotation.y, nextAnim, '', jumpY)
    }
  })

  const effectiveAnim: AvatarAnim = activeSeat ? 'sit' : anim
  const baseBubbleY = getAvatarDef(avatarId).labelHeight + 0.12
  const bubbleY = effectiveAnim === 'sit' ? baseBubbleY - 0.34 : baseBubbleY

  return (
    <group ref={playerRef} name="avatar-controller" position={[0, 0, 12.2]} rotation={[0, Math.PI, 0]}>
      <AvatarModel
        anim={effectiveAnim}
        avatarId={avatarId}
        outfitId={outfitId}
        weaponId={weaponId}
        accessoryId={accessoryId}
        activeRangeWeaponId={activeRangeWeaponId}
        recoilTrigger={recoilTrigger}
        color={color}
      />
      <ChatBubble text={chatBubble} color={color} yOffset={bubbleY} />
    </group>
  )
}

const EMPTY_SEAT_SET: ReadonlySet<string> = new Set<string>()
