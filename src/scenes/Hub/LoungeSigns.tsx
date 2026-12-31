import { Text } from '@react-three/drei'
import { HUB_CENTER_Z } from './hubLayout'

// Enseignes suspendues aux entrées des deux salons.
export function LoungeSigns() {
  return (
    <group name="hub-lounge-signs">
      {[-1, 1].map((side) => (
        <group
          key={side}
          position={[side * 12.5, 4.1, HUB_CENTER_Z]}
          rotation={[0, -side * Math.PI / 2, 0]}
        >
          <mesh>
            <boxGeometry args={[3.5, 0.85, 0.12]} />
            <meshStandardMaterial color="#263343" metalness={0.65} roughness={0.4} />
          </mesh>
          <mesh position={[0, -0.39, 0.065]}>
            <boxGeometry args={[3.3, 0.035, 0.025]} />
            <meshBasicMaterial color="#fbbf24" />
          </mesh>
          <Text position={[0, 0.12, 0.075]} fontSize={0.25} color="#ffe4a3" anchorX="center" anchorY="middle">
            {side < 0 ? 'SALON OUEST' : 'SALON EST'}
          </Text>
          <Text position={[0, -0.17, 0.075]} fontSize={0.13} color="#cbd5e1" anchorX="center" anchorY="middle">
            RENCONTRES
          </Text>
          {[-1.35, 1.35].map((x) => (
            <mesh key={x} position={[x, 1.26, 0]}>
              <boxGeometry args={[0.035, 1.7, 0.035]} />
              <meshStandardMaterial color="#64748b" metalness={0.8} roughness={0.35} />
            </mesh>
          ))}
        </group>
      ))}
    </group>
  )
}
