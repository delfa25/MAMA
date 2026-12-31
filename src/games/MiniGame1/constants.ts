import type { AABBCollider, RoomBounds } from '../../scenes/Hub/hubLayout'

export type MiniGame1Phase = 'ready' | 'playing' | 'won' | 'lost'

export interface MiniGame1HudState {
  phase: MiniGame1Phase
  collected: number
  total: number
  wave: 1 | 2
  combo: number
  maxCombo: number
  timeLeft: number
  lastRunTime: number | null
  bestTime: number | null
  isNewRecord: boolean
}

export const ROUND_DURATION_SEC = 35
export const COLLECT_RADIUS = 1.2
export const COLLECT_RADIUS_SQ = COLLECT_RADIUS * COLLECT_RADIUS
export const COMBO_WINDOW_SEC = 3.2

export const START_PAD_POS: [number, number, number] = [0, 0.02, 1.8]
export const START_PAD_RADIUS = 1.35
export const START_PAD_RADIUS_SQ = START_PAD_RADIUS * START_PAD_RADIUS

export const MINIGAME1_RETURN_PORTAL_POS: [number, number, number] = [0, 0, -6]

// Enceinte aérée du Salon Collecte d'Orbes (22 × 28 unités)
export const COLLECTE_ROOM_BOUNDS: RoomBounds = {
  minX: -10.4,
  maxX: 10.4,
  minZ: -7.6,
  maxZ: 19.6,
}

export const COLLECTE_CAMERA_BOUNDS: RoomBounds = {
  minX: -10.0,
  maxX: 10.0,
  minZ: -7.2,
  maxZ: 19.2,
}

// Murets bas de couverture qui structurent les trajectoires de course
export interface CoverWallDef {
  x: number
  z: number
  w: number
  d: number
}

export const COLLECTE_COVER_WALLS: readonly CoverWallDef[] = [
  { x: -4.2, z: 6.2, w: 3.0, d: 0.55 },
  { x: 4.2, z: 6.2, w: 3.0, d: 0.55 },
  { x: 0, z: 10.8, w: 3.6, d: 0.55 },
  { x: -5.8, z: 13.8, w: 2.6, d: 0.55 },
  { x: 5.8, z: 13.8, w: 2.6, d: 0.55 },
]

export const COLLECTE_COLLIDERS: readonly AABBCollider[] = COLLECTE_COVER_WALLS.map((w) => ({
  minX: w.x - w.w * 0.5,
  maxX: w.x + w.w * 0.5,
  minZ: w.z - w.d * 0.5,
  maxZ: w.z + w.d * 0.5,
}))

// 12 orbes en 2 vagues progressives (6 orbes / vague) contournant les murets bas
export const ORB_POSITIONS: ReadonlyArray<readonly [number, number, number]> = [
  // Vague 1 (cyan) : pistes proches & couloirs latéraux
  [0, 1.15, 4.4],
  [-4.2, 1.15, 4.6],
  [4.2, 1.15, 4.6],
  [-7.2, 1.15, 8.6],
  [7.2, 1.15, 8.6],
  [0, 1.15, 8.8],
  // Vague 2 (or / cyan) : zone arrière rapide
  [-3.2, 1.15, 11.4],
  [3.2, 1.15, 11.4],
  [-7.8, 1.15, 15.6],
  [7.8, 1.15, 15.6],
  [-2.6, 1.15, 17.2],
  [2.6, 1.15, 17.2],
]

export const WAVE_1_COUNT = 6
export const TOTAL_ORBS = ORB_POSITIONS.length

const BEST_TIME_STORAGE_KEY = 'mama_collecte_best_time'
const LEGACY_BEST_TIME_KEY = 'oasis_collecte_best_time'
const LEGACY_MG1_BEST_TIME_KEY = 'oasis_minigame1_best_time'

export function loadBestTime(): number | null {
  try {
    const raw =
      window.localStorage.getItem(BEST_TIME_STORAGE_KEY) ??
      window.localStorage.getItem(LEGACY_BEST_TIME_KEY) ??
      window.localStorage.getItem(LEGACY_MG1_BEST_TIME_KEY)
    if (raw === null) return null
    const parsed = Number.parseFloat(raw)
    return Number.isFinite(parsed) && parsed > 0 ? parsed : null
  } catch {
    return null
  }
}

export function saveBestTime(seconds: number): void {
  try {
    window.localStorage.setItem(BEST_TIME_STORAGE_KEY, seconds.toFixed(2))
  } catch {
    // Stockage indisponible
  }
}

export function createInitialHudState(bestTime: number | null = loadBestTime()): MiniGame1HudState {
  return {
    phase: 'ready',
    collected: 0,
    total: TOTAL_ORBS,
    wave: 1,
    combo: 0,
    maxCombo: 0,
    timeLeft: ROUND_DURATION_SEC,
    lastRunTime: null,
    bestTime,
    isNewRecord: false,
  }
}
