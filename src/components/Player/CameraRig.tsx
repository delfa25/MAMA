import { useEffect, useRef, type RefObject } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { PerspectiveCamera, Vector3, type Group } from 'three'
import type { RoomBounds } from '../../scenes/Hub/hubLayout'

export type CameraMode = 'tps' | 'fps'

export interface CameraRigProps {
  targetRef: RefObject<Group | null>
  cameraYawRef: RefObject<number>
  snapRequestedRef: RefObject<boolean>
  isRunningRef: RefObject<boolean>
  roomBounds?: RoomBounds
  getGroundY?: (x: number, z: number) => number
  mode?: CameraMode
  smoothness?: number
  followYawSpeed?: number
  moveThreshold?: number
  manualPauseMs?: number
}

const TPS_DISTANCE = 5.5
const TPS_RUN_DISTANCE_OFFSET = 1.0
const TPS_LOOK_HEIGHT = 1.15
const DEFAULT_PITCH = 0.30 // ~17° au-dessus de l'horizon
const MIN_PITCH = -0.35 // Permet de lever les yeux vers le ciel / plafond vitré
const MAX_PITCH = 1.12 // ~64° vue plongeante
const MIN_CAMERA_Y = 0.48
const LOOK_UP_GAIN = 2.6

const BASE_FOV = 60
const RUN_FOV_OFFSET = 5
const FOV_UPDATE_EPSILON = 0.05
const RUN_CAM_SMOOTHNESS = 4.8

const DEFAULT_FOLLOW_YAW_SPEED = 2.2
const DEFAULT_MOVE_THRESHOLD = 0.35 // u/s
const DEFAULT_MANUAL_PAUSE_MS = 1200
const ANGLE_DEADZONE_RAD = 0.03
const BACKWARD_GUARD_RAD = Math.PI * 0.82 // ~148° : évite un demi-tour brutal sur un simple pas en arrière
const DRAG_SENSITIVITY_YAW = 0.0055
const DRAG_SENSITIVITY_PITCH = 0.0045
const SNAP_DISTANCE_SQ = 16
const PORTAL_SETTLE_MS = 450
const TWO_PI = Math.PI * 2

const desiredPosition = new Vector3()
const desiredLookAt = new Vector3()
const currentLookAt = new Vector3(0, TPS_LOOK_HEIGHT, 12.2)

function clamp(value: number, min: number, max: number): number {
  return value < min ? min : value > max ? max : value
}

// Écart angulaire le plus court dans [-π, π] (sans saut à la frontière ±π)
function shortestAngleDelta(current: number, target: number): number {
  let diff = (target - current) % TWO_PI
  if (diff > Math.PI) diff -= TWO_PI
  else if (diff < -Math.PI) diff += TWO_PI
  return diff
}

// Normalise un angle dans [-π, π]
function wrapAngle(angle: number): number {
  let a = angle % TWO_PI
  if (a > Math.PI) a -= TWO_PI
  else if (a < -Math.PI) a += TWO_PI
  return a
}

