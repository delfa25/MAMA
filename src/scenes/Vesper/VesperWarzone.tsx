import { useCallback, useEffect, useRef, type MutableRefObject, type RefObject } from 'react'
import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber'
import { Text } from '@react-three/drei'
import { Quaternion, Raycaster, Vector2, Vector3, type Group, type Mesh } from 'three'
import { Portal } from '../../components/Scene/Portal'
import type { DroppedCoinData, RemotePlayerData } from '../../network/colyseusClient'
import { VesperLandscape } from './VesperLandscape'
import {
  getVesperHeight,
  VESPER_RETURN_PORTAL,
  VESPER_SIGN_POS,
  VESPER_SIGN_ROT_Y,
} from './vesperLayout'

export interface VesperTracerEvent {
  id: number
  fromX: number
  fromY: number
  fromZ: number
  toX: number
  toY: number
  toZ: number
  color: string
}

export interface VesperBurstEvent {
  id: number
  x: number
  z: number
}

export interface VesperWarzoneProps {
  playerRef: RefObject<Group | null>
  remotePlayersRef: RefObject<Map<string, RemotePlayerData>>
  cooldownUntilRef: RefObject<number>
  droppedCoins: DroppedCoinData[]
  tracerEvent: VesperTracerEvent | null
  burstEvent: VesperBurstEvent | null
  lightFireRef: MutableRefObject<(() => void) | null>
  heavyFireRef: MutableRefObject<(() => void) | null>
  lightRange: number
  heavyRange: number
  onPickupCoin: (coinId: string) => void
  onFireTarget: (
    targetSessionId: string,
    targetX: number,
    targetY: number,
    targetZ: number,
    aimYaw: number,
    attackType: 'light' | 'heavy',
  ) => void
  onFireMiss: (targetX: number, targetY: number, targetZ: number, attackType: 'light' | 'heavy') => void
  onExit: () => void
}

const AUTO_PICKUP_DIST_SQ = 2.45 * 2.45
const TRACER_POOL_SIZE = 6
const TRACER_LIFE = 0.14
const BURST_SHARD_COUNT = 10
const BURST_LIFE = 1.15
const GRAVITY = 12

const _up = new Vector3(0, 1, 0)
const _dir = new Vector3()
const _quat = new Quaternion()
const _aimCenter = new Vector2(0, 0)

function VesperAimController({
  remotePlayersRef,
  lightFireRef,
  heavyFireRef,
  lightRange,
  heavyRange,
  onFireTarget,
  onFireMiss,
}: Pick<
  VesperWarzoneProps,
  'remotePlayersRef' | 'lightFireRef' | 'heavyFireRef' | 'lightRange' | 'heavyRange' | 'onFireTarget' | 'onFireMiss'
>) {
  const camera = useThree((state) => state.camera)
  const dom = useThree((state) => state.gl.domElement)
  const raycasterRef = useRef(new Raycaster())
  const targetRef = useRef(new Vector3())
  const offsetRef = useRef(new Vector3())
  const fire = useCallback((attackType: 'light' | 'heavy') => {
    const range = attackType === 'heavy' ? heavyRange : lightRange
    const raycaster = raycasterRef.current
    raycaster.setFromCamera(_aimCenter, camera)
    const direction = raycaster.ray.direction
    const origin = raycaster.ray.origin
    let bestDistance = range
    let bestTarget: RemotePlayerData | null = null

    remotePlayersRef.current.forEach((remote) => {
      if (!remote.alive) return
      targetRef.current.set(
        remote.x,
        getVesperHeight(remote.x, remote.z) + remote.jumpY + 1,
        remote.z,
      )
      const offset = offsetRef.current.subVectors(targetRef.current, origin)
      const along = offset.dot(direction)
      if (along <= 0 || along > bestDistance) return
      const perpendicularSq = offset.lengthSq() - along * along
      if (perpendicularSq > 0.62 * 0.62) return
      bestDistance = along
      bestTarget = remote
    })

    const aimYaw = Math.atan2(direction.x, direction.z)
    if (bestTarget) {
      const target = bestTarget as RemotePlayerData
      onFireTarget(
        target.sessionId,
        target.x,
        getVesperHeight(target.x, target.z) + target.jumpY + 1,
        target.z,
        aimYaw,
        attackType,
      )
      return
    }

    const miss = targetRef.current.copy(direction).multiplyScalar(range).add(origin)
    onFireMiss(miss.x, miss.y, miss.z, attackType)
  }, [camera, heavyRange, lightRange, onFireMiss, onFireTarget, remotePlayersRef])

  useEffect(() => {
    lightFireRef.current = () => fire('light')
    heavyFireRef.current = () => fire('heavy')
    return () => {
      lightFireRef.current = null
      heavyFireRef.current = null
    }
  }, [fire, heavyFireRef, lightFireRef])

  useEffect(() => {
    let pointerX = 0
    let pointerY = 0
    let pointerId: number | null = null
    const onPointerDown = (event: PointerEvent) => {
      if (event.button !== 0 || event.target !== dom) return
      pointerId = event.pointerId
      pointerX = event.clientX
      pointerY = event.clientY
    }
    const onPointerUp = (event: PointerEvent) => {
      if (event.button !== 0 || event.pointerId !== pointerId) return
      pointerId = null
      if (Math.hypot(event.clientX - pointerX, event.clientY - pointerY) <= 6) {
        lightFireRef.current?.()
      }
    }
    const onPointerCancel = () => {
      pointerId = null
    }
    dom.addEventListener('pointerdown', onPointerDown)
    window.addEventListener('pointerup', onPointerUp)
    window.addEventListener('pointercancel', onPointerCancel)
    return () => {
      dom.removeEventListener('pointerdown', onPointerDown)
      window.removeEventListener('pointerup', onPointerUp)
      window.removeEventListener('pointercancel', onPointerCancel)
    }
  }, [dom, lightFireRef])

  return null
}

