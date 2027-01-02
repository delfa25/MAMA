import { Suspense, useEffect } from 'react'
import { Environment } from '@react-three/drei'
import { useThree } from '@react-three/fiber'
import { Mesh, type Object3D } from 'three'
import type { GraphicsQuality } from '../../state/graphicsQuality'

export interface LightingProps {
  quality: GraphicsQuality
  sceneRevision: string
}

export function Lighting({ quality, sceneRevision }: LightingProps) {
  const scene = useThree((state) => state.scene)

  useEffect(() => {
    const enableShadows = quality === 'high'
    const configureMesh = (object: Object3D) => {
      if (!(object instanceof Mesh)) return
      const materials = Array.isArray(object.material) ? object.material : [object.material]
      object.castShadow = enableShadows && materials.some((material) => !material.transparent)
      object.receiveShadow = enableShadows
    }
    scene.traverse(configureMesh)
  }, [quality, scene, sceneRevision])

  const highQuality = quality === 'high'
  const shadowRange = highQuality ? 112 : 24

  return (
    <>
      <ambientLight intensity={0.35} />
      <hemisphereLight args={['#cfe8ff', '#2a241f', 0.48]} />
      <directionalLight
        position={[6, 12, 6]}
        intensity={1.15}
        color="#f8fafc"
        castShadow={highQuality}
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-camera-left={-shadowRange}
        shadow-camera-right={shadowRange}
        shadow-camera-top={shadowRange}
        shadow-camera-bottom={-shadowRange}
        shadow-camera-near={0.5}
        shadow-camera-far={250}
        shadow-bias={-0.00015}
      />
      <Suspense fallback={null}>
        <Environment preset="city" resolution={highQuality ? 512 : 256} />
      </Suspense>
    </>
  )
}
