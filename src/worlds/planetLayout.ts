import type { AABBCollider } from '../scenes/Hub/hubLayout'

export type FormationPlacement = { x: number; y: number; z: number; sx: number; sy: number; sz: number; yaw: number }

export const ALIEN_EDGES: readonly FormationPlacement[] = [-1, 1].flatMap((side) =>
  Array.from({ length: 8 }, (_, i) => ({
    x: side * (15.4 + Math.sin(i * 2) * 0.7), y: 0, z: -13 + i * 4.6,
    sx: 1, sy: 1.6 + (i % 3) * 0.55, sz: 1, yaw: i * 1.7,
  })),
)

export const ALIEN_COLLIDERS: readonly AABBCollider[] = ALIEN_EDGES.map(({ x, z }) => ({
  minX: x - 0.7, maxX: x + 0.7, minZ: z - 0.7, maxZ: z + 0.7,
}))
