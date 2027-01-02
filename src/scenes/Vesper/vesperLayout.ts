import type { AABBCollider, RoomBounds } from '../Hub/hubLayout'

// Planète de guerre Vesper — très vaste champ de bataille (224 × 224 m)
export const VESPER_BOUNDS: RoomBounds = { minX: -112, maxX: 112, minZ: -112, maxZ: 112 }
export const VESPER_CAMERA_BOUNDS: RoomBounds = { minX: -115, maxX: 115, minZ: -115, maxZ: 115 }
export const VESPER_RETURN_PORTAL: [number, number, number] = [0, 0, -96]
export const VESPER_SPAWN_POS: [number, number, number] = [0, 0, -88]
export const VESPER_SIGN_POS: [number, number, number] = [-7.8, 0, -86.2]
export const VESPER_SIGN_ROT_Y = 0.25

// 8 points de réapparition tactiques éloignés les uns des autres (utilisés après 1ère / 2e mort)
export const VESPER_RESPAWN_POINTS: ReadonlyArray<readonly [number, number]> = [
  [-68, -64],
  [68, -62],
  [-82, 8],
  [82, 10],
  [-64, 72],
  [66, 70],
  [0, 84],
  [-18, -38],
]

// Relief continu multi-échelles partagé entre terrain 3D, joueurs, caméra, structures et pièces Delix
export function getVesperHeight(x: number, z: number): number {
  const dxSpawn = x
  const dzSpawn = z + 92
  const spawnDistSq = dxSpawn * dxSpawn + dzSpawn * dzSpawn
  // Plateau d'extraction dégagé au Nord (portail retour)
  const spawnFlatten = Math.min(1, Math.max(0, (Math.sqrt(spawnDistSq) - 10) / 14))

  // Ondulations naturelles de collines & vallées
  const ridge1 = Math.sin(x * 0.038 + 0.4) * Math.cos(z * 0.034 - 0.2) * 4.4
  const ridge2 = Math.sin((x + z) * 0.055) * 1.9
  const detail = Math.cos(x * 0.11 - z * 0.09) * 0.65

  // Grand cratère central / zone d'affrontement
  const rCenter = Math.hypot(x, z - 8)
  const craterBowl = rCenter < 24 ? -Math.cos((rCenter / 24) * Math.PI * 0.5) * 2.8 : 0
  const craterRim = Math.exp(-Math.pow((rCenter - 26) / 6.5, 2)) * 2.4

  // Deux cratères secondaires (Est / Ouest)
  const rEast = Math.hypot(x - 52, z - 12)
  const rWest = Math.hypot(x + 54, z + 18)
  const sideCraters =
    (rEast < 14 ? -Math.cos((rEast / 14) * Math.PI * 0.5) * 1.7 : 0) +
    (rWest < 15 ? -Math.cos((rWest / 15) * Math.PI * 0.5) * 1.9 : 0)

  // Remparts montagneux naturels vers la bordure du champ de bataille
  const edgeDist = Math.max(Math.abs(x), Math.abs(z))
  const rimLift = edgeDist > 96 ? Math.pow((edgeDist - 96) / 22, 1.75) * 12.0 : 0

  return (ridge1 + ridge2 + detail + craterBowl + craterRim + sideCraters) * spawnFlatten + rimLift
}

export interface WarStructure {
  x: number
  z: number
  w: number
  h: number
  d: number
  yaw: number
}

export interface WarPoint {
  x: number
  z: number
  scale: number
  yaw: number
}

function makeRng(seedStart: number) {
  let seed = seedStart
  return () => {
    seed = (seed * 16807) % 2147483647
    return (seed - 1) / 2147483646
  }
}

function rotatedAABB(s: WarStructure): AABBCollider {
  const ac = Math.abs(Math.cos(s.yaw))
  const as = Math.abs(Math.sin(s.yaw))
  const rx = s.w * 0.5 * ac + s.d * 0.5 * as
  const rz = s.w * 0.5 * as + s.d * 0.5 * ac
  return { minX: s.x - rx, maxX: s.x + rx, minZ: s.z - rz, maxZ: s.z + rz }
}

// Bunkers / ruines en béton répartis sur les points stratégiques
export const VESPER_BUNKERS: readonly WarStructure[] = [
  { x: -34, z: -26, w: 9.5, h: 3.6, d: 3.2, yaw: 0.25 },
  { x: 36, z: -22, w: 9.5, h: 3.6, d: 3.2, yaw: -0.3 },
  { x: -46, z: 32, w: 10.5, h: 3.8, d: 3.4, yaw: 0.9 },
  { x: 48, z: 34, w: 10.5, h: 3.8, d: 3.4, yaw: -0.85 },
  { x: 0, z: 54, w: 12.0, h: 3.8, d: 3.4, yaw: 0 },
  { x: -66, z: -48, w: 8.5, h: 3.4, d: 3.0, yaw: 0.5 },
  { x: 68, z: -46, w: 8.5, h: 3.4, d: 3.0, yaw: -0.45 },
]