interface TracerSlot {
  life: number
  maxLife: number
}

interface BurstShard {
  active: boolean
  life: number
  x: number
  y: number
  z: number
  vx: number
  vy: number
  vz: number
}

function DroppedCoinMesh({
  coin,
  playerRef,
  onPickup,
  lastAskMapRef,
}: {
  coin: DroppedCoinData
  playerRef: RefObject<Group | null>
  onPickup: (id: string) => void
  lastAskMapRef: RefObject<Map<string, number>>
}) {
  const groupRef = useRef<Group | null>(null)
  const spinRef = useRef<Mesh | null>(null)
  const labelRef = useRef<Group | null>(null)
  const fallYRef = useRef<number>(getVesperHeight(coin.x, coin.z) + coin.y)
  const velYRef = useRef<number>(1.4)
  const phaseRef = useRef<number>((coin.ts % 1000) * 0.00628)
  const bobTimeRef = useRef<number>(0)

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05)
    bobTimeRef.current += dt
    const group = groupRef.current
    if (!group) return

    const groundY = getVesperHeight(coin.x, coin.z)
    const restY = groundY + 0.34
    if (fallYRef.current > restY || velYRef.current > 0) {
      velYRef.current -= GRAVITY * dt
      fallYRef.current += velYRef.current * dt
      if (fallYRef.current <= restY) {
        fallYRef.current = restY
        velYRef.current = Math.abs(velYRef.current) > 1.8 ? Math.abs(velYRef.current) * 0.38 : 0
      }
    }

    const bob = velYRef.current === 0 ? Math.sin(bobTimeRef.current * 3.4 + phaseRef.current) * 0.08 : 0
    group.position.set(coin.x, fallYRef.current + bob, coin.z)

    if (spinRef.current) {
      spinRef.current.rotation.y += dt * 3.2
    }
    if (labelRef.current) {
      labelRef.current.rotation.y = Math.atan2(
        state.camera.position.x - coin.x,
        state.camera.position.z - coin.z,
      )
    }

    const player = playerRef.current
    if (!player) return
    const dx = player.position.x - coin.x
    const dz = player.position.z - coin.z
    if (dx * dx + dz * dz <= AUTO_PICKUP_DIST_SQ) {
      const now = performance.now()
      const last = lastAskMapRef.current.get(coin.id) ?? 0
      if (now - last > 550) {
        lastAskMapRef.current.set(coin.id, now)
        onPickup(coin.id)
      }
    }
  })

  const handleClick = (event: ThreeEvent<MouseEvent>) => {
    event.stopPropagation()
    onPickup(coin.id)
  }

  return (
    <group ref={groupRef} position={[coin.x, getVesperHeight(coin.x, coin.z) + coin.y, coin.z]}>
      <mesh
        ref={spinRef}
        rotation={[Math.PI * 0.5, 0, 0]}
        onClick={handleClick}
      >
        <cylinderGeometry args={[0.26, 0.26, 0.075, 14]} />
        <meshStandardMaterial
          color="#fbbf24"
          emissive="#f59e0b"
          emissiveIntensity={1.25}
          metalness={0.85}
          roughness={0.18}
        />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.28, 0]}>
        <ringGeometry args={[0.24, 0.36, 16]} />
        <meshBasicMaterial color="#fde047" transparent opacity={0.45} />
      </mesh>
      <group ref={labelRef} position={[0, 0.44, 0]}>
        <Text
          fontSize={0.18}
          color="#fde68a"
          outlineWidth={0.015}
          outlineColor="#1c1917"
          anchorX="center"
          anchorY="bottom"
        >
          {`+${coin.amount} DLX`}
        </Text>
      </group>
    </group>
  )
}

