import type { AABBCollider, RoomBounds } from '../Hub/hubLayout'
import { COLLECTE_COVER_WALLS } from '../../games/MiniGame1/constants'

// Grande vallée ouverte de la planète Terre : 96 × 100 unités (x: ±48, z: -28..+72)
export const EARTH_BOUNDS: RoomBounds = { minX: -46, maxX: 46, minZ: -26, maxZ: 68 }
export const EARTH_CAMERA_BOUNDS: RoomBounds = { minX: -47, maxX: 47, minZ: -27, maxZ: 69 }
export const EARTH_RETURN_PORTAL: [number, number, number] = [0, 0, -22]
export const EARTH_SPAWN_POS: [number, number, number] = [0, 0, -18]

// Pancarte d'accueil placée de côté (hors de l'axe du portail et de la caméra)
export const EARTH_SIGN_POS: [number, number, number] = [-6.8, 0, -14.2]
export const EARTH_SIGN_ROT_Y = Math.PI - 0.42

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

// Positions bien distantes (48 m entre Collecte et Stand de Tir) à l'air libre
export const EARTH_COLLECTE_ORIGIN: [number, number, number] = [-24, 0, 4]
export const EARTH_TIR_ORIGIN: [number, number, number] = [24, 0, 4]

// Chemins naturels reliant le portail Nord aux deux zones de défis et à l'étang Sud
export const EARTH_PATHS: ReadonlyArray<ReadonlyArray<readonly [number, number]>> = [
  [
    [0, -22],
    [0, -10],
    [-12, -2],
    [-24, 4],
  ],
  [
    [0, -10],
    [12, -2],
    [24, 4],
  ],
  [
    [0, -10],
    [0, 18],
    [0, 34],
  ],
]

export const EARTH_POND_CENTER: readonly [number, number] = [0, 46]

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
  // Bordures Ouest et Est bien éloignées des défis (x ≈ ±41..±46)
  for (let z = -22; z <= 64; z += 4.2) {
    for (const side of [-1, 1]) {
      trees.push({
        x: side * (41.2 + random() * 4.5),
        z: z + random() * 1.4,
        scale: 0.95 + random() * 0.75,
        conifer: random() > 0.4,
        rotation: random() * Math.PI * 2,
      })
    }
  }
  // Bordure Sud (z ≈ 62..67)
  for (let x = -38; x <= 38; x += 4.4) {
    trees.push({
      x: x + random() * 1.2,
      z: 63.5 + random() * 3.5,
      scale: 0.95 + random() * 0.7,
      conifer: random() > 0.42,
      rotation: random() * Math.PI * 2,
    })
  }
  // Quelques bosquets décoratifs très espacés autour de l'étang Sud (hors des zones de jeu)
  for (const [bx, bz] of [
    [-12, 42],
    [12, 42],
    [-14, 52],
    [14, 52],
    [0, -25.5],
    [-18, -22],
    [18, -22],
    [-32, -18],
    [32, -18],
  ]) {
    trees.push({
      x: bx,
      z: bz,
      scale: 1.05 + random() * 0.45,
      conifer: random() > 0.45,
      rotation: random() * Math.PI * 2,
    })
  }
  return trees
}

export const EARTH_TREES = createTrees()

export const EARTH_COLLIDERS: readonly AABBCollider[] = [
  // Arbres périphériques et bosquets
  ...EARTH_TREES.map(({ x, z, scale }) => ({
    minX: x - 0.28 * scale,
    maxX: x + 0.28 * scale,
    minZ: z - 0.28 * scale,
    maxZ: z + 0.28 * scale,
  })),
  // Pancarte d'accueil Terre (non traversable)
  rotatedBoxAABB(EARTH_SIGN_POS[0], EARTH_SIGN_POS[2], 2.35, 0.22, EARTH_SIGN_ROT_Y),
  // Pancartes latérales Collecte d'Orbes et Stand de Tir (non traversables)
  rotatedBoxAABB(EARTH_COLLECTE_ORIGIN[0] - 7.6, EARTH_COLLECTE_ORIGIN[2] + 0.2, 2.2, 0.22, Math.PI - 0.32),
  rotatedBoxAABB(EARTH_TIR_ORIGIN[0] + 7.6, EARTH_TIR_ORIGIN[2] + 0.2, 2.2, 0.22, Math.PI + 0.32),
  // Étang naturel au Sud (centre 0, 46)
  { minX: -4.8, maxX: 4.8, minZ: 42.2, maxZ: 49.8 },
  { minX: -3.5, maxX: 3.5, minZ: 41.2, maxZ: 50.8 },
  // Murets bas de couverture du défi Collecte d'Orbes (Ouest : origin -24, 0, 4)
  ...COLLECTE_COVER_WALLS.map((w) => ({
    minX: EARTH_COLLECTE_ORIGIN[0] + w.x - w.w * 0.5,
    maxX: EARTH_COLLECTE_ORIGIN[0] + w.x + w.w * 0.5,
    minZ: EARTH_COLLECTE_ORIGIN[2] + w.z - w.d * 0.5,
    maxZ: EARTH_COLLECTE_ORIGIN[2] + w.z + w.d * 0.5,
  })),
  // Barrière basse du pas de tir (Est : origin +24, 0, 4) — empêche d'entrer sur les cibles
  {
    minX: EARTH_TIR_ORIGIN[0] - 9.6,
    maxX: EARTH_TIR_ORIGIN[0] + 9.6,
    minZ: EARTH_TIR_ORIGIN[2] + 3.25,
    maxZ: EARTH_TIR_ORIGIN[2] + 3.85,
  },
  // Séparateurs latéraux du pas de tir
  {
    minX: EARTH_TIR_ORIGIN[0] - 5.4,
    maxX: EARTH_TIR_ORIGIN[0] - 4.9,
    minZ: EARTH_TIR_ORIGIN[2] + 1.8,
    maxZ: EARTH_TIR_ORIGIN[2] + 3.4,
  },
  {
    minX: EARTH_TIR_ORIGIN[0] + 4.9,
    maxX: EARTH_TIR_ORIGIN[0] + 5.4,
    minZ: EARTH_TIR_ORIGIN[2] + 1.8,
    maxZ: EARTH_TIR_ORIGIN[2] + 3.4,
  },
]
