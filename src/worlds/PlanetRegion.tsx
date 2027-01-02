import { type RefObject } from 'react'
import { Text } from '@react-three/drei'
import type { Group } from 'three'
import { Portal } from '../components/Scene/Portal'
import { EarthLandscape } from '../scenes/Earth/EarthLandscape'
import {
  EARTH_COLLECTE_ORIGIN,
  EARTH_RETURN_PORTAL,
  EARTH_SIGN_POS,
  EARTH_SIGN_ROT_Y,
  EARTH_TIR_ORIGIN,
} from '../scenes/Earth/earthLayout'
import { MiniGame1 } from '../games/MiniGame1'
import type { MiniGame1HudState } from '../games/MiniGame1/constants'
import { MiniGame2 } from '../games/MiniGame2'
import type { MiniGame2HudState } from '../games/MiniGame2/constants'
import type { RangedWeaponStats } from '../procedural/weaponStats'
import { PlanetLandscape } from './PlanetLandscape'
import { ALIEN_RETURN_PORTAL, ALIEN_SIGN_POS, ALIEN_SIGN_ROT_Y } from './planetLayout'
import type { PlanetDefinition } from './planets'

interface PlanetRegionProps {
  planet: PlanetDefinition
  playerRef: RefObject<Group | null>
  cooldownUntilRef: RefObject<number>
  collecteStartSignal: number
  tirStartSignal: number
  activeWeapon: RangedWeaponStats
  onFireShot: () => void
  onCollecteHudUpdate: (state: MiniGame1HudState) => void
  onTirHudUpdate: (state: MiniGame2HudState) => void
  onFinishCollecte: (runTime: number) => void
  onFinishTir: (score: number) => void
  onDelixReward: (amount: number) => void
  onExit: () => void
}

// Régions planétaires agrandies à l'air libre (sans les anciens semblants de jeux).
// Terre héberge les vrais défis bien distants : Collecte d'Orbes (Ouest) et Stand de Tir (Est).
export function PlanetRegion({
  planet,
  playerRef,
  cooldownUntilRef,
  collecteStartSignal,
  tirStartSignal,
  activeWeapon,
  onFireShot,
  onCollecteHudUpdate,
  onTirHudUpdate,
  onFinishCollecte,
  onFinishTir,
  onDelixReward,
  onExit,
}: PlanetRegionProps) {
  const isEarth = planet.id === 'terre'
  const returnPortal = isEarth ? EARTH_RETURN_PORTAL : ALIEN_RETURN_PORTAL
  const signPos = isEarth ? EARTH_SIGN_POS : ALIEN_SIGN_POS
  const signRotY = isEarth ? EARTH_SIGN_ROT_Y : ALIEN_SIGN_ROT_Y

  return (
    <group name={`region-${planet.id}`}>
      {planet.id === 'terre' ? <EarthLandscape /> : <PlanetLandscape variant={planet.id} />}

      {/* Pancarte de bienvenue placée de côté (non traversable, axe d'arrivée dégagé) */}
      <group position={signPos} rotation={[0, signRotY, 0]} name={`${planet.id}-welcome-sign`}>
        <mesh position={[-2.2, 0.9, 0]}>
          <cylinderGeometry args={[0.07, 0.09, 1.8, 8]} />
          <meshStandardMaterial color="#5c4330" />
        </mesh>
        <mesh position={[2.2, 0.9, 0]}>
          <cylinderGeometry args={[0.07, 0.09, 1.8, 8]} />
          <meshStandardMaterial color="#5c4330" />
        </mesh>
        <mesh position={[0, 1.75, 0]}>
          <boxGeometry args={[5.2, 1.1, 0.14]} />
          <meshStandardMaterial color="#1f2d2e" roughness={0.6} />
        </mesh>
        <Text position={[0, 2.02, 0.08]} fontSize={0.28} color={planet.color} anchorX="center">
          {planet.name.toUpperCase()} · {planet.region.toUpperCase()}
        </Text>
        <Text position={[0, 1.62, 0.08]} fontSize={0.17} color="#ecf5d8" anchorX="center">
          {isEarth
            ? "← Ouest : Collecte d'Orbes (+DLX)   ·   Est : Stand de Tir (+DLX) →"
            : 'Exploration libre à ciel ouvert'}
        </Text>
      </group>

      {/* Vrais défis à l'air libre sur la planète Terre (espacés de 48 m) */}
      {isEarth && (
        <>
          <MiniGame1
            playerRef={playerRef}
            cooldownUntilRef={cooldownUntilRef}
            startSignal={collecteStartSignal}
            origin={EARTH_COLLECTE_ORIGIN}
            openAir
            hideReturnPortal
            onHudUpdate={onCollecteHudUpdate}
            onFinishRun={onFinishCollecte}
            onRoundReward={onDelixReward}
            onExit={onExit}
          />
          <MiniGame2
            playerRef={playerRef}
            cooldownUntilRef={cooldownUntilRef}
            startSignal={tirStartSignal}
            activeWeapon={activeWeapon}
            origin={EARTH_TIR_ORIGIN}
            openAir
            hideReturnPortal
            onFireShot={onFireShot}
            onHudUpdate={onTirHudUpdate}
            onFinishRun={onFinishTir}
            onRoundReward={onDelixReward}
            onExit={onExit}
          />
        </>
      )}

      <Portal
        position={returnPortal}
        label="Hub MAMA"
        color="#65f5ef"
        targetRef={playerRef}
        cooldownUntilRef={cooldownUntilRef}
        onEnter={onExit}
      />
    </group>
  )
}
