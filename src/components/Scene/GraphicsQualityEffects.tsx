import { useEffect } from 'react'
import { useThree } from '@react-three/fiber'
import { useXR } from '@react-three/xr'
import { EffectComposer, N8AO, SelectiveBloom } from '@react-three/postprocessing'
import { Mesh, type Object3D } from 'three'
import type { GraphicsQuality } from '../../state/graphicsQuality'

export interface GraphicsQualityEffectsProps {
  quality: GraphicsQuality
  sceneRevision: string
}

export function GraphicsQualityEffects({ quality, sceneRevision }: GraphicsQualityEffectsProps) {
  const scene = useThree((state) => state.scene)
  const isXRPresenting = useXR((state) => Boolean(state.session))

  useEffect(() => {
    const markEmissiveMeshes = (object: Object3D) => {
      if (!(object instanceof Mesh)) return
      const materials = Array.isArray(object.material) ? object.material : [object.material]
      const hasBrightEmissiveMaterial =
        quality === 'high' &&
        materials.some(
          (material) =>
            'emissiveIntensity' in material &&
            typeof material.emissiveIntensity === 'number' &&
            material.emissiveIntensity >= 0.7,
        )
      if (hasBrightEmissiveMaterial) {
        object.layers.enable(1)
      } else {
        object.layers.disable(1)
      }
    }
    scene.traverse(markEmissiveMeshes)
  }, [quality, scene, sceneRevision])

  if (quality !== 'high' || isXRPresenting) return null

  return (
    <EffectComposer enableNormalPass multisampling={0}>
      <N8AO
        aoRadius={0.45}
        intensity={1.1}
        quality="medium"
        halfRes
        distanceFalloff={0.8}
      />
      <SelectiveBloom
        selectionLayer={1}
        intensity={0.55}
        luminanceThreshold={0.9}
        luminanceSmoothing={0.15}
        mipmapBlur
      />
    </EffectComposer>
  )
}
