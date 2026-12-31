import type { AABBCollider, RoomBounds } from '../Hub/hubLayout'

// Grande boutique showroom agrandie (38 × 30 unités) avec allées larges entre chaque catégorie
export const SHOP_ROOM_BOUNDS: RoomBounds = {
  minX: -18.0,
  maxX: 18.0,
  minZ: -7.8,
  maxZ: 20.6,
}

export const SHOP_CAMERA_BOUNDS: RoomBounds = {
  minX: -17.6,
  maxX: 17.6,
  minZ: -7.5,
  maxZ: 20.2,
}

export const SHOP_COLLIDERS: readonly AABBCollider[] = [
  // Comptoir d'accueil
  { minX: -6.8, maxX: -3.6, minZ: -5.2, maxZ: -3.2 },
]
