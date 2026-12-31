import { useRef, useState, type RefObject } from 'react'
import { useFrame } from '@react-three/fiber'
import { Text } from '@react-three/drei'
import type { Group, Mesh } from 'three'
import { Portal } from '../components/Scene/Portal'
import { EarthLandscape } from '../scenes/Earth/EarthLandscape'
import { EARTH_RETURN_PORTAL } from '../scenes/Earth/earthLayout'
import { PlanetLandscape } from './PlanetLandscape'
import type { PlanetDefinition } from './planets'

interface PlanetRegionProps {
  planet: PlanetDefinition
  playerRef: RefObject<Group | null>
  cooldownUntilRef: RefObject<number>
  onExit: () => void
  onReward: (key: string, amount: number) => void
}

// Deux activités facultatives dans chaque région, disponibles pendant l’exploration.
export function PlanetRegion({ planet, playerRef, cooldownUntilRef, onExit, onReward }: PlanetRegionProps) {
  const [step, setStep] = useState(0)
  const [surveyMask, setSurveyMask] = useState(0)
  const [charge, setCharge] = useState(0)
  const progress = useRef(0)
  const surveyed = useRef(0)
  const held = useRef(0)
  const chargeBucket = useRef(0)
  const ring = useRef<Mesh | null>(null)

  useFrame((_state, delta) => {
    if (ring.current) ring.current.rotation.z += Math.min(delta, 0.05) * 0.35
    const player = playerRef.current
    if (!player) return
    const next = planet.trail[progress.current]
    if (next) {
      const dx = player.position.x - next[0]
      const dz = player.position.z - next[1]
      if (dx * dx + dz * dz <= 2.25) {
        held.current += Math.min(delta, 0.05)
        const fraction = planet.holdSeconds > 0 ? Math.min(1, held.current / planet.holdSeconds) : 1
        const bucket = Math.floor(fraction * 4) * 25
        if (bucket !== chargeBucket.current) {
          chargeBucket.current = bucket
          setCharge(bucket)
        }
        if (fraction >= 1) {
          progress.current++
          held.current = 0
          chargeBucket.current = 0
          setCharge(0)
          setStep(progress.current)
          if (progress.current === planet.trail.length) onReward(`${planet.id}_trail`, 50)
        }
      } else if (held.current > 0) {
        held.current = 0
        chargeBucket.current = 0
        setCharge(0)
      }
    }
    for (let i = 0; i < planet.surveys.length; i++) {
      if (surveyed.current & (1 << i)) continue
      const [x, z] = planet.surveys[i]
      const dx = player.position.x - x
      const dz = player.position.z - z
      if (dx * dx + dz * dz > 1.8) continue
      surveyed.current |= 1 << i
      setSurveyMask(surveyed.current)
      if (surveyed.current === (1 << planet.surveys.length) - 1) onReward(`${planet.id}_survey`, 30)
    }
  })

  const next = planet.trail[step]
  const discoveries = planet.surveys.filter((_, i) => surveyMask & (1 << i)).length
  return (
    <group name={`region-${planet.id}`}>
      {planet.id === 'terre' ? <EarthLandscape /> : <PlanetLandscape variant={planet.id} />}
      <group position={[-3.2, 0, -10]} rotation={[0, Math.PI, 0]}>
        <mesh position={[0, 0.8, 0]}>
          <cylinderGeometry args={[0.07, 0.09, 1.6, 8]} />
          <meshStandardMaterial color="#5c4330" />
        </mesh>
        <mesh position={[0, 1.65, 0]}>
          <boxGeometry args={[3.3, 1.05, 0.12]} />
          <meshStandardMaterial color="#263b3c" />
        </mesh>
        <Text position={[0, 1.96, 0.07]} fontSize={0.22} color={planet.color} anchorX="center">
          {planet.name.toUpperCase()} · {planet.region.toUpperCase()}
        </Text>
        <Text position={[0, 1.65, 0.07]} fontSize={0.15} color="#ecf5d8" anchorX="center">
          {planet.trailName} {step}/{planet.trail.length}
        </Text>
        <Text position={[0, 1.4, 0.07]} fontSize={0.15} color="#ecf5d8" anchorX="center">
          {planet.surveyName} {discoveries}/{planet.surveys.length}
        </Text>
      </group>
      {planet.trail.map(([x, z], i) => (
        <mesh key={i} rotation={[-Math.PI / 2, 0, 0]} position={[x, 0.035, z]}>
          <ringGeometry args={[0.9, 1.04, 32]} />
          <meshBasicMaterial color={i < step ? planet.color : i === step ? '#ffe39a' : '#66866b'} />
        </mesh>
      ))}
      {next && (
        <group position={[next[0], 1.35, next[1]]}>
          <mesh ref={ring}>
            <torusGeometry args={[0.68, 0.035, 6, 32]} />
            <meshStandardMaterial color="#ffe39a" emissive="#dba844" emissiveIntensity={0.8} />
          </mesh>
          <Text position={[0, 0.98, 0]} fontSize={0.2} color="#ffe9ad" anchorX="center">
            {step + 1} / {planet.trail.length}{planet.holdSeconds > 0 ? ` · ${charge}%` : ''}
          </Text>
        </group>
      )}
      {planet.surveys.map(([x, z], i) => {
        const found = Boolean(surveyMask & (1 << i))
        return (
          <group key={i} position={[x, 0, z]}>
            <mesh position={[0, 0.15, 0]}>
              <cylinderGeometry args={[0.3, 0.42, 0.3, 6]} />
              <meshStandardMaterial color="#455563" />
            </mesh>
            <mesh position={[0, 0.55, 0]}>
              <octahedronGeometry args={[0.28, 0]} />
              <meshStandardMaterial color={found ? planet.color : '#f9d887'}
                emissive={found ? planet.color : '#c68e38'} emissiveIntensity={found ? 0.25 : 0.65} />
            </mesh>
          </group>
        )
      })}
      <Portal position={EARTH_RETURN_PORTAL} label="Hub MAMA" color="#65f5ef"
        targetRef={playerRef} cooldownUntilRef={cooldownUntilRef} onEnter={onExit} />
    </group>
  )
}
