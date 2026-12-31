export type GameId = 'collecte' | 'tir'

export interface LeaderboardEntry {
  nickname: string
  value: number
  updatedAt: number
}

export interface LeaderboardState {
  collecte: LeaderboardEntry[] // Temps en secondes (plus bas = meilleur)
  tir: LeaderboardEntry[] // Score points (plus haut = meilleur)
}

export const LEADERBOARD_LIMIT = 5
const STORAGE_KEY = 'mama_leaderboard_v1'
const LEGACY_STORAGE_KEY_V2 = 'oasis_leaderboard_v2'
const LEGACY_STORAGE_KEY_V1 = 'oasis_leaderboard_v1'

export function createEmptyLeaderboards(): LeaderboardState {
  return {
    collecte: [],
    tir: [],
  }
}

function isValidEntry(value: unknown): value is LeaderboardEntry {
  if (!value || typeof value !== 'object') return false
  const e = value as Record<string, unknown>
  return (
    typeof e.nickname === 'string' &&
    e.nickname.trim().length > 0 &&
    typeof e.value === 'number' &&
    Number.isFinite(e.value) &&
    e.value > 0
  )
}

function sortAndLimit(game: GameId, entries: LeaderboardEntry[]): LeaderboardEntry[] {
  const bestByName = new Map<string, LeaderboardEntry>()
  for (const raw of entries) {
    const cleanName = raw.nickname.trim().slice(0, 20) || 'Voyageur'
    const key = cleanName.toLowerCase()
    const existing = bestByName.get(key)
    const isBetter =
      !existing ||
      (game === 'collecte' ? raw.value < existing.value : raw.value > existing.value)
    if (isBetter) {
      bestByName.set(key, {
        nickname: cleanName,
        value: Number(raw.value.toFixed(game === 'collecte' ? 2 : 0)),
        updatedAt: typeof raw.updatedAt === 'number' ? raw.updatedAt : Date.now(),
      })
    }
  }

  const list = Array.from(bestByName.values())
  list.sort((a, b) => (game === 'collecte' ? a.value - b.value : b.value - a.value))
  return list.slice(0, LEADERBOARD_LIMIT)
}

export function normalizeLeaderboardPayload(raw: unknown): LeaderboardState {
  const empty = createEmptyLeaderboards()
  if (!raw || typeof raw !== 'object') return empty
  const obj = raw as Record<string, unknown>
  // Migration douce depuis l'ancien format minigame1 / minigame2
  const rawCollecte = Array.isArray(obj.collecte)
    ? obj.collecte
    : Array.isArray(obj.minigame1)
      ? obj.minigame1
      : []
  const rawTir = Array.isArray(obj.tir)
    ? obj.tir
    : Array.isArray(obj.minigame2)
      ? obj.minigame2
      : []
  return {
    collecte: sortAndLimit('collecte', rawCollecte.filter(isValidEntry)),
    tir: sortAndLimit('tir', rawTir.filter(isValidEntry)),
  }
}

export function loadLocalLeaderboards(): LeaderboardState {
  try {
    const raw =
      window.localStorage.getItem(STORAGE_KEY) ??
      window.localStorage.getItem(LEGACY_STORAGE_KEY_V2) ??
      window.localStorage.getItem(LEGACY_STORAGE_KEY_V1)
    if (!raw) return createEmptyLeaderboards()
    return normalizeLeaderboardPayload(JSON.parse(raw))
  } catch {
    return createEmptyLeaderboards()
  }
}

function saveLocalLeaderboards(state: LeaderboardState): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
  } catch {
    // Stockage indisponible
  }
}

export function recordLocalScore(
  current: LeaderboardState,
  game: GameId,
  nickname: string,
  value: number,
): LeaderboardState {
  if (!Number.isFinite(value) || value <= 0) return current
  const nextEntry: LeaderboardEntry = {
    nickname: nickname.trim().slice(0, 20) || 'Voyageur',
    value,
    updatedAt: Date.now(),
  }
  const next: LeaderboardState = {
    collecte:
      game === 'collecte'
        ? sortAndLimit('collecte', [...current.collecte, nextEntry])
        : current.collecte,
    tir: game === 'tir' ? sortAndLimit('tir', [...current.tir, nextEntry]) : current.tir,
  }
  saveLocalLeaderboards(next)
  return next
}

export function mergeLeaderboards(local: LeaderboardState, remote: LeaderboardState): LeaderboardState {
  return {
    collecte: sortAndLimit('collecte', [...local.collecte, ...remote.collecte]),
    tir: sortAndLimit('tir', [...local.tir, ...remote.tir]),
  }
}
