import { useCallback, useEffect, useMemo, useRef, useState, type RefObject } from 'react'
import { useFrame, type ThreeEvent } from '@react-three/fiber'
import { Text } from '@react-three/drei'
import {
  CanvasTexture,
  DoubleSide,
  LinearFilter,
  SRGBColorSpace,
  Vector3,
  type Group,
  type Mesh,
  type MeshBasicMaterial,
  type MeshStandardMaterial,
} from 'three'
import { Portal } from '../../components/Scene/Portal'
import { DestinationIdentity } from '../../components/Scene/DestinationIdentity'
import { ArchitecturalWall, WindowBayWall } from '../../procedural/architecture'
import { getProceduralTextureSet } from '../../procedural/textures'
import type { RangedWeaponStats } from '../../procedural/weaponStats'
import {
  playCrossbowShot,
  playGameStart,
  playLose,
  playOrbCollect,
  playPistolShot,
  playWin,
} from '../../utils/sfx'
import {
  MG2_BASE_POINTS,
  MG2_COMBO_WINDOW_SEC,
  MG2_DURATION_SEC,
  MG2_START_PAD_POS,
  MG2_START_PAD_RADIUS_SQ,
  MINIGAME2_RETURN_PORTAL_POS,
  TARGET_SLOTS,
  TOTAL_TARGETS,
  loadMg2BestScore,
  saveMg2BestScore,
  type MiniGame2HudState,
  type MiniGame2Phase,
} from './constants'

export interface MiniGame2Props {
  playerRef: RefObject<Group | null>
  cooldownUntilRef: RefObject<number>
  startSignal: number
  activeWeapon: RangedWeaponStats
  origin?: [number, number, number]
  openAir?: boolean
  hideReturnPortal?: boolean
  onFireShot?: () => void
  onHudUpdate: (state: MiniGame2HudState) => void
  onFinishRun?: (score: number) => void
  onRoundReward?: (amount: number) => void
  onExit: () => void
}

const DEFAULT_ORIGIN: [number, number, number] = [0, 0, 0]
const HIT_ANIM_DURATION = 0.24
const TRACER_POOL_SIZE = 6
const TRACER_DURATION = 0.14
const UP_AXIS = new Vector3(0, 1, 0)
const tmpStart = new Vector3()
const tmpEnd = new Vector3()
const tmpDir = new Vector3()
const tmpMid = new Vector3()

interface TracerState {
  active: boolean
  age: number
  life: number
  color: string
  start: Vector3
  end: Vector3
  arcDrop: number
}

function drawPrecisionBoard(
  canvas: HTMLCanvasElement,
  weaponName: string,
  hits: number,
  shots: number,
  accuracy: number,
  score: number,
): void {
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  ctx.fillStyle = '#0d1322'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.strokeStyle = '#a855f7'
  ctx.lineWidth = 4
  ctx.strokeRect(6, 6, canvas.width - 12, canvas.height - 12)

  ctx.fillStyle = '#c084fc'
  ctx.font = 'bold 28px system-ui, sans-serif'
  ctx.textAlign = 'center'
  ctx.fillText('STAND DE TIR · PRÉCISION', canvas.width / 2, 46)

  ctx.fillStyle = '#e2e8f0'
  ctx.font = 'bold 22px system-ui, sans-serif'
  ctx.fillText(`Arme : ${weaponName}`, canvas.width / 2, 92)

  ctx.fillStyle = '#38bdf8'
  ctx.font = 'bold 34px system-ui, sans-serif'
  ctx.fillText(`${accuracy}%`, canvas.width * 0.28, 158)
  ctx.fillStyle = '#94a3b8'
  ctx.font = '18px system-ui, sans-serif'
  ctx.fillText('PRÉCISION', canvas.width * 0.28, 188)

  ctx.fillStyle = '#f472b6'
  ctx.font = 'bold 34px system-ui, sans-serif'
  ctx.fillText(`${hits} / ${shots}`, canvas.width * 0.72, 158)
  ctx.fillStyle = '#94a3b8'
  ctx.font = '18px system-ui, sans-serif'
  ctx.fillText('TOUCHES / TIRS', canvas.width * 0.72, 188)

  ctx.fillStyle = '#fbbf24'
  ctx.font = 'bold 26px system-ui, sans-serif'
  ctx.fillText(`Score : ${score} pts`, canvas.width / 2, 240)
}

