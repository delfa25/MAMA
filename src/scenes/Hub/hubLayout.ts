// Source unique de vérité pour l'enceinte du Hub, les collisions AABB et les places assises

export interface RoomBounds {
  minX: number
  maxX: number
  minZ: number
  maxZ: number
}

export interface AABBCollider {
  minX: number
  maxX: number
  minZ: number
  maxZ: number
}

export interface SeatSpot {
  id: string
  furnitureId: string
  x: number
  y: number
  z: number
  yaw: number
  exitX: number
  exitZ: number
  label: string
}

export interface FurniturePlacement {
  id: string
  kind: 'sofa' | 'armchair'
  position: [number, number, number]
  rotationY: number
  label: string
}

export const PLAYER_COLLISION_RADIUS = 0.42

// Grande salle fermée : 56 × 42 unités (murs à x = ±28, z = -14 et z = +28)
export const HUB_WALL_X = 28
export const HUB_WALL_NORTH_Z = -14
export const HUB_WALL_SOUTH_Z = 28
export const HUB_WALL_HEIGHT = 6.2
export const HUB_CENTER_Z = (HUB_WALL_NORTH_Z + HUB_WALL_SOUTH_Z) * 0.5 // +7.0

export const HUB_ROOM_BOUNDS: RoomBounds = {
  minX: -HUB_WALL_X + 0.4,
  maxX: HUB_WALL_X - 0.4,
  minZ: HUB_WALL_NORTH_Z + 0.4,
  maxZ: HUB_WALL_SOUTH_Z - 0.4,
}

export const HUB_CAMERA_BOUNDS: RoomBounds = {
  minX: -HUB_WALL_X + 0.9,
  maxX: HUB_WALL_X - 0.9,
  minZ: HUB_WALL_NORTH_Z + 0.9,
  maxZ: HUB_WALL_SOUTH_Z - 0.9,
}

// 3 portails répartis équitablement sur la façade Nord entre les 2 colonnades
export const HUB_PORTAL_SHOP_POS: [number, number, number] = [16, 0, -9.0]
export const HUB_PORTAL_COLLECTE_POS: [number, number, number] = [0, 0, -9.0]
export const HUB_PORTAL_TIR_POS: [number, number, number] = [6.6, 0, -9.0]
export const HUB_PORTAL_TERRE_POS: [number, number, number] = [0, 0, -9.0]

// Tableau de classement au centre géométrique exact des murs (x = 0, z = 7.0)
export const HUB_LEADERBOARD_POS: [number, number, number] = [0, 2.15, HUB_CENTER_Z]

// Colonnades symétriques espacées équitablement sur la longueur (pas exact de 8.4 m)
export const HUB_PILLAR_XS: readonly number[] = [-10.8, 10.8]
export const HUB_PILLAR_ZS: readonly number[] = [-5.6, 2.8, 11.2, 19.6]

export const HUB_PILLAR_POSITIONS: ReadonlyArray<readonly [number, number, number]> =
  HUB_PILLAR_XS.flatMap((x) => HUB_PILLAR_ZS.map((z): readonly [number, number, number] => [x, 0, z]))

// Deux salons parfaitement symétriques centrés en z = 7.0 aux deux extrêmes sur la largeur
export const HUB_LOUNGE_WEST_CENTER: readonly [number, number, number] = [-19.0, 0, HUB_CENTER_Z]
export const HUB_LOUNGE_EAST_CENTER: readonly [number, number, number] = [19.0, 0, HUB_CENTER_Z]
export const HUB_LOUNGE_CENTERS: ReadonlyArray<readonly [number, number, number]> = [
  HUB_LOUNGE_WEST_CENTER,
  HUB_LOUNGE_EAST_CENTER,
]

const CHAIR_ANGLE_NORTH = Math.atan2(3.4, 2.1)
const CHAIR_ANGLE_SOUTH = Math.atan2(3.4, -2.1)

