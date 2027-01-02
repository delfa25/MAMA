import { ContactShadows } from '@react-three/drei'
import { useXR } from '@react-three/xr'
import { ProceduralSky } from '../../procedural/ProceduralSky'
import type { GraphicsQuality } from '../../state/graphicsQuality'

export interface HubEnvironmentProps {
  fogNear?: number
  fogFar?: number
  quality: GraphicsQuality
  activeScene: string
}

// Fond, ciel procédural, brouillard et ombres douces figées (sans sol/grille infinie hors des murs)
export function HubEnvironment({
  fogNear = 12,
  fogFar = 46,
  quality,
  activeScene,
}: HubEnvironmentProps) {
  const isXRPresenting = useXR((state) => Boolean(state.session))
  const highQuality = quality === 'high'

  return (
    <group name="hub-environment">
      {/* Couleur de fond et brouillard partagés (distance étendue pour les planètes à air libre) */}
      <color attach="background" args={['#0b0e14']} />
      <fog attach="fog" args={['#0b0e14', fogNear, fogFar]} />

      {/* Dôme de ciel atmosphérique procédural visible uniquement à travers les baies vitrées */}
      <ProceduralSky />

      <ContactShadows
        position={[0, 0, activeScene === 'shop' && highQuality ? 6.45 : 0]}
        frames={highQuality && !isXRPresenting ? Infinity : 1}
        resolution={highQuality ? 512 : 256}
        opacity={0.42}
        scale={highQuality ? [38, 38] : 24}
        blur={highQuality ? 2.4 : 2}
      />
    </group>
  )
}