// Stand de Tir 100 % procédural : enceinte fermée, pas de tir, cibles 3 profondeurs et traceurs légers
export function MiniGame2({
  playerRef,
  cooldownUntilRef,
  startSignal,
  activeWeapon,
  origin = DEFAULT_ORIGIN,
  openAir = false,
  hideReturnPortal = false,
  onFireShot,
  onHudUpdate,
  onFinishRun,
  onRoundReward,
  onExit,
}: MiniGame2Props) {
  const [phase, setPhase] = useState<MiniGame2Phase>('ready')

  const floorTex = useMemo(() => getProceduralTextureSet('darkPolish'), [])
  const plasterTex = useMemo(() => getProceduralTextureSet('plaster'), [])
  const metalTex = useMemo(() => getProceduralTextureSet('brushedMetal'), [])

  const boardCanvas = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = 512
    c.height = 272
    return c
  }, [])
  const boardTex = useMemo(() => {
    drawPrecisionBoard(boardCanvas, activeWeapon.name, 0, 0, 100, 0)
    const t = new CanvasTexture(boardCanvas)
    t.colorSpace = SRGBColorSpace
    t.minFilter = LinearFilter
    t.magFilter = LinearFilter
    return t
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [boardCanvas])
  const boardMatRef = useRef<MeshBasicMaterial | null>(null)

  useEffect(() => {
    return () => {
      boardTex.dispose()
    }
  }, [boardTex])

  const targetGroupRefs = useRef<(Group | null)[]>([])
  const targetMatRefs = useRef<(MeshStandardMaterial | null)[]>([])
  const tracerMeshRefs = useRef<(Mesh | null)[]>([])
  const tracerMatRefs = useRef<(MeshBasicMaterial | null)[]>([])
  const muzzleRef = useRef<Mesh | null>(null)

  const tracersRef = useRef<TracerState[]>(
    Array.from({ length: TRACER_POOL_SIZE }, () => ({
      active: false,
      age: 0,
      life: TRACER_DURATION,
      color: '#38bdf8',
      start: new Vector3(),
      end: new Vector3(),
      arcDrop: 0,
    })),
  )
  const tracerCursorRef = useRef(0)
  const muzzleLifeRef = useRef(0)

  const phaseRef = useRef<MiniGame2Phase>('ready')
  const weaponRef = useRef<RangedWeaponStats>(activeWeapon)
  const lastShotAtRef = useRef(0)
  const hitMaskRef = useRef<boolean[]>(Array(TOTAL_TARGETS).fill(false))
  const hitAnimRef = useRef<number[]>(Array(TOTAL_TARGETS).fill(0))
  const hitsRef = useRef(0)
  const shotsRef = useRef(0)
  const scoreRef = useRef(0)
  const comboRef = useRef(0)
  const maxComboRef = useRef(0)
  const comboTimerRef = useRef(0)
  const timeLeftRef = useRef(MG2_DURATION_SEC)
  const lastDisplayedTenthsRef = useRef(MG2_DURATION_SEC * 10)
  const bestScoreRef = useRef<number | null>(loadMg2BestScore())
  const handledStartSignalRef = useRef(startSignal)
  const padCooldownUntilRef = useRef(0)
  const elapsedRef = useRef(0)
  const boardDirtyRef = useRef(true)

  useEffect(() => {
    weaponRef.current = activeWeapon
    boardDirtyRef.current = true
  }, [activeWeapon])

  const computeAccuracy = () => {
    if (shotsRef.current <= 0) return 100
    return Math.min(100, Math.round((hitsRef.current / shotsRef.current) * 100))
  }

  const emitHud = useCallback(
    (
      nextPhase: MiniGame2Phase,
      hits: number,
      shots: number,
      score: number,
      combo: number,
      maxCombo: number,
      timeLeft: number,
      isNewRecord: boolean,
    ) => {
      const accuracy = shots > 0 ? Math.min(100, Math.round((hits / shots) * 100)) : 100
      onHudUpdate({
        phase: nextPhase,
        hits,
        shots,
        accuracy,
        total: TOTAL_TARGETS,
        score,
        combo,
        maxCombo,
        timeLeft,
        bestScore: bestScoreRef.current,
        isNewRecord,
      })
    },
    [onHudUpdate],
  )

  const spawnTracer = useCallback((endX: number, endY: number, endZ: number) => {
    const weapon = weaponRef.current
    const player = playerRef.current
    const px = (player ? player.position.x : origin[0]) - origin[0]
    const pz = (player ? player.position.z : origin[2] + 1.5) - origin[2]
    const py = (player ? player.position.y + 1.32 : origin[1] + 1.32) - origin[1]
    const yaw = player ? player.rotation.y : 0

    // Départ approximatif du canon en main droite (en coordonnées locales du groupe)
    tmpStart.set(px - Math.cos(yaw) * 0.28 + Math.sin(yaw) * 0.45, py, pz + Math.sin(yaw) * 0.28 + Math.cos(yaw) * 0.45)

    // event.point est en espace monde -> conversion vers le repère local
    const localEndX = endX - origin[0]
    const localEndY = endY - origin[1]
    const localEndZ = endZ - origin[2]

    // Légère dispersion selon la précision de l'arme
    const spread = weapon.spreadRad * (Math.hypot(localEndX - tmpStart.x, localEndZ - tmpStart.z) * 0.5)
    tmpEnd.set(
      localEndX + (Math.random() - 0.5) * spread,
      localEndY + (Math.random() - 0.5) * spread,
      localEndZ,
    )

    const idx = tracerCursorRef.current % TRACER_POOL_SIZE
    tracerCursorRef.current = (idx + 1) % TRACER_POOL_SIZE
    const tr = tracersRef.current[idx]
    tr.active = true
    tr.age = 0
    tr.life = weapon.kind === 'crossbow' ? 0.2 : TRACER_DURATION
    tr.color = weapon.tracerColor
    tr.arcDrop = weapon.arcDrop
    tr.start.copy(tmpStart)
    tr.end.copy(tmpEnd)

    const muzzle = muzzleRef.current
    if (muzzle) {
      muzzle.position.copy(tmpStart)
      muzzle.visible = true
      muzzleLifeRef.current = 0.06
    }

    if (weapon.kind === 'crossbow') {
      playCrossbowShot(!weapon.isStandard)
    } else {
      playPistolShot(!weapon.isStandard)
    }
    onFireShot?.()
  }, [onFireShot, origin, playerRef])

  const startRound = useCallback(() => {
    phaseRef.current = 'playing'
    hitsRef.current = 0
    shotsRef.current = 0
    scoreRef.current = 0
    comboRef.current = 0
    maxComboRef.current = 0
    comboTimerRef.current = 0
    timeLeftRef.current = MG2_DURATION_SEC
    lastDisplayedTenthsRef.current = MG2_DURATION_SEC * 10
    lastShotAtRef.current = 0
    boardDirtyRef.current = true

    const mask = hitMaskRef.current
    const anims = hitAnimRef.current
    for (let i = 0; i < TOTAL_TARGETS; i++) {
      mask[i] = false
      anims[i] = 0
      const group = targetGroupRefs.current[i]
      if (group) {
        group.visible = true
        group.scale.setScalar(1)
      }
      const mat = targetMatRefs.current[i]
      if (mat) mat.emissiveIntensity = 1.45
    }

    playGameStart()
    setPhase('playing')
    emitHud('playing', 0, 0, 0, 0, 0, MG2_DURATION_SEC, false)
  }, [emitHud])

  const finishRound = useCallback(
    (won: boolean, remainingTime: number) => {
      const accuracyBonus = won ? computeAccuracy() * 3 : 0
      const finalScore =
        scoreRef.current + (won ? Math.round(remainingTime * 15) + accuracyBonus : 0)
      scoreRef.current = finalScore
      boardDirtyRef.current = true

      const isNewRecord =
        finalScore > 0 && (bestScoreRef.current === null || finalScore > bestScoreRef.current)
      if (isNewRecord) {
        bestScoreRef.current = finalScore
        saveMg2BestScore(finalScore)
      }

      if (finalScore > 0) {
        onFinishRun?.(finalScore)
      }
      const reward =
        hitsRef.current * 5 + (won ? 60 : 0) + Math.max(0, maxComboRef.current - 1) * 8
      if (reward > 0) {
        onRoundReward?.(reward)
      }

      const nextPhase: MiniGame2Phase = won ? 'won' : 'lost'
      phaseRef.current = nextPhase
      padCooldownUntilRef.current = performance.now() + 1200
      if (won) playWin()
      else playLose()
      setPhase(nextPhase)
      emitHud(
        nextPhase,
        hitsRef.current,
        shotsRef.current,
        finalScore,
        0,
        maxComboRef.current,
        won ? remainingTime : 0,
        isNewRecord,
      )
    },
    [emitHud, onFinishRun, onRoundReward],
  )

  const registerShot = useCallback(
    (hitIndex: number | null, pointX: number, pointY: number, pointZ: number) => {
      if (phaseRef.current !== 'playing') return
      const now = performance.now()
      if (now - lastShotAtRef.current < weaponRef.current.fireCooldownMs) return
      lastShotAtRef.current = now

      shotsRef.current += 1
      boardDirtyRef.current = true
      spawnTracer(pointX, pointY, pointZ)

      if (hitIndex === null) {
        // Tir manqué : casse le combo
        comboRef.current = 0
        comboTimerRef.current = 0
        emitHud(
          'playing',
          hitsRef.current,
          shotsRef.current,
          scoreRef.current,
          0,
          maxComboRef.current,
          timeLeftRef.current,
          false,
        )
        return
      }

      const mask = hitMaskRef.current
      if (mask[hitIndex]) return

      const slot = TARGET_SLOTS[hitIndex]
      const weapon = weaponRef.current
      mask[hitIndex] = true
      hitAnimRef.current[hitIndex] = 0.001
      hitsRef.current += 1

      comboRef.current = comboTimerRef.current > 0 ? comboRef.current + 1 : 1
      comboTimerRef.current = MG2_COMBO_WINDOW_SEC
      if (comboRef.current > maxComboRef.current) {
        maxComboRef.current = comboRef.current
      }

      const base =
        MG2_BASE_POINTS +
        weapon.scoreBonus +
        (slot.isMoving ? weapon.movingTargetBonus : 0) +
        (slot.isFar ? weapon.farTargetBonus : 0)
      const multiplier = 1 + (comboRef.current - 1) * 0.25
      scoreRef.current += Math.round(base * multiplier)
      playOrbCollect(Math.min(12, comboRef.current - 1))

      if (hitsRef.current >= TOTAL_TARGETS) {
        finishRound(true, timeLeftRef.current)
      } else {
        emitHud(
          'playing',
          hitsRef.current,
          shotsRef.current,
          scoreRef.current,
          comboRef.current,
          maxComboRef.current,
          timeLeftRef.current,
          false,
        )
      }
    },
    [emitHud, finishRound, spawnTracer],
  )

  useEffect(() => {
    bestScoreRef.current = loadMg2BestScore()
    emitHud('ready', 0, 0, 0, 0, 0, MG2_DURATION_SEC, false)
  }, [emitHud])

  useEffect(() => {
    if (startSignal === handledStartSignalRef.current) return
    handledStartSignalRef.current = startSignal
    startRound()
  }, [startSignal, startRound])

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05)
    elapsedRef.current += dt
    const elapsed = elapsedRef.current
    const currentPhase = phaseRef.current
    const mask = hitMaskRef.current
    const anims = hitAnimRef.current

    // Mise à jour du tableau mural uniquement quand une donnée change
    if (boardDirtyRef.current) {
      boardDirtyRef.current = false
      drawPrecisionBoard(
        boardCanvas,
        weaponRef.current.name,
        hitsRef.current,
        shotsRef.current,
        computeAccuracy(),
        scoreRef.current,
      )
      const map = boardMatRef.current?.map
      if (map) map.needsUpdate = true
    }

    // Animation du flash canon
    if (muzzleRef.current && muzzleLifeRef.current > 0) {
      muzzleLifeRef.current = Math.max(0, muzzleLifeRef.current - dt)
      if (muzzleLifeRef.current === 0) muzzleRef.current.visible = false
    }

    // Animation du pool de traceurs (zéro allocation)
    const tracers = tracersRef.current
    for (let i = 0; i < TRACER_POOL_SIZE; i++) {
      const tr = tracers[i]
      const mesh = tracerMeshRefs.current[i]
      const mat = tracerMatRefs.current[i]
      if (!mesh || !mat) continue
      if (!tr.active) {
        mesh.visible = false
        continue
      }
      tr.age += dt
      if (tr.age >= tr.life) {
        tr.active = false
        mesh.visible = false
        continue
      }
      const progress = tr.age / tr.life
      tmpMid.addVectors(tr.start, tr.end).multiplyScalar(0.5)
      tmpMid.y += tr.arcDrop * (1 - progress * 0.6)
      tmpDir.subVectors(tr.end, tr.start)
      const len = tmpDir.length()
      if (len > 0.001) {
        mesh.visible = true
        mesh.position.copy(tmpMid)
        tmpDir.divideScalar(len)
        mesh.quaternion.setFromUnitVectors(UP_AXIS, tmpDir)
        mesh.scale.set(1, len, 1)
        mat.color.set(tr.color)
        mat.opacity = (1 - progress) * 0.92
      }
    }

    // Animation des cibles sur 3 profondeurs / vitesses
    for (let i = 0; i < TOTAL_TARGETS; i++) {
      const group = targetGroupRefs.current[i]
      if (!group) continue

      if (mask[i]) {
        const anim = anims[i]
        if (anim < 1) {
          const nextAnim = Math.min(1, anim + dt / HIT_ANIM_DURATION)
          anims[i] = nextAnim
          const scale =
            nextAnim < 0.25
              ? 1 + (nextAnim / 0.25) * 0.45
              : Math.max(0.001, (1 - (nextAnim - 0.25) / 0.75) * 1.45)
          group.scale.setScalar(scale)
          const mat = targetMatRefs.current[i]
          if (mat) mat.emissiveIntensity = 1.45 + Math.sin(nextAnim * Math.PI) * 4.0
          if (nextAnim >= 1) group.visible = false
        }
        continue
      }

      const slot = TARGET_SLOTS[i]
      const moveFactor = currentPhase === 'playing' ? 1 : 0.2
      group.position.x = slot.x + Math.sin(elapsed * slot.moveSpeed + i * 1.4) * slot.moveAmp * moveFactor
      group.position.y = slot.y + Math.cos(elapsed * (1.2 + slot.lane * 0.35) + i * 0.9) * 0.14
      group.rotation.y = Math.sin(elapsed * 1.1 + i) * 0.14
    }

    const entityPos = state.gl.xr.isPresenting ? state.camera.position : playerRef.current?.position

    // Socle lumineux START / REJOUER
    if (currentPhase === 'ready' || currentPhase === 'won' || currentPhase === 'lost') {
      if (entityPos && performance.now() >= padCooldownUntilRef.current) {
        const dx = entityPos.x - origin[0] - MG2_START_PAD_POS[0]
        const dz = entityPos.z - origin[2] - MG2_START_PAD_POS[2]
        if (dx * dx + dz * dz <= MG2_START_PAD_RADIUS_SQ) {
          startRound()
        }
      }
      return
    }

    if (comboTimerRef.current > 0) {
      comboTimerRef.current = Math.max(0, comboTimerRef.current - dt)
      if (comboTimerRef.current === 0 && comboRef.current > 0) {
        comboRef.current = 0
      }
    }

    const nextTimeLeft = Math.max(0, timeLeftRef.current - dt)
    timeLeftRef.current = nextTimeLeft

    if (nextTimeLeft <= 0) {
      finishRound(false, 0)
      return
    }

    const tenths = Math.ceil(nextTimeLeft * 10)
    if (tenths !== lastDisplayedTenthsRef.current) {
      lastDisplayedTenthsRef.current = tenths
      emitHud(
        'playing',
        hitsRef.current,
        shotsRef.current,
        scoreRef.current,
        comboRef.current,
        maxComboRef.current,
        nextTimeLeft,
        false,
      )
    }
  })

  const handleTargetClick = useCallback(
    (index: number) => (event: ThreeEvent<MouseEvent>) => {
      event.stopPropagation()
      const p = event.point
      registerShot(index, p.x, p.y, p.z)
    },
    [registerShot],
  )

  const handleBackstopClick = useCallback(
    (event: ThreeEvent<MouseEvent>) => {
      if (phaseRef.current !== 'playing') return
      event.stopPropagation()
      const p = event.point
      registerShot(null, p.x, p.y, p.z)
    },
    [registerShot],
  )

  const targetsActive = phase === 'playing'

  return (
    <group name="stand-de-tir" position={origin}>
      {!openAir && (
        <DestinationIdentity destination="tir" halfWidth={9.84} centerZ={5.6} wallLength={27} height={5.2} />
      )}
      {/* === 1. SOL DU STAND DE TIR & COULOIRS DE PROFONDEUR === */}
      {!openAir && (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.004, 5.6]}>
          <planeGeometry args={[20, 27]} />
          <meshStandardMaterial
            map={floorTex.map}
            roughnessMap={floorTex.roughnessMap}
            bumpMap={floorTex.bumpMap}
            bumpScale={0.02}
            roughness={1}
            metalness={0.35}
          />
        </mesh>
      )}
      {openAir && (
        <group position={[7.6, 0, 0.2]} rotation={[0, Math.PI + 0.32, 0]} name="tir-open-sign">
          <mesh position={[-2.0, 1.3, 0]}>
            <cylinderGeometry args={[0.08, 0.1, 2.6, 8]} />
            <meshStandardMaterial color="#4e3524" roughness={0.85} />
          </mesh>
          <mesh position={[2.0, 1.3, 0]}>
            <cylinderGeometry args={[0.08, 0.1, 2.6, 8]} />
            <meshStandardMaterial color="#4e3524" roughness={0.85} />
          </mesh>
          <mesh position={[0, 2.25, 0]}>
            <boxGeometry args={[4.8, 0.95, 0.16]} />
            <meshStandardMaterial color="#0f172a" roughness={0.4} metalness={0.4} />
          </mesh>
          <Text position={[0, 2.4, 0.1]} fontSize={0.3} color="#c084fc" anchorX="center">
            STAND DE TIR
          </Text>
          <Text position={[0, 2.04, 0.1]} fontSize={0.18} color="#fbbf24" anchorX="center">
            Pistolet (1) · Arbalète (2) · +DLX
          </Text>
        </group>
      )}

      {/* Lignes de profondeur (7m, 12m, 16m) */}
      {[7.5, 12.1, 16.6].map((z, i) => (
        <mesh key={z} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.024, z]}>
          <planeGeometry args={[17.5, 0.1]} />
          <meshStandardMaterial
            color={i === 2 ? '#f472b6' : i === 1 ? '#a855f7' : '#38bdf8'}
            emissive={i === 2 ? '#f472b6' : i === 1 ? '#a855f7' : '#38bdf8'}
            emissiveIntensity={0.9}
          />
        </mesh>
      ))}

      {/* === 2. ENCEINTE FERMÉE DU POLYGONE (uniquement hors mode air libre) === */}
      {!openAir && (
        <>
          <ArchitecturalWall position={[0, 0, 19]} width={20} height={5.2} rotationY={Math.PI} ledColor="#a855f7" />
          <ArchitecturalWall position={[-10, 0, 5.6]} width={27} height={5.2} rotationY={Math.PI * 0.5} ledColor="#a855f7" />
          <ArchitecturalWall position={[10, 0, 5.6]} width={27} height={5.2} rotationY={-Math.PI * 0.5} ledColor="#a855f7" />
          <WindowBayWall position={[0, 0, -7.8]} width={20} height={5.2} rotationY={0} ledColor="#c084fc" bayCount={4} />

          {/* Poutres acoustiques hautes pour la sensation de vrai stand couvert */}
          {[1, 6, 11, 16].map((bz) => (
            <mesh key={bz} position={[0, 5.05, bz]}>
              <boxGeometry args={[20, 0.28, 0.34]} />
              <meshStandardMaterial
                color="#1e293b"
                map={metalTex.map}
                roughnessMap={metalTex.roughnessMap}
                roughness={1}
                metalness={0.85}
              />
            </mesh>
          ))}
        </>
      )}

      {/* Poteaux support du tableau de précision en mode air libre */}
      {openAir && (
        <>
          <mesh position={[-1.9, 1.9, 18.62]}>
            <cylinderGeometry args={[0.1, 0.12, 3.8, 8]} />
            <meshStandardMaterial color="#4e3524" roughness={0.85} />
          </mesh>
          <mesh position={[1.9, 1.9, 18.62]}>
            <cylinderGeometry args={[0.1, 0.12, 3.8, 8]} />
            <meshStandardMaterial color="#4e3524" roughness={0.85} />
          </mesh>
        </>
      )}

      {/* Paravent fond cliquable pour comptabiliser les tirs manqués */}
      <mesh position={[0, 2.6, 18.85]} rotation={[0, Math.PI, 0]} onClick={handleBackstopClick}>
        <planeGeometry args={[19.5, 5.0]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>

      {/* === 3. PAS DE TIR DÉLIMITÉ (ligne sécurité + murets latéraux) === */}
      <mesh position={[0, 0.45, 3.55]}>
        <boxGeometry args={[19.2, 0.9, 0.36]} />
        <meshStandardMaterial
          map={plasterTex.map}
          bumpMap={plasterTex.bumpMap}
          bumpScale={0.02}
          roughnessMap={plasterTex.roughnessMap}
          roughness={1}
          metalness={0.12}
        />
      </mesh>
      <mesh position={[0, 0.92, 3.55]}>
        <boxGeometry args={[19.3, 0.06, 0.52]} />
        <meshStandardMaterial
          color="#334155"
          map={metalTex.map}
          roughnessMap={metalTex.roughnessMap}
          roughness={1}
          metalness={0.85}
        />
      </mesh>
      <mesh position={[0, 0.955, 3.32]}>
        <boxGeometry args={[19.0, 0.03, 0.04]} />
        <meshStandardMaterial color="#f59e0b" emissive="#f59e0b" emissiveIntensity={1.25} />
      </mesh>

      {/* Séparateurs latéraux de postes de tir */}
      {[-5.15, 5.15].map((sx) => (
        <mesh key={sx} position={[sx, 1.05, 2.6]}>
          <boxGeometry args={[0.16, 2.1, 1.65]} />
          <meshStandardMaterial
            color="#1e293b"
            map={metalTex.map}
            roughnessMap={metalTex.roughnessMap}
            roughness={1}
            metalness={0.78}
          />
        </mesh>
      ))}

      {/* Tableau mural de précision au fond */}
      <mesh position={[0, 4.1, 18.6]} rotation={[0, Math.PI, 0]}>
        <planeGeometry args={[4.4, 2.34]} />
        <meshBasicMaterial ref={boardMatRef} map={boardTex} toneMapped={false} side={DoubleSide} />
      </mesh>

      {/* === 4. SOCLE START / REJOUER === */}
      {phase !== 'playing' && (
        <group position={MG2_START_PAD_POS} name="tir-start-pad">
          <mesh rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[1.05, 1.32, 40]} />
            <meshStandardMaterial
              color="#a855f7"
              emissive="#a855f7"
              emissiveIntensity={1.4}
              side={DoubleSide}
            />
          </mesh>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.005, 0]}>
            <circleGeometry args={[1.05, 40]} />
            <meshStandardMaterial
              color="#a855f7"
              emissive="#a855f7"
              emissiveIntensity={0.45}
              transparent
              opacity={0.22}
              side={DoubleSide}
              depthWrite={false}
            />
          </mesh>
          <Text
            position={[0, 0.35, 0]}
            rotation={[0, Math.PI, 0]}
            fontSize={0.34}
            color="#c084fc"
            anchorX="center"
            anchorY="middle"
          >
            {phase === 'ready' ? 'START' : 'REJOUER'}
          </Text>
        </group>
      )}

      {/* === 5. POOL DE TRACEURS & FLASH CANON === */}
      <mesh ref={muzzleRef} visible={false}>
        <sphereGeometry args={[0.14, 8, 8]} />
        <meshBasicMaterial color={activeWeapon.tracerColor} transparent opacity={0.9} toneMapped={false} />
      </mesh>
      {Array.from({ length: TRACER_POOL_SIZE }).map((_, i) => (
        <mesh
          key={i}
          ref={(el) => {
            tracerMeshRefs.current[i] = el
          }}
          visible={false}
        >
          <cylinderGeometry args={[0.022, 0.022, 1, 6]} />
          <meshBasicMaterial
            ref={(el) => {
              tracerMatRefs.current[i] = el
            }}
            color="#38bdf8"
            transparent
            opacity={0.9}
            toneMapped={false}
            depthWrite={false}
          />
        </mesh>
      ))}

      {/* === 6. 12 CIBLES SUR 3 PROFONDEURS / VITESSES === */}
      {TARGET_SLOTS.map((slot, index) => {
        const ringColor = slot.lane === 2 ? '#f472b6' : slot.lane === 1 ? '#a855f7' : '#38bdf8'
        return (
          <group
            key={index}
            ref={(el) => {
              targetGroupRefs.current[index] = el
            }}
            position={[slot.x, slot.y, slot.z]}
            onClick={handleTargetClick(index)}
          >
            <mesh>
              <torusGeometry args={[slot.radius, 0.06, 10, 28]} />
              <meshStandardMaterial
                ref={(el) => {
                  targetMatRefs.current[index] = el
                }}
                color={targetsActive ? ringColor : '#6b21a8'}
                emissive={targetsActive ? ringColor : '#6b21a8'}
                emissiveIntensity={targetsActive ? 1.45 : 0.6}
                transparent={!targetsActive}
                opacity={targetsActive ? 1 : 0.55}
                roughness={0.25}
              />
            </mesh>
            <mesh>
              <circleGeometry args={[slot.radius - 0.06, 24]} />
              <meshStandardMaterial
                color="#1e1b4b"
                emissive={targetsActive ? ringColor : '#581c87'}
                emissiveIntensity={targetsActive ? 0.5 : 0.22}
                transparent
                opacity={targetsActive ? 0.88 : 0.45}
                side={DoubleSide}
              />
            </mesh>
            <mesh position={[0, 0, -0.02]}>
              <circleGeometry args={[0.19, 16]} />
              <meshStandardMaterial
                color="#f472b6"
                emissive="#f472b6"
                emissiveIntensity={targetsActive ? 1.9 : 0.5}
                side={DoubleSide}
              />
            </mesh>
          </group>
        )
      })}

      {/* Portail de retour vers le Hub */}
      {!hideReturnPortal && (
        <Portal
          position={MINIGAME2_RETURN_PORTAL_POS}
          label="Retour Hub"
          color="#a855f7"
          targetRef={playerRef}
          cooldownUntilRef={cooldownUntilRef}
          onEnter={onExit}
        />
      )}
    </group>
  )
}

export default MiniGame2
