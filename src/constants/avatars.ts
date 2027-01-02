export type AvatarId =
  | 'mama_self'
  | 'mama_anime'
  | 'mama_body'
  | 'elf_male'
  | 'elf_female'
  | 'orc_male'
  | 'orc_female'
  | 'imp'
  | 'puglin'

export interface AvatarDefinition {
  id: AvatarId
  label: string
  labelHeight: number
}

export const DEFAULT_AVATAR_ID: AvatarId = 'elf_male'

export const AVATAR_CATALOG: readonly AvatarDefinition[] = [
  { id: 'mama_self', label: 'MAMA (Moi)', labelHeight: 2.08 },
  { id: 'mama_anime', label: 'MAMA Street', labelHeight: 2.08 },
  { id: 'mama_body', label: 'MAMA Athlète', labelHeight: 2.08 },
  { id: 'elf_male', label: 'Elfe H', labelHeight: 2.15 },
  { id: 'elf_female', label: 'Elfe F', labelHeight: 2.08 },
  { id: 'orc_male', label: 'Orc H', labelHeight: 2.12 },
  { id: 'orc_female', label: 'Orc F', labelHeight: 2.02 },
  { id: 'imp', label: 'Diablotin', labelHeight: 1.95 },
  { id: 'puglin', label: 'Puglin', labelHeight: 1.25 },
] as const

const AVATAR_ID_SET = new Set<string>(AVATAR_CATALOG.map((a) => a.id))
const AVATAR_STORAGE_KEY = 'mama_player_avatar'
const LEGACY_AVATAR_STORAGE_KEY = 'oasis_player_avatar'

export function isAvatarId(value: unknown): value is AvatarId {
  return typeof value === 'string' && AVATAR_ID_SET.has(value)
}

export function normalizeAvatarId(value: unknown): AvatarId {
  return isAvatarId(value) ? value : DEFAULT_AVATAR_ID
}

export function getAvatarDef(id: AvatarId | string | undefined): AvatarDefinition {
  const normalized = normalizeAvatarId(id)
  return AVATAR_CATALOG.find((a) => a.id === normalized) ?? AVATAR_CATALOG[0]
}

export function loadAvatarId(): AvatarId {
  try {
    const raw =
      window.localStorage.getItem(AVATAR_STORAGE_KEY) ??
      window.localStorage.getItem(LEGACY_AVATAR_STORAGE_KEY)
    if (raw) return normalizeAvatarId(raw)
  } catch {
    // Stockage indisponible
  }
  return DEFAULT_AVATAR_ID
}

export function saveAvatarId(id: AvatarId): AvatarId {
  const clean = normalizeAvatarId(id)
  try {
    window.localStorage.setItem(AVATAR_STORAGE_KEY, clean)
  } catch {
    // Stockage indisponible
  }
  return clean
}
