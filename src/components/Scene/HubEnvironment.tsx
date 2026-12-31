import { ContactShadows } from '@react-three/drei'
import { ProceduralSky } from '../../procedural/ProceduralSky'

// Fond, ciel procédural, brouillard et ombres douces figées (sans sol/grille infinie hors des murs)
export function HubEnvironment() {
  return (
    <group name="hub-environment">
      {/* Couleur de fond et brouillard partagés entre Hub, Collecte d'Orbes, Stand de Tir et Boutique */}
      <color attach="background" args={['#0b0e14']} />
      <fog attach="fog" args={['#0b0e14', 12, 46]} />

      {/* Dôme de ciel atmosphérique procédural visible uniquement à travers les baies vitrées */}
      <ProceduralSky />

      {/* Ombres douces figées (calculées 1 seule fois au montage pour garder la fluidité sur T440s) */}
      <ContactShadows position={[0, 0, 0]} frames={1} resolution={256} opacity={0.42} scale={24} blur={2} />
    </group>
  )
}
