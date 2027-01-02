import { ContactShadows } from '@react-three/drei'
import { ProceduralSky } from '../../procedural/ProceduralSky'

export interface HubEnvironmentProps {
  fogNear?: number
  fogFar?: number
}

// Fond, ciel procédural, brouillard et ombres douces figées (sans sol/grille infinie hors des murs)
export function HubEnvironment({ fogNear = 12, fogFar = 46 }: HubEnvironmentProps) {
  return (
    <group name="hub-environment">
      {/* Couleur de fond et brouillard partagés (distance étendue pour les planètes à air libre) */}
      <color attach="background" args={['#0b0e14']} />
      <fog attach="fog" args={['#0b0e14', fogNear, fogFar]} />

      {/* Dôme de ciel atmosphérique procédural visible uniquement à travers les baies vitrées */}
      <ProceduralSky />

      {/* Ombres douces figées (calculées 1 seule fois au montage pour garder la fluidité sur T440s) */}
      <ContactShadows position={[0, 0, 0]} frames={1} resolution={256} opacity={0.42} scale={24} blur={2} />
    </group>
  )
}
