import { useCallback, useEffect, useMemo, useRef, useState, type RefObject } from 'react'
import { useFrame } from '@react-three/fiber'
import { Text } from '@react-three/drei'
import { DoubleSide, type Group, type Mesh, type MeshStandardMaterial } from 'three'
import { Portal } from '../../components/Scene/Portal'
import { DestinationIdentity } from '../../components/Scene/DestinationIdentity'
import { ArchitecturalWall, WindowBayWall } from '../../procedural/architecture'
import { getProceduralTextureSet } from '../../procedural/textures'
import { playGameStart, playLose, playOrbCollect, playWin } from '../../utils/sfx'
import {
  COLLECTE_COVER_WALLS,
  COLLECT_RADIUS_SQ,
  COMBO_WINDOW_SEC,
  MINIGAME1_RETURN_PORTAL_POS,
  ORB_POSITIONS,
  ROUND_DURATION_SEC,
  START_PAD_POS,
  START_PAD_RADIUS_SQ,
  TOTAL_ORBS,
  WAVE_1_COUNT,
  loadBestTime,
  saveBestTime,
  type MiniGame1HudState,
  type MiniGame1Phase,
} from './constants'

export interface MiniGame1Props {
  playerRef: RefObject<Group | null>
  cooldownUntilRef: RefObject<number>
  startSignal: number
  origin?: [number, number, number]
  openAir?: boolean
  hideReturnPortal?: boolean
  onHudUpdate: (state: MiniGame1HudState) => void
  onFinishRun?: (runTime: number) => void
  onRoundReward?: (amount: number) => void
  onExit: () => void
}

const DEFAULT_ORIGIN: [number, number, number] = [0, 0, 0]
const COLLECT_ANIM_DURATION = 0.26

