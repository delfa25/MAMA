import type { AABBCollider, RoomBounds } from '../scenes/Hub/hubLayout'

export type FormationPlacement = { x: number; y: number; z: number; sx: number; sy: number; sz: number; yaw: number }

// Grandes régions ouvertes pour Vesper et Nacre (84 × 88 unités)
export const ALIEN_BOUNDS: RoomBounds = { minX: -40, maxX: 40, minZ: -25, maxZ: 60 }
export const ALIEN_CAMERA_BOUNDS: RoomBounds = { minX: -41, maxX: 41, minZ: -26, maxZ: 61 }
export const ALIEN_RETURN_PORTAL: [number, number, number] = [0, 0, -21]
// Pancarte d'accueil Vesper / Nacre placée de côté (hors de l'axe d'arrivée)
export const ALIEN_SIGN_POS: [number, number, number] = [-6.8, 0, -13.2]
export const ALIEN_SIGN_ROT_Y = Math.PI - 0.42

function rotatedBoxAABB(
  cx: number,
  cz: number,
  halfW: number,
  halfD: number,
  rotationY: number,
): AABBCollider {
  const ac = Math.abs(Math.cos(rotationY))
  const as = Math.abs(Math.sin(rotationY))
  const rx = halfW * ac + halfD * as
  const rz = halfW * as + halfD * ac
  return { minX: cx - rx, maxX: cx + rx, minZ: cz - rz, maxZ: cz + rz }
}

export const ALIEN_EDGES: readonly FormationPlacement[] = [-1, 1].flatMap((side) =>
  Array.from({ length: 12 }, (_, i) => ({
    x: side * (34.5 + Math.sin(i * 2) * 1.4),
    y: 0,
    z: -20 + i * 7.0,
    sx: 1.4,
    sy: 2.2 + (i % 3) * 0.9,
    sz: 1.4,
    yaw: i * 1.7,
  })),
)

export const ALIEN_COLLIDERS: readonly AABBCollider[] = [
  rotatedBoxAABB(ALIEN_SIGN_POS[0], ALIEN_SIGN_POS[2], 2.35, 0.22, ALIEN_SIGN_ROT_Y),
  ...ALIEN_EDGES.map(({ x, z }) => ({
    minX: x - 1.1,
    maxX: x + 1.1,
    minZ: z - 1.1,
    maxZ: z + 1.1,
  })),
]
