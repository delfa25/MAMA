import type { AABBCollider, RoomBounds } from '../Hub/hubLayout'

export const EARTH_BOUNDS: RoomBounds = { minX: -18, maxX: 18, minZ: -16, maxZ: 22 }
export const EARTH_CAMERA_BOUNDS: RoomBounds = { minX: -18.5, maxX: 18.5, minZ: -16.5, maxZ: 22.5 }
export const EARTH_RETURN_PORTAL: [number, number, number] = [0, 0, -15]
export const EARTH_TRAIL: ReadonlyArray<readonly [number, number]> = [
  [-6, -3], [-9, 7], [-1, 15], [7, 4],
]
export const EARTH_PATH: ReadonlyArray<readonly [number, number]> = [
  [0, -15], [0, -10], [-6, -3], [-9, 7], [-1, 15], [7, 4], [0, -10],
]

export interface EarthTree {
  x: number
  z: number
  scale: number
  conifer: boolean
  rotation: number
}

function createTrees(): EarthTree[] {
  let seed = 7919
  const random = () => {
    seed = (seed * 16807) % 2147483647
    return (seed - 1) / 2147483646
  }
  const trees: EarthTree[] = []
  for (let z = -13; z <= 21; z += 2.8) {
    for (const side of [-1, 1]) {
      trees.push({
        x: side * (14.1 + random() * 2.7), z: z + random() * 0.8,
        scale: 0.8 + random() * 0.65, conifer: random() > 0.42, rotation: random() * Math.PI * 2,
      })
    }
  }
  for (let x = -12; x <= 12; x += 2.6) {
    trees.push({ x, z: 20.5 + random(), scale: 0.9 + random() * 0.5, conifer: random() > 0.4, rotation: random() * 6.28 })
  }
  return trees
}

export const EARTH_TREES = createTrees()
export const EARTH_COLLIDERS: readonly AABBCollider[] = [
  ...EARTH_TREES.map(({ x, z, scale }) => ({
    minX: x - 0.22 * scale, maxX: x + 0.22 * scale,
    minZ: z - 0.22 * scale, maxZ: z + 0.22 * scale,
  })),
  // Deux rectangles inscrits dans l’étang.
  { minX: 8.8, maxX: 13.2, minZ: 10.1, maxZ: 13.9 },
  { minX: 9.5, maxX: 12.5, minZ: 9.5, maxZ: 14.5 },
]
