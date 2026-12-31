import { useEffect, useRef } from 'react'
import { Object3D, type InstancedMesh } from 'three'
import { HUB_CENTER_Z } from './hubLayout'

// Marquage affleurant autour du classement central de la place.
export function PlazaInlay() {
  const ticks = useRef<InstancedMesh | null>(null)

  useEffect(() => {
    if (!ticks.current) return
    const transform = new Object3D()
    for (let i = 0; i < 48; i++) {
      const angle = (i / 48) * Math.PI * 2
      transform.position.set(Math.sin(angle) * 2.65, 0.018, HUB_CENTER_Z + Math.cos(angle) * 2.65)
      transform.rotation.set(0, angle, 0)
      transform.scale.set(i % 4 === 0 ? 1.5 : 1, 1, i % 4 === 0 ? 1.8 : 1)
      transform.updateMatrix()
      ticks.current.setMatrixAt(i, transform.matrix)
    }
    ticks.current.instanceMatrix.needsUpdate = true
  }, [])

  return (
    <group name="hub-plaza-inlay">
      {[2.22, 2.94].map((radius) => (
        <mesh key={radius} position={[0, 0.016, HUB_CENTER_Z]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[radius, radius + 0.035, 64]} />
          <meshBasicMaterial color="#38bdf8" transparent opacity={0.65} depthWrite={false} />
        </mesh>
      ))}
      <instancedMesh ref={ticks} args={[undefined, undefined, 48]}>
        <boxGeometry args={[0.035, 0.008, 0.14]} />
        <meshBasicMaterial color="#a5e8ff" />
      </instancedMesh>
    </group>
  )
}
