import type { AABBCollider, RoomBounds } from '../../scenes/Hub/hubLayout'

export type MiniGame2Phase = 'ready' | 'playing' | 'won' | 'lost'

export interface TargetSlotDef {
  x: number
  y: number
  z: number
  lane: 0 | 1 | 2 // 0 = proche, 1 = intermédiaire, 2 = éloigné
  moveAmp: number
  moveSpeed: number
  radius: number
  isMoving: boolean
  isFar: boolean
}

export interface MiniGame2HudState {
  phase: MiniGame2Phase
  hits: number
  shots: number
  accuracy: number
  total: number
  score: number
  combo: number
  maxCombo: number
  timeLeft: number
  bestScore: number | null
  isNewRecord: boolean
}

export const MG2_DURATION_SEC = 35
export const MG2_COMBO_WINDOW_SEC = 2.8
export const MG2_BASE_POINTS = 100

export const MG2_START_PAD_POS: [number, number, number] = [0, 0.02, 1.4]
export const MG2_START_PAD_RADIUS = 1.35
export const MG2_START_PAD_RADIUS_SQ = MG2_START_PAD_RADIUS * MG2_START_PAD_RADIUS

export const MINIGAME2_RETURN_PORTAL_POS: [number, number, number] = [0, 0, -6]

// Enceinte du Stand de Tir (20 × 28) ; le joueur reste derrière le comptoir de tir (z <= 3.1)
export const TIR_ROOM_BOUNDS: RoomBounds = {
  minX: -9.2,
  maxX: 9.2,
  minZ: -7.5,
  maxZ: 3.0,
}

export const TIR_CAMERA_BOUNDS: RoomBounds = {
  minX: -9.2,
  maxX: 9.2,
  minZ: -7.5,
  maxZ: 18.0,
}

// Séparateurs latéraux du pas de tir
export const TIR_COLLIDERS: readonly AABBCollider[] = [
  { minX: -5.4, maxX: -4.9, minZ: 1.8, maxZ: 3.4 },
  { minX: 4.9, maxX: 5.4, minZ: 1.8, maxZ: 3.4 },
]

// 12 cibles réparties sur 3 profondeurs / vitesses
export const TARGET_SLOTS: readonly TargetSlotDef[] = [
  // Ligne 1 : proche (statiques / lentes)
  { x: -5.2, y: 1.8, z: 7.4, lane: 0, moveAmp: 0, moveSpeed: 0, radius: 0.62, isMoving: false, isFar: false },
  { x: -1.8, y: 2.3, z: 7.6, lane: 0, moveAmp: 0.35, moveSpeed: 0.9, radius: 0.6, isMoving: true, isFar: false },
  { x: 1.8, y: 2.3, z: 7.6, lane: 0, moveAmp: 0.35, moveSpeed: 0.9, radius: 0.6, isMoving: true, isFar: false },
  { x: 5.2, y: 1.8, z: 7.4, lane: 0, moveAmp: 0, moveSpeed: 0, radius: 0.62, isMoving: false, isFar: false },
  // Ligne 2 : intermédiaire (mobiles)
  { x: -6.4, y: 2.4, z: 12.0, lane: 1, moveAmp: 0.9, moveSpeed: 1.3, radius: 0.62, isMoving: true, isFar: false },
  { x: -2.2, y: 1.65, z: 12.2, lane: 1, moveAmp: 1.0, moveSpeed: 1.5, radius: 0.6, isMoving: true, isFar: false },
  { x: 2.2, y: 2.65, z: 12.2, lane: 1, moveAmp: 1.0, moveSpeed: 1.5, radius: 0.6, isMoving: true, isFar: false },
  { x: 6.4, y: 2.4, z: 12.0, lane: 1, moveAmp: 0.9, moveSpeed: 1.3, radius: 0.62, isMoving: true, isFar: false },
  // Ligne 3 : éloignée (précision + bonus loin/mobile)
  { x: -5.4, y: 2.6, z: 16.4, lane: 2, moveAmp: 1.25, moveSpeed: 1.75, radius: 0.62, isMoving: true, isFar: true },
  { x: -1.8, y: 1.9, z: 16.8, lane: 2, moveAmp: 0.45, moveSpeed: 1.2, radius: 0.58, isMoving: true, isFar: true },
  { x: 1.8, y: 2.8, z: 16.8, lane: 2, moveAmp: 0.45, moveSpeed: 1.2, radius: 0.58, isMoving: true, isFar: true },
  { x: 5.4, y: 2.1, z: 16.4, lane: 2, moveAmp: 1.25, moveSpeed: 1.75, radius: 0.62, isMoving: true, isFar: true },
]

export const TOTAL_TARGETS = TARGET_SLOTS.length

const BEST_SCORE_STORAGE_KEY = 'mama_tir_best_score'
const LEGACY_BEST_SCORE_KEY = 'oasis_tir_best_score'
const LEGACY_MG2_BEST_SCORE_KEY = 'oasis_minigame2_best_score'

export function loadMg2BestScore(): number | null {
  try {
    const raw =
      window.localStorage.getItem(BEST_SCORE_STORAGE_KEY) ??
      window.localStorage.getItem(LEGACY_BEST_SCORE_KEY) ??
      window.localStorage.getItem(LEGACY_MG2_BEST_SCORE_KEY)
    if (raw === null) return null
    const parsed = Number.parseInt(raw, 10)
    return Number.isFinite(parsed) && parsed > 0 ? parsed : null
  } catch {
    return null
  }
}

export function saveMg2BestScore(score: number): void {
  try {
    window.localStorage.setItem(BEST_SCORE_STORAGE_KEY, String(Math.round(score)))
  } catch {
    // Stockage indisponible
  }
}

export function createInitialMg2HudState(bestScore: number | null = loadMg2BestScore()): MiniGame2HudState {
  return {
    phase: 'ready',
    hits: 0,
    shots: 0,
    accuracy: 100,
    total: TOTAL_TARGETS,
    score: 0,
    combo: 0,
    maxCombo: 0,
    timeLeft: MG2_DURATION_SEC,
    bestScore,
    isNewRecord: false,
  }
}