// Barricades béton (couverture rapide Warzone)
export const VESPER_BARRIERS: readonly WarStructure[] = (() => {
  const rng = makeRng(4411)
  const list: WarStructure[] = [
    // Ligne défensive du cratère central
    { x: -14, z: -8, w: 4.2, h: 1.35, d: 0.9, yaw: 0.3 },
    { x: 14, z: -6, w: 4.2, h: 1.35, d: 0.9, yaw: -0.28 },
    { x: -16, z: 22, w: 4.4, h: 1.35, d: 0.9, yaw: -0.4 },
    { x: 16, z: 24, w: 4.4, h: 1.35, d: 0.9, yaw: 0.38 },
    { x: 0, z: -18, w: 5.0, h: 1.3, d: 0.9, yaw: 0 },
    { x: 0, z: 30, w: 5.0, h: 1.3, d: 0.9, yaw: 0.08 },
  ]
  for (let i = 0; i < 24; i++) {
    const x = (rng() - 0.5) * 168
    const z = -72 + rng() * 156
    if (Math.hypot(x, z + 92) < 16) continue
    list.push({
      x,
      z,
      w: 3.4 + rng() * 1.6,
      h: 1.25 + rng() * 0.25,
      d: 0.85,
      yaw: rng() * Math.PI,
    })
  }
  return list
})()

// Caisses de ravitaillement militaires
export const VESPER_CRATES: readonly WarStructure[] = (() => {
  const rng = makeRng(8821)
  const list: WarStructure[] = []
  for (let i = 0; i < 26; i++) {
    const x = (rng() - 0.5) * 172
    const z = -74 + rng() * 160
    if (Math.hypot(x, z + 92) < 14) continue
    const s = 1.15 + rng() * 0.6
    list.push({ x, z, w: s * 1.2, h: s, d: s, yaw: rng() * Math.PI })
  }
  return list
})()

// Pylônes de guet / antennes en ruine
export const VESPER_TOWERS: readonly WarPoint[] = [
  { x: -24, z: -56, scale: 1.0, yaw: 0.2 },
  { x: 24, z: -54, scale: 1.0, yaw: -0.2 },
  { x: -72, z: -12, scale: 1.15, yaw: 0.6 },
  { x: 74, z: -8, scale: 1.15, yaw: -0.5 },
  { x: -58, z: 62, scale: 1.1, yaw: 0.8 },
  { x: 60, z: 64, scale: 1.1, yaw: -0.7 },
  { x: 0, z: 88, scale: 1.25, yaw: 0 },
  { x: -86, z: 42, scale: 1.0, yaw: 1.1 },
  { x: 86, z: 40, scale: 1.0, yaw: -1.0 },
]

// Barils / foyers incandescents (lueur de guerre ambre/rouge sans pointLight coûteuse)
export const VESPER_FIRES: readonly WarPoint[] = [
  { x: -12, z: 2, scale: 1.0, yaw: 0 },
  { x: 14, z: 12, scale: 1.1, yaw: 0 },
  { x: -34, z: -22, scale: 1.0, yaw: 0 },
  { x: 36, z: -18, scale: 1.0, yaw: 0 },
  { x: -48, z: 28, scale: 1.1, yaw: 0 },
  { x: 50, z: 30, scale: 1.0, yaw: 0 },
  { x: 0, z: 48, scale: 1.25, yaw: 0 },
  { x: -68, z: -44, scale: 1.0, yaw: 0 },
  { x: 70, z: -42, scale: 1.0, yaw: 0 },
  { x: 2, z: 8, scale: 1.2, yaw: 0 },
]

// Souches d'arbres calcinés + carcasses de débris
export const VESPER_STUMPS: readonly WarPoint[] = (() => {
  const rng = makeRng(9931)
  const list: WarPoint[] = []
  for (let i = 0; i < 42; i++) {
    const x = (rng() - 0.5) * 196
    const z = -88 + rng() * 184
    if (Math.hypot(x, z + 92) < 12) continue
    list.push({ x, z, scale: 0.75 + rng() * 1.1, yaw: rng() * Math.PI * 2 })
  }
  return list
})()

// Cratères d'obus visuels (disques sombres sans collision)
export const VESPER_CRATERS: readonly WarPoint[] = (() => {
  const rng = makeRng(7123)
  const list: WarPoint[] = [{ x: 0, z: 8, scale: 6.5, yaw: 0 }]
  for (let i = 0; i < 28; i++) {
    const x = (rng() - 0.5) * 180
    const z = -76 + rng() * 168
    if (Math.hypot(x, z + 92) < 14) continue
    list.push({ x, z, scale: 1.8 + rng() * 3.8, yaw: rng() * Math.PI * 2 })
  }
  return list
})()

export const VESPER_COLLIDERS: readonly AABBCollider[] = [
  ...VESPER_BUNKERS.map(rotatedAABB),
  ...VESPER_BARRIERS.map(rotatedAABB),
  ...VESPER_CRATES.map(rotatedAABB),
  ...VESPER_TOWERS.map((t) => ({
    minX: t.x - 1.1,
    maxX: t.x + 1.1,
    minZ: t.z - 1.1,
    maxZ: t.z + 1.1,
  })),
  rotatedAABB({ x: VESPER_SIGN_POS[0], z: VESPER_SIGN_POS[2], w: 5.4, h: 2.2, d: 0.45, yaw: VESPER_SIGN_ROT_Y }),
]