export const HUB_FURNITURE: readonly FurniturePlacement[] = [
  // === SALON OUEST (centré sur x = -19.0, z = 7.0) ===
  {
    id: 'west_sofa_north',
    kind: 'sofa',
    position: [-19.0, 0, 3.3],
    rotationY: 0,
    label: 'Canapé Ouest',
  },
  {
    id: 'west_sofa_south',
    kind: 'sofa',
    position: [-19.0, 0, 10.7],
    rotationY: Math.PI,
    label: 'Canapé Ouest',
  },
  {
    id: 'west_sofa_outer',
    kind: 'sofa',
    position: [-22.7, 0, HUB_CENTER_Z],
    rotationY: Math.PI * 0.5,
    label: 'Canapé Ouest',
  },
  {
    id: 'west_chair_nw',
    kind: 'armchair',
    position: [-15.6, 0, 4.9],
    rotationY: -CHAIR_ANGLE_NORTH,
    label: 'Fauteuil Ouest',
  },
  {
    id: 'west_chair_sw',
    kind: 'armchair',
    position: [-15.6, 0, 9.1],
    rotationY: -CHAIR_ANGLE_SOUTH,
    label: 'Fauteuil Ouest',
  },

  // === SALON EST (miroir exact centré sur x = +19.0, z = 7.0) ===
  {
    id: 'east_sofa_north',
    kind: 'sofa',
    position: [19.0, 0, 3.3],
    rotationY: 0,
    label: 'Canapé Est',
  },
  {
    id: 'east_sofa_south',
    kind: 'sofa',
    position: [19.0, 0, 10.7],
    rotationY: Math.PI,
    label: 'Canapé Est',
  },
  {
    id: 'east_sofa_outer',
    kind: 'sofa',
    position: [22.7, 0, HUB_CENTER_Z],
    rotationY: -Math.PI * 0.5,
    label: 'Canapé Est',
  },
  {
    id: 'east_chair_ne',
    kind: 'armchair',
    position: [15.6, 0, 4.9],
    rotationY: CHAIR_ANGLE_NORTH,
    label: 'Fauteuil Est',
  },
  {
    id: 'east_chair_se',
    kind: 'armchair',
    position: [15.6, 0, 9.1],
    rotationY: CHAIR_ANGLE_SOUTH,
    label: 'Fauteuil Est',
  },
]

export const HUB_PLANT_POSITIONS: ReadonlyArray<readonly [number, number, number]> = [
  // Salon Ouest (4 coins symétriques)
  [-24.2, 0, 1.4],
  [-24.2, 0, 12.6],
  [-13.8, 0, 1.4],
  [-13.8, 0, 12.6],
  // Salon Est (4 coins symétriques)
  [24.2, 0, 1.4],
  [24.2, 0, 12.6],
  [13.8, 0, 1.4],
  [13.8, 0, 12.6],
]

export const HUB_LAMP_POSITIONS: ReadonlyArray<readonly [number, number, number]> = [
  [-23.6, 0, 3.2],
  [-23.6, 0, 10.8],
  [23.6, 0, 3.2],
  [23.6, 0, 10.8],
]

function localToWorld(
  originX: number,
  originZ: number,
  rotationY: number,
  lx: number,
  lz: number,
): [number, number] {
  const c = Math.cos(rotationY)
  const s = Math.sin(rotationY)
  return [originX + lx * c + lz * s, originZ - lx * s + lz * c]
}

// Génère automatiquement les points de siège alignés sur chaque canapé/fauteuil
export const HUB_SEATS: readonly SeatSpot[] = HUB_FURNITURE.flatMap((item): SeatSpot[] => {
  const [ox, , oz] = item.position
  if (item.kind === 'sofa') {
    return [-0.48, 0.48].map((lx, idx) => {
      const [x, z] = localToWorld(ox, oz, item.rotationY, lx, 0.12)
      const [exitX, exitZ] = localToWorld(ox, oz, item.rotationY, lx, 1.02)
      return {
        id: `${item.id}_${idx}`,
        furnitureId: item.id,
        x,
        y: 0,
        z,
        yaw: item.rotationY,
        exitX,
        exitZ,
        label: item.label,
      }
    })
  }
  const [x, z] = localToWorld(ox, oz, item.rotationY, 0, 0.1)
  const [exitX, exitZ] = localToWorld(ox, oz, item.rotationY, 0, 0.96)
  return [
    {
      id: `${item.id}_0`,
      furnitureId: item.id,
      x,
      y: 0,
      z,
      yaw: item.rotationY,
      exitX,
      exitZ,
      label: item.label,
    },
  ]
})

