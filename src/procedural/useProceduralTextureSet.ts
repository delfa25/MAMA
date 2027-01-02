import { useMemo } from 'react'
import { useGraphicsQuality } from '../state/graphicsQuality'
import { getProceduralTextureSet, type ProceduralTextureKey } from './textures'

export function useProceduralTextureSet(key: ProceduralTextureKey) {
  const quality = useGraphicsQuality()
  return useMemo(() => getProceduralTextureSet(key, quality), [key, quality])
}