// Collecte d'Orbes : arène intérieure ou aire ouverte (Terre) avec pistes guides, murets bas et 2 vagues
export function MiniGame1({
  playerRef,
  cooldownUntilRef,
  startSignal,
  origin = DEFAULT_ORIGIN,
  openAir = false,
  hideReturnPortal = false,
  onHudUpdate,
  onFinishRun,
  onRoundReward,
  onExit,
}: MiniGame1Props) {
  const [phase, setPhase] = useState<MiniGame1Phase>('ready')
  const [wave, setWave] = useState<1 | 2>(1)

  const marbleTex = useMemo(() => getProceduralTextureSet('marble'), [])
  const metalTex = useMemo(() => getProceduralTextureSet('brushedMetal'), [])
  const plasterTex = useMemo(() => getProceduralTextureSet('plaster'), [])

  const orbGroupRefs = useRef<(Group | null)[]>([])
  const orbHaloRefs = useRef<(Mesh | null)[]>([])
  const orbRingRefs = useRef<(Mesh | null)[]>([])
  const orbMatRefs = useRef<(MeshStandardMaterial | null)[]>([])
  const phaseRef = useRef<MiniGame1Phase>('ready')
  const waveRef = useRef<1 | 2>(1)
  const collectedMaskRef = useRef<boolean[]>(Array(TOTAL_ORBS).fill(false))
  const collectAnimRef = useRef<number[]>(Array(TOTAL_ORBS).fill(0))
  const collectedCountRef = useRef(0)
  const comboRef = useRef(0)
  const maxComboRef = useRef(0)
  const comboTimerRef = useRef(0)
  const timeLeftRef = useRef(ROUND_DURATION_SEC)
  const lastDisplayedTenthsRef = useRef(ROUND_DURATION_SEC * 10)
  const bestTimeRef = useRef<number | null>(loadBestTime())
  const handledStartSignalRef = useRef(startSignal)
  const padCooldownUntilRef = useRef(0)
  const elapsedRef = useRef(0)

  const emitHud = useCallback(
    (
      nextPhase: MiniGame1Phase,
      collected: number,
      currentWave: 1 | 2,
      combo: number,
      maxCombo: number,
      timeLeft: number,
      lastRunTime: number | null,
      isNewRecord: boolean,
    ) => {
      onHudUpdate({
        phase: nextPhase,
        collected,
        total: TOTAL_ORBS,
        wave: currentWave,
        combo,
        maxCombo,
        timeLeft,
        lastRunTime,
        bestTime: bestTimeRef.current,
        isNewRecord,
      })
    },
    [onHudUpdate],
  )

  const startRound = useCallback(() => {
    phaseRef.current = 'playing'
    waveRef.current = 1
    collectedCountRef.current = 0
    comboRef.current = 0
    maxComboRef.current = 0
    comboTimerRef.current = 0
    timeLeftRef.current = ROUND_DURATION_SEC
    lastDisplayedTenthsRef.current = ROUND_DURATION_SEC * 10

    const mask = collectedMaskRef.current
    const anims = collectAnimRef.current
    for (let i = 0; i < TOTAL_ORBS; i++) {
      mask[i] = false
      anims[i] = 0
      const isWave1 = i < WAVE_1_COUNT
      const group = orbGroupRefs.current[i]
      if (group) {
        group.visible = isWave1
        group.scale.setScalar(1)
      }
      const ring = orbRingRefs.current[i]
      if (ring) {
        ring.visible = isWave1
      }
      const mat = orbMatRefs.current[i]
      if (mat) {
        mat.emissiveIntensity = isWave1 ? 1.55 : 0.45
      }
    }

    playGameStart()
    setWave(1)
    setPhase('playing')
    emitHud('playing', 0, 1, 0, 0, ROUND_DURATION_SEC, null, false)
  }, [emitHud])

  useEffect(() => {
    bestTimeRef.current = loadBestTime()
    emitHud('ready', 0, 1, 0, 0, ROUND_DURATION_SEC, null, false)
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
    const currentWave = waveRef.current
    const mask = collectedMaskRef.current
    const anims = collectAnimRef.current

    for (let i = 0; i < TOTAL_ORBS; i++) {
      const group = orbGroupRefs.current[i]
      const ring = orbRingRefs.current[i]
      if (!group) continue

      const activeInWave =
        currentPhase !== 'playing'
          ? i < WAVE_1_COUNT
          : currentWave === 1
            ? i < WAVE_1_COUNT
            : i >= WAVE_1_COUNT

      if (mask[i]) {
        const anim = anims[i]
        if (anim < 1) {
          const nextAnim = Math.min(1, anim + dt / COLLECT_ANIM_DURATION)
          anims[i] = nextAnim
          const scale =
            nextAnim < 0.3
              ? 1 + (nextAnim / 0.3) * 0.55
              : Math.max(0.001, (1 - (nextAnim - 0.3) / 0.7) * 1.55)
          group.scale.setScalar(scale)
          const mat = orbMatRefs.current[i]
          if (mat) mat.emissiveIntensity = 1.55 + Math.sin(nextAnim * Math.PI) * 3.8
          if (nextAnim >= 1) {
            group.visible = false
            if (ring) ring.visible = false
          }
        }
        continue
      }

      if (!activeInWave) {
        group.visible = false
        if (ring) ring.visible = false
        continue
      }

      group.visible = true
      group.position.y = ORB_POSITIONS[i][1] + Math.sin(elapsed * 2.5 + i * 0.7) * 0.14
      const halo = orbHaloRefs.current[i]
      if (halo) {
        halo.rotation.y += dt * 1.4
        halo.rotation.x += dt * 0.8
      }
      if (ring) {
        ring.visible = true
        const pulse = 1 + Math.sin(elapsed * 3.4 + i) * 0.08
        ring.scale.set(pulse, pulse, 1)
      }
    }

    const entityPos = state.gl.xr.isPresenting ? state.camera.position : playerRef.current?.position
    if (!entityPos) return

    const localX = entityPos.x - origin[0]
    const localZ = entityPos.z - origin[2]

    if (currentPhase === 'ready' || currentPhase === 'won' || currentPhase === 'lost') {
      if (performance.now() >= padCooldownUntilRef.current) {
        const dx = localX - START_PAD_POS[0]
        const dz = localZ - START_PAD_POS[2]
        if (dx * dx + dz * dz <= START_PAD_RADIUS_SQ) {
          startRound()
        }
      }
      return
    }

    // Fenêtre de combo
    if (comboTimerRef.current > 0) {
      comboTimerRef.current = Math.max(0, comboTimerRef.current - dt)
      if (comboTimerRef.current === 0 && comboRef.current > 0) {
        comboRef.current = 0
      }
    }

    const nextTimeLeft = Math.max(0, timeLeftRef.current - dt)
    timeLeftRef.current = nextTimeLeft

    const startIdx = waveRef.current === 1 ? 0 : WAVE_1_COUNT
    const endIdx = waveRef.current === 1 ? WAVE_1_COUNT : TOTAL_ORBS
    let collectedAny = false

    for (let i = startIdx; i < endIdx; i++) {
      if (mask[i]) continue
      const pos = ORB_POSITIONS[i]
      const dx = localX - pos[0]
      const dz = localZ - pos[2]
      if (dx * dx + dz * dz <= COLLECT_RADIUS_SQ) {
        mask[i] = true
        anims[i] = 0.001
        collectedCountRef.current += 1
        comboRef.current = comboTimerRef.current > 0 ? comboRef.current + 1 : 1
        comboTimerRef.current = COMBO_WINDOW_SEC
        if (comboRef.current > maxComboRef.current) {
          maxComboRef.current = comboRef.current
        }
        collectedAny = true
        playOrbCollect(Math.min(12, collectedCountRef.current - 1))
      }
    }

    // Transition vers la vague 2 dès que les 6 premiers orbes sont ramassés
    if (waveRef.current === 1 && collectedCountRef.current >= WAVE_1_COUNT) {
      waveRef.current = 2
      setWave(2)
      playGameStart()
    }

    // Victoire : les 12 orbes (2 vagues) ramassés
    if (collectedCountRef.current >= TOTAL_ORBS) {
      const runTime = Math.max(0.8, ROUND_DURATION_SEC - nextTimeLeft)
      const isNewRecord = bestTimeRef.current === null || runTime < bestTimeRef.current
      if (isNewRecord) {
        bestTimeRef.current = runTime
        saveBestTime(runTime)
      }
      phaseRef.current = 'won'
      padCooldownUntilRef.current = performance.now() + 1200
      playWin()
      onFinishRun?.(runTime)
      const comboBonus = Math.max(0, maxComboRef.current - 2) * 5
      onRoundReward?.(TOTAL_ORBS * 5 + 50 + comboBonus + (isNewRecord ? 30 : 0))
      setPhase('won')
      emitHud('won', TOTAL_ORBS, 2, 0, maxComboRef.current, nextTimeLeft, runTime, isNewRecord)
      return
    }

    // Défaite
    if (nextTimeLeft <= 0) {
      phaseRef.current = 'lost'
      padCooldownUntilRef.current = performance.now() + 1200
      playLose()
      if (collectedCountRef.current > 0) {
        onRoundReward?.(collectedCountRef.current * 5)
      }
      setPhase('lost')
      emitHud('lost', collectedCountRef.current, waveRef.current, 0, maxComboRef.current, 0, null, false)
      return
    }

    const tenths = Math.ceil(nextTimeLeft * 10)
    if (collectedAny || tenths !== lastDisplayedTenthsRef.current) {
      lastDisplayedTenthsRef.current = tenths
      emitHud(
        'playing',
        collectedCountRef.current,
        waveRef.current,
        comboRef.current,
        maxComboRef.current,
        nextTimeLeft,
        null,
        false,
      )
    }
  })

  const orbsActive = phase === 'playing'

  return (
    <group name="collecte-arena" position={origin}>
      {/* === 1. SOL (intérieur marbré ou repère léger à l'air libre) === */}
      {!openAir && (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.004, 6]}>
          <planeGeometry args={[22, 28]} />
          <meshStandardMaterial
            map={marbleTex.map}
            roughnessMap={marbleTex.roughnessMap}
            bumpMap={marbleTex.bumpMap}
            bumpScale={0.02}
            roughness={1}
            metalness={0.26}
          />
        </mesh>
      )}
      {openAir && (
        <group position={[-7.6, 0, 0.2]} rotation={[0, Math.PI - 0.32, 0]} name="collecte-open-sign">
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
          <Text position={[0, 2.4, 0.1]} fontSize={0.3} color="#00f0ff" anchorX="center">
            COLLECTE D&apos;ORBES
          </Text>
          <Text position={[0, 2.04, 0.1]} fontSize={0.18} color="#fbbf24" anchorX="center">
            12 orbes · 2 vagues · +DLX
          </Text>
        </group>
      )}

      {/* Pistes lumineuses guidant le regard vers les 2 couloirs et la zone de vague 2 */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.024, 9.6]}>
        <planeGeometry args={[0.16, 16.5]} />
        <meshStandardMaterial color="#00f0ff" emissive="#00f0ff" emissiveIntensity={1.15} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-6.8, 0.024, 10.5]}>
        <planeGeometry args={[0.12, 12.5]} />
        <meshStandardMaterial color="#38bdf8" emissive="#38bdf8" emissiveIntensity={0.95} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[6.8, 0.024, 10.5]}>
        <planeGeometry args={[0.12, 12.5]} />
        <meshStandardMaterial color="#38bdf8" emissive="#38bdf8" emissiveIntensity={0.95} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.024, 10.2]}>
        <planeGeometry args={[18, 0.12]} />
        <meshStandardMaterial
          color={wave === 2 ? '#fbbf24' : '#00f0ff'}
          emissive={wave === 2 ? '#fbbf24' : '#00f0ff'}
          emissiveIntensity={1.0}
        />
      </mesh>

      {/* === 2. ENCEINTE AÉRÉE (uniquement hors mode air libre) === */}
      {!openAir && (
        <>
          <WindowBayWall position={[0, 0, -8]} width={22} height={4.8} rotationY={0} ledColor="#00f0ff" bayCount={4} />
          <WindowBayWall position={[0, 0, 20]} width={22} height={4.8} rotationY={Math.PI} ledColor="#00f0ff" bayCount={4} />
          <ArchitecturalWall position={[-11, 0, 6]} width={28} height={4.8} rotationY={Math.PI * 0.5} ledColor="#38bdf8" />
          <ArchitecturalWall position={[11, 0, 6]} width={28} height={4.8} rotationY={-Math.PI * 0.5} ledColor="#38bdf8" />
          <DestinationIdentity destination="collecte" halfWidth={10.84} centerZ={6} wallLength={28} height={4.8} />
        </>
      )}

      {/* === 3. MURETS BAS DE COUVERTURE (collisions réelles) === */}
      {COLLECTE_COVER_WALLS.map((w, idx) => (
        <group key={idx} position={[w.x, 0, w.z]}>
          <mesh position={[0, 0.45, 0]}>
            <boxGeometry args={[w.w, 0.9, w.d]} />
            <meshStandardMaterial
              map={plasterTex.map}
              bumpMap={plasterTex.bumpMap}
              bumpScale={0.02}
              roughnessMap={plasterTex.roughnessMap}
              roughness={1}
              metalness={0.08}
            />
          </mesh>
          <mesh position={[0, 0.92, 0]}>
            <boxGeometry args={[w.w + 0.08, 0.06, w.d + 0.08]} />
            <meshStandardMaterial
              color="#334155"
              map={metalTex.map}
              roughnessMap={metalTex.roughnessMap}
              roughness={1}
              metalness={0.85}
            />
          </mesh>
          <mesh position={[0, 0.78, w.d * 0.5 + 0.015]}>
            <boxGeometry args={[w.w - 0.25, 0.035, 0.02]} />
            <meshStandardMaterial color="#00f0ff" emissive="#00f0ff" emissiveIntensity={1.2} />
          </mesh>
        </group>
      ))}

      {/* Balises lumineuses aux 4 coins */}
      {[
        [-9.2, 0, -4.5],
        [9.2, 0, -4.5],
        [-9.2, 0, 17.8],
        [9.2, 0, 17.8],
      ].map((p, idx) => (
        <group key={idx} position={[p[0], p[1], p[2]]}>
          <mesh position={[0, 0.9, 0]}>
            <cylinderGeometry args={[0.1, 0.14, 1.8, 8]} />
            <meshStandardMaterial color="#1e293b" metalness={0.8} roughness={0.28} />
          </mesh>
          <mesh position={[0, 1.86, 0]}>
            <sphereGeometry args={[0.14, 10, 10]} />
            <meshStandardMaterial
              color={wave === 2 ? '#fbbf24' : '#00f0ff'}
              emissive={wave === 2 ? '#fbbf24' : '#00f0ff'}
              emissiveIntensity={1.6}
            />
          </mesh>
        </group>
      ))}

      {/* === 4. SOCLE START / REJOUER === */}
      {phase !== 'playing' && (
        <group position={START_PAD_POS} name="collecte-start-pad">
          <mesh rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[1.05, 1.32, 40]} />
            <meshStandardMaterial
              color="#f59e0b"
              emissive="#f59e0b"
              emissiveIntensity={1.4}
              side={DoubleSide}
            />
          </mesh>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.005, 0]}>
            <circleGeometry args={[1.05, 40]} />
            <meshStandardMaterial
              color="#f59e0b"
              emissive="#f59e0b"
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
            color="#fbbf24"
            anchorX="center"
            anchorY="middle"
          >
            {phase === 'ready' ? 'START' : 'REJOUER'}
          </Text>
        </group>
      )}

      {/* === 5. 12 ORBES (2 VAGUES) + ANNEAU-GUIDE AU SOL SOUS CHAQUE ORBE === */}
      {ORB_POSITIONS.map((pos, index) => {
        const isWave2Orb = index >= WAVE_1_COUNT
        const orbColor = isWave2Orb ? '#fbbf24' : '#00f0ff'
        const isInitiallyVisible = index < WAVE_1_COUNT

        return (
          <group key={index}>
            {/* Anneau au sol pour juger la distance en 3D (PC, mobile, VR) */}
            <mesh
              ref={(el) => {
                orbRingRefs.current[index] = el
              }}
              rotation={[-Math.PI / 2, 0, 0]}
              position={[pos[0], 0.018, pos[2]]}
              visible={isInitiallyVisible}
            >
              <ringGeometry args={[0.42, 0.62, 24]} />
              <meshStandardMaterial
                color={orbColor}
                emissive={orbColor}
                emissiveIntensity={orbsActive ? 1.25 : 0.45}
                transparent
                opacity={orbsActive ? 0.78 : 0.38}
                side={DoubleSide}
                depthWrite={false}
              />
            </mesh>

            {/* Orbe flottant + halo orbital */}
            <group
              ref={(el) => {
                orbGroupRefs.current[index] = el
              }}
              position={[pos[0], pos[1], pos[2]]}
              visible={isInitiallyVisible}
            >
              <mesh>
                <sphereGeometry args={[0.36, 16, 16]} />
                <meshStandardMaterial
                  ref={(el) => {
                    orbMatRefs.current[index] = el
                  }}
                  color={orbsActive ? orbColor : '#38bdf8'}
                  emissive={orbsActive ? orbColor : '#38bdf8'}
                  emissiveIntensity={orbsActive ? 1.55 : 0.6}
                  transparent={!orbsActive}
                  opacity={orbsActive ? 1 : 0.58}
                  roughness={0.2}
                  metalness={0.2}
                />
              </mesh>
              <mesh
                ref={(el) => {
                  orbHaloRefs.current[index] = el
                }}
              >
                <torusGeometry args={[0.52, 0.022, 6, 24]} />
                <meshStandardMaterial
                  color={isWave2Orb ? '#fde68a' : '#7dd3fc'}
                  emissive={orbColor}
                  emissiveIntensity={orbsActive ? 1.2 : 0.45}
                  transparent
                  opacity={orbsActive ? 0.85 : 0.35}
                />
              </mesh>
            </group>
          </group>
        )
      })}

      {/* Portail de retour vers le Hub */}
      {!hideReturnPortal && (
        <Portal
          position={MINIGAME1_RETURN_PORTAL_POS}
          label="Retour Hub"
          color="#f59e0b"
          targetRef={playerRef}
          cooldownUntilRef={cooldownUntilRef}
          onEnter={onExit}
        />
      )}
    </group>
  )
}

export default MiniGame1