function TracerPool({ tracerEvent }: { tracerEvent: VesperTracerEvent | null }) {
  const meshRefs = useRef<(Mesh | null)[]>([])
  const slotsRef = useRef<TracerSlot[]>(
    Array.from({ length: TRACER_POOL_SIZE }, () => ({ life: 0, maxLife: TRACER_LIFE })),
  )
  const cursorRef = useRef(0)
  const handledIdRef = useRef(0)

  useEffect(() => {
    if (!tracerEvent || tracerEvent.id === handledIdRef.current) return
    handledIdRef.current = tracerEvent.id
    const idx = cursorRef.current % TRACER_POOL_SIZE
    cursorRef.current += 1
    const mesh = meshRefs.current[idx]
    if (!mesh) return

    const dx = tracerEvent.toX - tracerEvent.fromX
    const dy = tracerEvent.toY - tracerEvent.fromY
    const dz = tracerEvent.toZ - tracerEvent.fromZ
    const len = Math.max(0.2, Math.hypot(dx, dy, dz))
    _dir.set(dx / len, dy / len, dz / len)
    _quat.setFromUnitVectors(_up, _dir)

    mesh.position.set(
      (tracerEvent.fromX + tracerEvent.toX) * 0.5,
      (tracerEvent.fromY + tracerEvent.toY) * 0.5,
      (tracerEvent.fromZ + tracerEvent.toZ) * 0.5,
    )
    mesh.quaternion.copy(_quat)
    mesh.scale.set(1, len, 1)
    mesh.visible = true
    const mat = mesh.material
    if (mat && 'color' in mat && typeof mat.color === 'object' && mat.color && 'set' in mat.color) {
      ;(mat.color as { set: (c: string) => void }).set(tracerEvent.color)
    }
    slotsRef.current[idx].life = TRACER_LIFE
    slotsRef.current[idx].maxLife = TRACER_LIFE
  }, [tracerEvent])

  useFrame((_state, delta) => {
    const dt = Math.min(delta, 0.05)
    for (let i = 0; i < TRACER_POOL_SIZE; i++) {
      const slot = slotsRef.current[i]
      if (slot.life <= 0) continue
      slot.life -= dt
      const mesh = meshRefs.current[i]
      if (!mesh) continue
      if (slot.life <= 0) {
        mesh.visible = false
      } else {
        const s = 0.4 + 0.6 * (slot.life / slot.maxLife)
        mesh.scale.x = s
        mesh.scale.z = s
      }
    }
  })

  return (
    <group name="vesper-tracers">
      {Array.from({ length: TRACER_POOL_SIZE }, (_, idx) => (
        <mesh
          key={idx}
          ref={(el) => {
            meshRefs.current[idx] = el
          }}
          visible={false}
        >
          <cylinderGeometry args={[0.045, 0.045, 1, 6]} />
          <meshBasicMaterial color="#fb923c" toneMapped={false} />
        </mesh>
      ))}
    </group>
  )
}

function CoinBurstFX({ burstEvent }: { burstEvent: VesperBurstEvent | null }) {
  const meshRefs = useRef<(Mesh | null)[]>([])
  const shardsRef = useRef<BurstShard[]>(
    Array.from({ length: BURST_SHARD_COUNT }, () => ({
      active: false,
      life: 0,
      x: 0,
      y: 0,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
    })),
  )
  const handledIdRef = useRef(0)

  useEffect(() => {
    if (!burstEvent || burstEvent.id === handledIdRef.current) return
    handledIdRef.current = burstEvent.id
    const baseY = getVesperHeight(burstEvent.x, burstEvent.z) + 1.15
    for (let i = 0; i < BURST_SHARD_COUNT; i++) {
      const shard = shardsRef.current[i]
      const angle = (i / BURST_SHARD_COUNT) * Math.PI * 2 + 0.25
      const speed = 2.6 + (i % 3) * 1.1
      shard.active = true
      shard.life = BURST_LIFE
      shard.x = burstEvent.x
      shard.y = baseY
      shard.z = burstEvent.z
      shard.vx = Math.cos(angle) * speed
      shard.vy = 4.2 + (i % 4) * 0.9
      shard.vz = Math.sin(angle) * speed
      const mesh = meshRefs.current[i]
      if (mesh) {
        mesh.position.set(shard.x, shard.y, shard.z)
        mesh.visible = true
      }
    }
  }, [burstEvent])

  useFrame((_state, delta) => {
    const dt = Math.min(delta, 0.05)
    for (let i = 0; i < BURST_SHARD_COUNT; i++) {
      const shard = shardsRef.current[i]
      if (!shard.active) continue
      shard.life -= dt
      const mesh = meshRefs.current[i]
      if (shard.life <= 0) {
        shard.active = false
        if (mesh) mesh.visible = false
        continue
      }
      shard.vy -= GRAVITY * dt
      shard.x += shard.vx * dt
      shard.y += shard.vy * dt
      shard.z += shard.vz * dt
      const floorY = getVesperHeight(shard.x, shard.z) + 0.14
      if (shard.y < floorY) {
        shard.y = floorY
        shard.vy = Math.abs(shard.vy) * 0.35
      }
      if (mesh) {
        mesh.position.set(shard.x, shard.y, shard.z)
        mesh.rotation.x += dt * 7
        mesh.rotation.y += dt * 9
      }
    }
  })

  return (
    <group name="vesper-death-burst">
      {Array.from({ length: BURST_SHARD_COUNT }, (_, idx) => (
        <mesh
          key={idx}
          ref={(el) => {
            meshRefs.current[idx] = el
          }}
          visible={false}
        >
          <cylinderGeometry args={[0.16, 0.16, 0.055, 10]} />
          <meshBasicMaterial color="#fde047" toneMapped={false} />
        </mesh>
      ))}
    </group>
  )
}