function buildRotatedBoxAABB(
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
  return {
    minX: cx - rx,
    maxX: cx + rx,
    minZ: cz - rz,
    maxZ: cz + rz,
  }
}

export const HUB_COLLIDERS: readonly AABBCollider[] = [
  // Socle central du tableau de classement (centre géométrique exact des murs : x=0, z=7)
  { minX: -1.35, maxX: 1.35, minZ: HUB_CENTER_Z - 0.32, maxZ: HUB_CENTER_Z + 0.32 },
  // Colonnades symétriques (socle 0.62 × 0.62)
  ...HUB_PILLAR_POSITIONS.map(([px, , pz]): AABBCollider => ({
    minX: px - 0.34,
    maxX: px + 0.34,
    minZ: pz - 0.34,
    maxZ: pz + 0.34,
  })),
  // Canapés et fauteuils des deux salons
  ...HUB_FURNITURE.map((item) => {
    if (item.kind === 'sofa') {
      return buildRotatedBoxAABB(item.position[0], item.position[2], 1.06, 0.44, item.rotationY)
    }
    return buildRotatedBoxAABB(item.position[0], item.position[2], 0.48, 0.42, item.rotationY)
  }),
  // Tables basses des deux salons
  ...HUB_LOUNGE_CENTERS.map(([cx, , cz]): AABBCollider => ({
    minX: cx - 1.08,
    maxX: cx + 1.08,
    minZ: cz - 1.08,
    maxZ: cz + 1.08,
  })),
  // Plantes en pot
  ...HUB_PLANT_POSITIONS.map(([px, , pz]): AABBCollider => ({
    minX: px - 0.35,
    maxX: px + 0.35,
    minZ: pz - 0.35,
    maxZ: pz + 0.35,
  })),
]

// Résolution légère cercle-contre-AABB (zéro allocation, appelée dans useFrame)
export function resolveHorizontalCollisions(
  x: number,
  z: number,
  radius: number,
  bounds: RoomBounds,
  colliders?: readonly AABBCollider[],
): [number, number] {
  let rx = Math.max(bounds.minX + radius, Math.min(bounds.maxX - radius, x))
  let rz = Math.max(bounds.minZ + radius, Math.min(bounds.maxZ - radius, z))

  if (!colliders || colliders.length === 0) {
    return [rx, rz]
  }

  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < colliders.length; i++) {
      const box = colliders[i]
      const closestX = Math.max(box.minX, Math.min(box.maxX, rx))
      const closestZ = Math.max(box.minZ, Math.min(box.maxZ, rz))
      const dx = rx - closestX
      const dz = rz - closestZ
      const distSq = dx * dx + dz * dz

      if (distSq >= radius * radius) continue

      if (distSq > 1e-6) {
        const dist = Math.sqrt(distSq)
        const push = radius - dist
        rx += (dx / dist) * push
        rz += (dz / dist) * push
      } else {
        const left = rx - box.minX
        const right = box.maxX - rx
        const top = rz - box.minZ
        const bottom = box.maxZ - rz
        const minPen = Math.min(left, right, top, bottom)
        if (minPen === left) rx = box.minX - radius
        else if (minPen === right) rx = box.maxX + radius
        else if (minPen === top) rz = box.minZ - radius
        else rz = box.maxZ + radius
      }
    }

    rx = Math.max(bounds.minX + radius, Math.min(bounds.maxX - radius, rx))
    rz = Math.max(bounds.minZ + radius, Math.min(bounds.maxZ - radius, rz))
  }

  return [rx, rz]
}

export function findNearestAvailableSeat(
  x: number,
  z: number,
  seats: readonly SeatSpot[],
  occupiedSeatIds: ReadonlySet<string>,
  maxDistance: number,
  furnitureId?: string,
): SeatSpot | null {
  let best: SeatSpot | null = null
  let bestDistSq = maxDistance * maxDistance

  for (let i = 0; i < seats.length; i++) {
    const seat = seats[i]
    if (furnitureId && seat.furnitureId !== furnitureId) continue
    if (occupiedSeatIds.has(seat.id)) continue
    const dx = seat.x - x
    const dz = seat.z - z
    const dSq = dx * dx + dz * dz
    if (dSq < bestDistSq) {
      bestDistSq = dSq
      best = seat
    }
  }

  return best
}
