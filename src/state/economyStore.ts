import {
  DEFAULT_OWNED_IDS,
  INITIAL_DELIX_BALANCE,
  getShopItem,
  isValidAccessoryId,
  isValidOutfitId,
  isValidWeaponId,
} from '../data/shopCatalog'
import { DEFAULT_AVATAR_ID, normalizeAvatarId, type AvatarId } from '../constants/avatars'

export interface EquippedItems {
  skinId: string
  outfitId: string
  weaponId: string
  accessoryId: string
}

export interface EconomyState {
  delix: number
  ownedIds: string[]
  equipped: EquippedItems
}

const STORAGE_KEY = 'mama_economy_v1'
const LEGACY_STORAGE_KEY = 'oasis_economy_v1'

export function createInitialEconomyState(fallbackAvatarId: AvatarId = DEFAULT_AVATAR_ID): EconomyState {
  const owned = [...DEFAULT_OWNED_IDS]
  const matchingSkinId = `skin_${normalizeAvatarId(fallbackAvatarId)}`
  const skinItem = getShopItem(matchingSkinId)
  if (skinItem && skinItem.category === 'skin' && !owned.includes(skinItem.id)) {
    owned.push(skinItem.id)
  }

  return {
    delix: INITIAL_DELIX_BALANCE,
    ownedIds: owned,
    equipped: {
      skinId: skinItem ? skinItem.id : 'skin_elf_male',
      outfitId: '',
      weaponId: '',
      accessoryId: '',
    },
  }
}

export function loadEconomyState(fallbackAvatarId: AvatarId = DEFAULT_AVATAR_ID): EconomyState {
  try {
    const raw =
      window.localStorage.getItem(STORAGE_KEY) ?? window.localStorage.getItem(LEGACY_STORAGE_KEY)
    if (!raw) {
      const initial = createInitialEconomyState(fallbackAvatarId)
      saveEconomyState(initial)
      return initial
    }
    const parsed = JSON.parse(raw) as Partial<EconomyState> & { oasix?: unknown }
    const rawBalance = typeof parsed.delix === 'number' ? parsed.delix : parsed.oasix
    const delix =
      typeof rawBalance === 'number' && Number.isFinite(rawBalance) && rawBalance >= 0
        ? Math.floor(rawBalance)
        : INITIAL_DELIX_BALANCE

    const rawOwned = Array.isArray(parsed.ownedIds) ? parsed.ownedIds : []
    const ownedSet = new Set<string>(DEFAULT_OWNED_IDS)
    for (const id of rawOwned) {
      if (typeof id === 'string' && getShopItem(id)) {
        ownedSet.add(id)
      }
    }

    const eq = parsed.equipped ?? { skinId: 'skin_elf_male', outfitId: '', weaponId: '', accessoryId: '' }
    const skinId =
      typeof eq.skinId === 'string' && ownedSet.has(eq.skinId) && getShopItem(eq.skinId)?.category === 'skin'
        ? eq.skinId
        : 'skin_elf_male'
    const outfitId =
      typeof eq.outfitId === 'string' && ownedSet.has(eq.outfitId) && isValidOutfitId(eq.outfitId)
        ? eq.outfitId
        : ''
    const weaponId =
      typeof eq.weaponId === 'string' && ownedSet.has(eq.weaponId) && isValidWeaponId(eq.weaponId)
        ? eq.weaponId
        : ''
    const accessoryId =
      typeof eq.accessoryId === 'string' && ownedSet.has(eq.accessoryId) && isValidAccessoryId(eq.accessoryId)
        ? eq.accessoryId
        : ''

    return {
      delix,
      ownedIds: Array.from(ownedSet),
      equipped: { skinId, outfitId, weaponId, accessoryId },
    }
  } catch {
    return createInitialEconomyState(fallbackAvatarId)
  }
}

export function saveEconomyState(state: EconomyState): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
  } catch {
    // Stockage indisponible
  }
}

export function addDelix(state: EconomyState, amount: number): EconomyState {
  const delta = Math.max(0, Math.round(amount))
  if (delta === 0) return state
  const next: EconomyState = {
    ...state,
    delix: state.delix + delta,
  }
  saveEconomyState(next)
  return next
}

export function equipShopItem(state: EconomyState, itemId: string): EconomyState {
  const item = getShopItem(itemId)
  if (!item || !state.ownedIds.includes(item.id)) return state

  const nextEquipped: EquippedItems = { ...state.equipped }
  if (item.category === 'skin') {
    nextEquipped.skinId =
      state.equipped.skinId === item.id && item.id !== 'skin_elf_male'
        ? 'skin_elf_male'
        : item.id
  } else if (item.category === 'outfit') {
    nextEquipped.outfitId = state.equipped.outfitId === item.id ? '' : item.id
  } else if (item.category === 'weapon') {
    nextEquipped.weaponId = state.equipped.weaponId === item.id ? '' : item.id
  } else if (item.category === 'accessory') {
    nextEquipped.accessoryId = state.equipped.accessoryId === item.id ? '' : item.id
  }

  const next: EconomyState = { ...state, equipped: nextEquipped }
  saveEconomyState(next)
  return next
}

