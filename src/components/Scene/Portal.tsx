import { useRef, type RefObject } from 'react'
import { useFrame } from '@react-three/fiber'
import { Text } from '@react-three/drei'
import { DoubleSide, type Group, type Mesh, type MeshStandardMaterial } from 'three'
import { getPortalPreview, type PortalDestination } from '../../procedural/portalPreviews'

export interface PortalProps {
  position: [number, number, number]
  rotationY?: number
  label: string
  subtitle?: string
  color?: string
  destination?: PortalDestination
  targetRef: RefObject<Group | null>
  cooldownUntilRef: RefObject<number>
  cooldownMs?: number
  triggerRadiusX?: number
  triggerDepth?: number
  triggerHeight?: number
  onEnter: () => void
}

const PORTAL_CENTER_Y = 1.5

// Portail traversable sans bouton ni touche d'action (PC, mobile et WebXR)
export function Portal({
  position,
  rotationY = 0,
  label,
  subtitle,
  color = '#00f0ff',
  destination,
  targetRef,
  cooldownUntilRef,
  cooldownMs = 1000,
  triggerRadiusX = 1.25,
  triggerDepth = 0.65,
  triggerHeight = 1.65,
  onEnter,
}: PortalProps) {
  const innerRingRef = useRef<Mesh | null>(null)
  const ringMatRef = useRef<MeshStandardMaterial | null>(null)
  const discMatRef = useRef<MeshStandardMaterial | null>(null)
  const elapsedRef = useRef(0)
  const preview = destination ? getPortalPreview(destination) : null

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05)
    elapsedRef.current += dt
    const elapsed = elapsedRef.current

    // Animation vivante ultra-légère (aucune allocation)
    if (innerRingRef.current) {
      innerRingRef.current.rotation.z += dt * 0.65
    }
    if (ringMatRef.current) {
      ringMatRef.current.emissiveIntensity = 1.45 + Math.sin(elapsed * 2.1) * 0.25
    }
    if (discMatRef.current) {
      discMatRef.current.emissiveIntensity = 0.42 + Math.sin(elapsed * 2.8) * 0.16
      discMatRef.current.opacity = (destination ? 0.55 : 0.18) + Math.sin(elapsed * 2.2) * 0.05
    }

    if (performance.now() < cooldownUntilRef.current) return

    // En VR on teste la position du casque, sinon celle de l'avatar capsule
    const entityPos = state.gl.xr.isPresenting ? state.camera.position : targetRef.current?.position
    if (!entityPos) return

    const dx = entityPos.x - position[0]
    const dz = entityPos.z - position[2]
    const dy = entityPos.y - (position[1] + PORTAL_CENTER_Y)

    // Projection dans le repère local du portail (aucune allocation d'objet)
    let localX = dx
    let localZ = dz
    if (rotationY !== 0) {
      const cos = Math.cos(-rotationY)
      const sin = Math.sin(-rotationY)
      localX = dx * cos - dz * sin
      localZ = dx * sin + dz * cos
    }

    if (
      Math.abs(localX) <= triggerRadiusX &&
      Math.abs(localZ) <= triggerDepth &&
      Math.abs(dy) <= triggerHeight
    ) {
      cooldownUntilRef.current = performance.now() + cooldownMs
      onEnter()
    }
  })

  return (
    <group position={position} rotation={[0, rotationY, 0]} name={`portal-${label}`}>
      {/* Anneau lumineux principal */}
      <mesh position={[0, PORTAL_CENTER_Y, 0]}>
        <torusGeometry args={[1.5, 0.1, 16, 48]} />
        <meshStandardMaterial
          ref={ringMatRef}
          color={color}
          emissive={color}
          emissiveIntensity={1.5}
          roughness={0.25}
          metalness={0.4}
        />
      </mesh>

      {/* Halo fin interne en rotation */}
      <mesh ref={innerRingRef} position={[0, PORTAL_CENTER_Y, 0]}>
        <torusGeometry args={[1.36, 0.025, 8, 36]} />
        <meshStandardMaterial
          color="#ffffff"
          emissive={color}
          emissiveIntensity={1.8}
          transparent
          opacity={0.7}
        />
      </mesh>

      {/* Surface énergétique translucide visible des deux côtés sans masquer l'avatar */}
      <mesh position={[0, PORTAL_CENTER_Y, 0]}>
        <circleGeometry args={[1.4, 48]} />
        <meshStandardMaterial
          ref={discMatRef}
          map={preview}
          color={preview ? '#ffffff' : color}
          emissive={color}
          emissiveIntensity={0.42}
          transparent
          opacity={preview ? 0.55 : 0.18}
          side={DoubleSide}
          depthWrite={false}
        />
      </mesh>

      {destination && (
        <group>
          {/* Repères du socle, affleurants pour conserver le passage libre. */}
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.018, 0]}>
            <ringGeometry args={[1.56, 1.62, 48]} />
            <meshBasicMaterial color={color} transparent opacity={0.7} depthWrite={false} />
          </mesh>
          {[-1, 1].map((side) => (
            <mesh key={side} position={[side * 1.68, PORTAL_CENTER_Y, 0]}>
              <boxGeometry args={[0.07, 1.2, 0.14]} />
              <meshStandardMaterial color="#263343" emissive={color} emissiveIntensity={0.35} />
            </mesh>
          ))}
        </group>
      )}

      {/* Libellé (visible face au portail) */}
      <Text position={[0, 3.45, 0]} fontSize={0.32} color={color} anchorX="center" anchorY="middle">
        {label}
      </Text>
      {subtitle && (
        <Text position={[0, 3.82, 0]} fontSize={0.16} color="#cbd5e1" anchorX="center" anchorY="middle">
          {subtitle}
        </Text>
      )}
    </group>
  )
}