// Planète de guerre Vesper (3 morts = perte d'équipement, skins conservés et Delix au sol)
export function VesperWarzone({
  playerRef,
  remotePlayersRef,
  cooldownUntilRef,
  droppedCoins,
  tracerEvent,
  burstEvent,
  lightFireRef,
  heavyFireRef,
  lightRange,
  heavyRange,
  onPickupCoin,
  onFireTarget,
  onFireMiss,
  onExit,
}: VesperWarzoneProps) {
  const lastAskMapRef = useRef<Map<string, number>>(new Map())

  const portalY = getVesperHeight(VESPER_RETURN_PORTAL[0], VESPER_RETURN_PORTAL[2])
  const signY = getVesperHeight(VESPER_SIGN_POS[0], VESPER_SIGN_POS[2])

  return (
    <group name="vesper-warzone">
      <VesperAimController
        remotePlayersRef={remotePlayersRef}
        lightFireRef={lightFireRef}
        heavyFireRef={heavyFireRef}
        lightRange={lightRange}
        heavyRange={heavyRange}
        onFireTarget={onFireTarget}
        onFireMiss={onFireMiss}
      />
      <VesperLandscape />

      {/* Pancarte placée sur le côté (non traversable via VESPER_COLLIDERS) */}
      <group position={[VESPER_SIGN_POS[0], signY, VESPER_SIGN_POS[2]]} rotation={[0, VESPER_SIGN_ROT_Y, 0]}>
        <mesh position={[-2.2, 0.9, 0]}>
          <cylinderGeometry args={[0.08, 0.1, 1.8, 8]} />
          <meshStandardMaterial color="#3b2f2a" />
        </mesh>
        <mesh position={[2.2, 0.9, 0]}>
          <cylinderGeometry args={[0.08, 0.1, 1.8, 8]} />
          <meshStandardMaterial color="#3b2f2a" />
        </mesh>
        <mesh position={[0, 1.75, 0]}>
          <boxGeometry args={[5.4, 1.18, 0.16]} />
          <meshStandardMaterial color="#1f1715" roughness={0.75} />
        </mesh>
        <Text position={[0, 2.04, 0.09]} fontSize={0.27} color="#f97316" anchorX="center">
          VESPER · ZONE DE GUERRE
        </Text>
        <Text position={[0, 1.62, 0.09]} fontSize={0.165} color="#fed7aa" anchorX="center">
          3 morts = Hub · équipement perdu · skins conservés
        </Text>
      </group>

      {/* Pièces de Delix tombées au sol et ramassables par tous */}
      <group name="vesper-dropped-coins">
        {droppedCoins.map((coin) => (
          <DroppedCoinMesh
            key={coin.id}
            coin={coin}
            playerRef={playerRef}
            onPickup={onPickupCoin}
            lastAskMapRef={lastAskMapRef}
          />
        ))}
      </group>

      <TracerPool tracerEvent={tracerEvent} />
      <CoinBurstFX burstEvent={burstEvent} />

      {/* Portail d'extraction vers le Hub MAMA */}
      <Portal
        position={[VESPER_RETURN_PORTAL[0], portalY, VESPER_RETURN_PORTAL[2]]}
        label="Hub MAMA"
        color="#65f5ef"
        targetRef={playerRef}
        cooldownUntilRef={cooldownUntilRef}
        onEnter={onExit}
      />
    </group>
  )
}