export function purchaseShopItem(
  state: EconomyState,
  itemId: string,
): { state: EconomyState; ok: boolean } {
  const item = getShopItem(itemId)
  if (!item) return { state, ok: false }
  if (state.ownedIds.includes(item.id)) {
    return { state: equipShopItem(state, item.id), ok: true }
  }
  if (state.delix < item.price) {
    return { state, ok: false }
  }

  const withItem: EconomyState = {
    delix: state.delix - item.price,
    ownedIds: [...state.ownedIds, item.id],
    equipped: { ...state.equipped },
  }
  const equipped = equipShopItem(withItem, item.id)
  return { state: equipped, ok: true }
}

export function computeMiniGame1Reward(collected: number, won: boolean, isNewRecord: boolean): number {
  return Math.max(0, collected) * 5 + (won ? 50 : 0) + (isNewRecord ? 30 : 0)
}

export function computeMiniGame2Reward(hits: number, won: boolean, maxCombo: number): number {
  return Math.max(0, hits) * 5 + (won ? 60 : 0) + Math.max(0, maxCombo - 1) * 8
}

export function isItemTransferable(itemId: string): boolean {
  // Les avatars de base / personnels restent toujours dans le sac du joueur
  if (itemId === 'skin_elf_male' || itemId === 'skin_mama_self') return false
  return Boolean(getShopItem(itemId))
}

export function addOwnedItem(state: EconomyState, itemId: string): EconomyState {
  const item = getShopItem(itemId)
  if (!item || state.ownedIds.includes(item.id)) return state
  const next: EconomyState = {
    ...state,
    ownedIds: [...state.ownedIds, item.id],
  }
  saveEconomyState(next)
  return next
}

export function removeOwnedItem(state: EconomyState, itemId: string): EconomyState {
  if (!isItemTransferable(itemId) || !state.ownedIds.includes(itemId)) return state

  const nextEquipped: EquippedItems = { ...state.equipped }
  if (nextEquipped.skinId === itemId) nextEquipped.skinId = 'skin_elf_male'
  if (nextEquipped.outfitId === itemId) nextEquipped.outfitId = ''
  if (nextEquipped.weaponId === itemId) nextEquipped.weaponId = ''
  if (nextEquipped.accessoryId === itemId) nextEquipped.accessoryId = ''

  const next: EconomyState = {
    ...state,
    ownedIds: state.ownedIds.filter((id) => id !== itemId),
    equipped: nextEquipped,
  }
  saveEconomyState(next)
  return next
}

export function applyTradeSwap(
  state: EconomyState,
  giveItems: string[],
  giveDelix: number,
  receiveItems: string[],
  receiveDelix: number,
): EconomyState {
  const ownedSet = new Set(state.ownedIds)
  const nextEquipped: EquippedItems = { ...state.equipped }

  for (const id of giveItems) {
    if (!isItemTransferable(id)) continue
    ownedSet.delete(id)
    if (nextEquipped.skinId === id) nextEquipped.skinId = 'skin_elf_male'
    if (nextEquipped.outfitId === id) nextEquipped.outfitId = ''
    if (nextEquipped.weaponId === id) nextEquipped.weaponId = ''
    if (nextEquipped.accessoryId === id) nextEquipped.accessoryId = ''
  }

  for (const id of receiveItems) {
    if (getShopItem(id)) {
      ownedSet.add(id)
    }
  }

  // Garantit que le skin de base reste toujours possédé
  ownedSet.add('skin_elf_male')

  const safeGive = Math.max(0, Math.min(state.delix, Math.floor(giveDelix)))
  const safeReceive = Math.max(0, Math.floor(receiveDelix))
  const nextBalance = Math.max(0, state.delix - safeGive + safeReceive)

  const next: EconomyState = {
    delix: nextBalance,
    ownedIds: Array.from(ownedSet),
    equipped: nextEquipped,
  }
  saveEconomyState(next)
  return next
}

// Sanction 3e mort sur Vesper : perte de tout l'inventaire/équipement,
// retour au Hub avec juste de quoi acheter l'arme la plus basique (pistolet/couteau).
export function resetAfterVesperWipe(state: EconomyState, starterDelix = 50): EconomyState {
  const keptSkins: string[] = state.ownedIds.filter(
    (id) => id === 'skin_elf_male' || id === 'skin_mama_self',
  )
  if (!keptSkins.includes('skin_elf_male')) {
    keptSkins.unshift('skin_elf_male')
  }
  const keptSkinId = keptSkins.includes(state.equipped.skinId)
    ? state.equipped.skinId
    : 'skin_elf_male'

  const next: EconomyState = {
    delix: Math.max(0, Math.floor(starterDelix)),
    ownedIds: keptSkins,
    equipped: {
      skinId: keptSkinId,
      outfitId: '',
      weaponId: '',
      accessoryId: '',
    },
  }
  saveEconomyState(next)
  return next
}

