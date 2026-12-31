import { DoubleSide } from 'three'
import { HUB_CENTER_Z, HUB_WALL_HEIGHT } from './hubLayout'

const LETTER_STROKES = [
  [-0.38, -0.26, -0.38, 0.27],
  [-0.38, 0.27, 0, -0.06],
  [0, -0.06, 0.38, 0.27],
  [0.38, 0.27, 0.38, -0.26],
] as const

// Emblème suspendu au-dessus du classement, hors des trajectoires des joueurs.
export function PlazaEmblem() {
  const height = 4.72
  return (
    <group position={[0, height, HUB_CENTER_Z]} name="mama-plaza-emblem">
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.86, 0.86, 0.18, 6]} />
        <meshStandardMaterial color="#23354a" metalness={0.7} roughness={0.4} />
      </mesh>
      {[-1, 1].map((face) => (
        <group key={face} position={[0, 0, face * 0.1]} rotation={[0, face < 0 ? Math.PI : 0, 0]}>
          <mesh>
            <ringGeometry args={[0.73, 0.78, 6, 1, Math.PI / 6]} />
            <meshBasicMaterial color="#55ddeb" side={DoubleSide} />
          </mesh>
          {LETTER_STROKES.map(([x1, y1, x2, y2], index) => (
            <mesh
              key={index}
              position={[(x1 + x2) / 2, (y1 + y2) / 2, 0.012]}
              rotation={[0, 0, Math.atan2(y2 - y1, x2 - x1)]}
            >
              <boxGeometry args={[Math.hypot(x2 - x1, y2 - y1) + 0.045, 0.065, 0.025]} />
              <meshStandardMaterial color="#a5f3fc" emissive="#22c5d8" emissiveIntensity={0.8} />
            </mesh>
          ))}
        </group>
      ))}
      {[-0.42, 0.42].map((x) => (
        <mesh key={x} position={[x, (HUB_WALL_HEIGHT - height + 0.6) / 2, 0]}>
          <boxGeometry args={[0.045, HUB_WALL_HEIGHT - height - 0.6, 0.045]} />
          <meshStandardMaterial color="#64748b" metalness={0.8} roughness={0.35} />
        </mesh>
      ))}
    </group>
  )
}
