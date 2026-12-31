import { getDestinationAccent, getDestinationArt } from '../../procedural/destinationArt'
import type { PortalDestination } from '../../procedural/portalPreviews'

interface DestinationIdentityProps {
  destination: PortalDestination
  halfWidth: number
  centerZ: number
  wallLength: number
  height: number
}

// Fresques et liserés fixés aux murs, sans modifier les passages de la salle.
export function DestinationIdentity({
  destination, halfWidth, centerZ, wallLength, height,
}: DestinationIdentityProps) {
  const texture = getDestinationArt(destination)
  const accent = getDestinationAccent(destination)
  return (
    <group name={`destination-identity-${destination}`}>
      {[-1, 1].map((side) => (
        <group
          key={side}
          position={[side * halfWidth, 0, centerZ]}
          rotation={[0, -side * Math.PI / 2, 0]}
        >
          <mesh position={[0, height - 1.65, 0.035]}>
            <planeGeometry args={[4.8, 1.2]} />
            <meshBasicMaterial map={texture} toneMapped={false} />
          </mesh>
          {[-1, 1].map((edge) => (
            <mesh key={edge} position={[0, height - 1.65 + edge * 0.69, 0.025]}>
              <boxGeometry args={[5.05, 0.025, 0.035]} />
              <meshBasicMaterial color={accent} />
            </mesh>
          ))}
          <mesh position={[0, height - 0.35, 0.025]}>
            <boxGeometry args={[wallLength - 0.8, 0.035, 0.035]} />
            <meshBasicMaterial color={accent} />
          </mesh>
        </group>
      ))}
    </group>
  )
}