// Caméra TPS / FPS avec auto-alignement yaw, recul + FOV dynamiques en course et respect WebXR
export function CameraRig({
  targetRef,
  cameraYawRef,
  snapRequestedRef,
  isRunningRef,
  roomBounds,
  getGroundY,
  mode = 'tps',
  smoothness = 6,
  followYawSpeed = DEFAULT_FOLLOW_YAW_SPEED,
  moveThreshold = DEFAULT_MOVE_THRESHOLD,
  manualPauseMs = DEFAULT_MANUAL_PAUSE_MS,
}: CameraRigProps) {
  const gl = useThree((state) => state.gl)

  const prevXRef = useRef(0)
  const prevZRef = useRef(0)
  const hasPrevPosRef = useRef(false)
  const isDraggingRef = useRef(false)
  const dragPointerIdRef = useRef<number | null>(null)
  const lastDragXRef = useRef(0)
  const lastDragYRef = useRef(0)
  const pitchRef = useRef(DEFAULT_PITCH)
  const manualPauseUntilRef = useRef(0)
  const runBlendRef = useRef(0)

  // Contrôle manuel souris/tactile : gauche/droite (yaw) et haut/bas (pitch)
  useEffect(() => {
    const dom = gl.domElement

    const onPointerDown = (event: PointerEvent) => {
      if (event.pointerType === 'mouse' && event.button !== 0 && event.button !== 2) return
      if (dragPointerIdRef.current !== null) return
      dragPointerIdRef.current = event.pointerId
      isDraggingRef.current = true
      lastDragXRef.current = event.clientX
      lastDragYRef.current = event.clientY
      manualPauseUntilRef.current = performance.now() + manualPauseMs
    }

    const onPointerMove = (event: PointerEvent) => {
      if (!isDraggingRef.current || dragPointerIdRef.current !== event.pointerId) return
      const dx = event.clientX - lastDragXRef.current
      const dy = event.clientY - lastDragYRef.current
      lastDragXRef.current = event.clientX
      lastDragYRef.current = event.clientY
      cameraYawRef.current = wrapAngle(cameraYawRef.current - dx * DRAG_SENSITIVITY_YAW)
      // Glisser vers le bas regarde vers le bas (caméra plus haute), vers le haut regarde vers le ciel
      pitchRef.current = clamp(pitchRef.current + dy * DRAG_SENSITIVITY_PITCH, MIN_PITCH, MAX_PITCH)
      manualPauseUntilRef.current = performance.now() + manualPauseMs
    }

    const endDrag = (event: PointerEvent) => {
      if (dragPointerIdRef.current !== event.pointerId) return
      dragPointerIdRef.current = null
      isDraggingRef.current = false
      manualPauseUntilRef.current = performance.now() + manualPauseMs
    }

    const onContextMenu = (event: MouseEvent) => {
      event.preventDefault()
    }

    dom.addEventListener('pointerdown', onPointerDown)
    dom.addEventListener('contextmenu', onContextMenu)
    window.addEventListener('pointermove', onPointerMove)
    window.addEventListener('pointerup', endDrag)
    window.addEventListener('pointercancel', endDrag)

    return () => {
      dom.removeEventListener('pointerdown', onPointerDown)
      dom.removeEventListener('contextmenu', onContextMenu)
      window.removeEventListener('pointermove', onPointerMove)
      window.removeEventListener('pointerup', endDrag)
      window.removeEventListener('pointercancel', endDrag)
    }
  }, [cameraYawRef, gl.domElement, manualPauseMs])

  useFrame((state, delta) => {
    // Respect strict de la pose de la tête et de la projection en session WebXR
    if (state.gl.xr.isPresenting) {
      hasPrevPosRef.current = false
      return
    }

    const target = targetRef.current
    if (!target) return

    const dt = Math.min(delta, 0.05)
    const now = performance.now()

    if (snapRequestedRef.current) {
      hasPrevPosRef.current = false
    }

    // Auto-alignement progressif sur le cap de déplacement horizontal (TPS uniquement, zéro allocation)
    if (mode === 'tps' && dt > 0.0001) {
      if (hasPrevPosRef.current) {
        const vx = (target.position.x - prevXRef.current) / dt
        const vz = (target.position.z - prevZRef.current) / dt
        const speedSq = vx * vx + vz * vz

        const autoAlignAllowed =
          !isDraggingRef.current && now >= manualPauseUntilRef.current

        if (autoAlignAllowed && speedSq > moveThreshold * moveThreshold) {
          const targetYaw = Math.atan2(vx, vz)
          const diff = shortestAngleDelta(cameraYawRef.current, targetYaw)
          const absDiff = Math.abs(diff)

          if (absDiff > ANGLE_DEADZONE_RAD && absDiff < BACKWARD_GUARD_RAD) {
            const yawAlpha = 1 - Math.exp(-followYawSpeed * dt)
            cameraYawRef.current = wrapAngle(cameraYawRef.current + diff * yawAlpha)
          }
        }
      } else {
        hasPrevPosRef.current = true
      }

      prevXRef.current = target.position.x
      prevZRef.current = target.position.z
    }

    // Recul dynamique + léger élargissement du FOV pendant la course
    const targetRunBlend = isRunningRef.current ? 1 : 0
    const runAlpha = 1 - Math.exp(-RUN_CAM_SMOOTHNESS * dt)
    runBlendRef.current += (targetRunBlend - runBlendRef.current) * runAlpha

    if (state.camera instanceof PerspectiveCamera) {
      const targetFov = BASE_FOV + RUN_FOV_OFFSET * runBlendRef.current
      if (Math.abs(state.camera.fov - targetFov) > FOV_UPDATE_EPSILON) {
        state.camera.fov = targetFov
        state.camera.updateProjectionMatrix()
      }
    }

    const alpha = 1 - Math.exp(-smoothness * dt)

    if (mode === 'fps') {
      const lookPitchOffset = -Math.sin(pitchRef.current) * 2.5
      desiredPosition.set(target.position.x, target.position.y + 1.4, target.position.z)
      desiredLookAt.set(
        target.position.x + Math.sin(cameraYawRef.current) * 5,
        target.position.y + 1.35 + lookPitchOffset,
        target.position.z + Math.cos(cameraYawRef.current) * 5,
      )
    } else {
      const yaw = cameraYawRef.current
      const pitch = pitchRef.current
      const forwardX = Math.sin(yaw)
      const forwardZ = Math.cos(yaw)
      const dynamicDistance = TPS_DISTANCE + TPS_RUN_DISTANCE_OFFSET * runBlendRef.current

      // Calcul orbite 3D avec plancher de sécurité au-dessus du sol (y >= MIN_CAMERA_Y)
      const cosP = Math.cos(pitch)
      const sinP = Math.sin(pitch)
      const horizDist = Math.max(1.8, dynamicDistance * cosP)
      const camX = target.position.x - forwardX * horizDist
      const camZ = target.position.z - forwardZ * horizDist
      const floorY = (getGroundY ? getGroundY(camX, camZ) : 0) + MIN_CAMERA_Y
      const rawCamY = target.position.y + TPS_LOOK_HEIGHT + dynamicDistance * sinP
      const camY = Math.max(floorY, rawCamY)
      // Quand le joueur regarde fortement vers le haut, relève la cible pour garder une inclinaison naturelle
      const extraLookUp = rawCamY < floorY ? (floorY - rawCamY) * LOOK_UP_GAIN : 0

      desiredPosition.set(camX, camY, camZ)
      desiredLookAt.set(
        target.position.x,
        target.position.y + TPS_LOOK_HEIGHT + extraLookUp,
        target.position.z,
      )
    }

    if (roomBounds) {
      desiredPosition.x = clamp(desiredPosition.x, roomBounds.minX, roomBounds.maxX)
      desiredPosition.z = clamp(desiredPosition.z, roomBounds.minZ, roomBounds.maxZ)
    }

    const isJumpSnap =
      snapRequestedRef.current ||
      desiredPosition.distanceToSquared(state.camera.position) > SNAP_DISTANCE_SQ

    if (isJumpSnap) {
      snapRequestedRef.current = false
      pitchRef.current = DEFAULT_PITCH
      prevXRef.current = target.position.x
      prevZRef.current = target.position.z
      hasPrevPosRef.current = true
      manualPauseUntilRef.current = Math.max(manualPauseUntilRef.current, now + PORTAL_SETTLE_MS)
      state.camera.position.copy(desiredPosition)
      currentLookAt.copy(desiredLookAt)
    } else {
      state.camera.position.lerp(desiredPosition, alpha)
      currentLookAt.lerp(desiredLookAt, alpha)
    }
    const camFloorY =
      (getGroundY ? getGroundY(state.camera.position.x, state.camera.position.z) : 0) + MIN_CAMERA_Y
    state.camera.position.y = Math.max(camFloorY, state.camera.position.y)
    if (roomBounds) {
      state.camera.position.x = clamp(state.camera.position.x, roomBounds.minX, roomBounds.maxX)
      state.camera.position.z = clamp(state.camera.position.z, roomBounds.minZ, roomBounds.maxZ)
    }
    state.camera.lookAt(currentLookAt)
  })

  return null
}
