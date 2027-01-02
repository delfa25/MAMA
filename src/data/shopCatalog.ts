import type { AvatarId } from '../constants/avatars'

export type ShopCategory = 'skin' | 'outfit' | 'weapon' | 'accessory'
export type ShopRarity = 'common' | 'rare' | 'epic'

export type WeaponShape =
  | 'neon_sword'
  | 'energy_staff'
  | 'cyber_katana'
  | 'tactical_pistol'
  | 'precision_crossbow'
  | 'combat_knife'
export type AccessoryShape = 'golden_crown' | 'cyber_visor' | 'holo_wings'
export type AttachSlot = 'rightHand' | 'head' | 'back'

export interface WeaponStatSummary {
  fireRateLabel: string
  speedLabel: string
  precisionLabel: string
  bonusLabel: string
}

export interface ShopItem {
  id: string
  name: string
  description: string
  category: ShopCategory
  price: number
  rarity: ShopRarity
  color: string
  emissive?: string
  emissiveIntensity?: number
  // Paramètres spécifiques selon la catégorie
  avatarId?: AvatarId
  tintColor?: string
  weaponShape?: WeaponShape
  weaponStats?: WeaponStatSummary
  accessoryShape?: AccessoryShape
  attachSlot?: AttachSlot
}

export const INITIAL_DELIX_BALANCE = 100

export const RARITY_COLORS: Record<ShopRarity, string> = {
  common: '#94a3b8',
  rare: '#38bdf8',
  epic: '#c084fc',
}

export const RARITY_LABELS: Record<ShopRarity, string> = {
  common: 'Commun',
  rare: 'Rare',
  epic: 'Épique',
}

export const CATEGORY_LABELS: Record<ShopCategory | 'all', string> = {
  all: 'Tous',
  skin: 'Skins',
  outfit: 'Costumes',
  weapon: 'Armes',
  accessory: 'Accessoires',
}

// Catalogue extensible : skins (avatars existants), costumes (teintes légères), armes & accessoires procéduraux
export const SHOP_CATALOG: readonly ShopItem[] = [
  // Avatar personnel Avaturn (mamafull.glb) + Skins procéduraux
  {
    id: 'skin_mama_self',
    name: 'MAMA (Mon Avatar)',
    description: 'Ton double 3D réaliste importé depuis Avaturn.',
    category: 'skin',
    price: 0,
    rarity: 'epic',
    color: '#00f0ff',
    avatarId: 'mama_self',
  },
  {
    id: 'skin_mama_anime',
    name: 'MAMA Street',
    description: 'Version stylisée procédurale : lunettes noires, jean & baskets rouges.',
    category: 'skin',
    price: 180,
    rarity: 'epic',
    color: '#ef4444',
    avatarId: 'mama_anime',
  },
  {
    id: 'skin_mama_body',
    name: 'MAMA Athlète',
    description: 'Silhouette athlétique procédurale épurée, tenue bleu pétrole.',
    category: 'skin',
    price: 90,
    rarity: 'rare',
    color: '#2f636f',
    avatarId: 'mama_body',
  },
  {
    id: 'skin_elf_male',
    name: 'Elfe (Base)',
    description: 'Avatar de départ inclus.',
    category: 'skin',
    price: 0,
    rarity: 'common',
    color: '#38bdf8',
    avatarId: 'elf_male',
  },
  {
    id: 'skin_elf_female',
    name: 'Elfe Ranger',
    description: 'Silhouette agile de la forêt.',
    category: 'skin',
    price: 80,
    rarity: 'common',
    color: '#34d399',
    avatarId: 'elf_female',
  },
  {
    id: 'skin_puglin',
    name: 'Puglin',
    description: 'Petit compagnon plein d’énergie.',
    category: 'skin',
    price: 120,
    rarity: 'rare',
    color: '#fbbf24',
    avatarId: 'puglin',
  },
  {
    id: 'skin_orc_male',
    name: 'Orc Guerrier',
    description: 'Colosse taillé pour l’arène.',
    category: 'skin',
    price: 150,
    rarity: 'rare',
    color: '#4ade80',
    avatarId: 'orc_male',
  },
  {
    id: 'skin_orc_female',
    name: 'Orc Chamane',
    description: 'Maîtresse des runes de MAMA.',
    category: 'skin',
    price: 150,
    rarity: 'rare',
    color: '#a78bfa',
    avatarId: 'orc_female',
  },
  {
    id: 'skin_imp',
    name: 'Diablotin',
    description: 'Créature rare aux reflets ardents.',
    category: 'skin',
    price: 260,
    rarity: 'epic',
    color: '#fb7185',
    avatarId: 'imp',
  },

  // Costumes / Teintes (zéro texture supplémentaire)
  {
    id: 'outfit_cyan_pulse',
    name: 'Cyber Cyan',
    description: 'Reflets néon cyan sur la tenue.',
    category: 'outfit',
    price: 60,
    rarity: 'common',
    color: '#00f0ff',
    tintColor: '#99f6ff',
    emissive: '#00f0ff',
    emissiveIntensity: 0.14,
  },
  {
    id: 'outfit_solar_gold',
    name: 'Armure Solaire',
    description: 'Teinte dorée lumineuse.',
    category: 'outfit',
    price: 110,
    rarity: 'rare',
    color: '#fbbf24',
    tintColor: '#ffe8a3',
    emissive: '#f59e0b',
    emissiveIntensity: 0.16,
  },
  {
    id: 'outfit_void_violet',
    name: 'Ombre Néon',
    description: 'Voile violet venu du portail.',
    category: 'outfit',
    price: 180,
    rarity: 'epic',
    color: '#a855f7',
    tintColor: '#d8b4fe',
    emissive: '#9333ea',
    emissiveIntensity: 0.2,
  },

  // Armes procédurales low-poly (attachées à RightHand / hand_r)
  {
    id: 'weapon_neon_sword',
    name: 'Épée Néon',
    description: 'Lame énergétique cyan ultra-légère.',
    category: 'weapon',
    price: 75,
    rarity: 'common',
    color: '#00f0ff',
    emissive: '#00f0ff',
    emissiveIntensity: 1.6,
    weaponShape: 'neon_sword',
    attachSlot: 'rightHand',
  },
  {
    id: 'weapon_energy_staff',
    name: 'Bâton d’Énergie',
    description: 'Orbe flottant violet au sommet.',
    category: 'weapon',
    price: 140,
    rarity: 'rare',
    color: '#a855f7',
    emissive: '#c084fc',
    emissiveIntensity: 1.8,
    weaponShape: 'energy_staff',
    attachSlot: 'rightHand',
  },
  {
    id: 'weapon_cyber_katana',
    name: 'Katana Cyber',
    description: 'Fine lame magenta haute vitesse.',
    category: 'weapon',
    price: 220,
    rarity: 'epic',
    color: '#f43f5e',
    emissive: '#f472b6',
    emissiveIntensity: 1.9,
    weaponShape: 'cyber_katana',
    attachSlot: 'rightHand',
  },
  {
    id: 'weapon_combat_knife',
    name: 'Couteau Tactique',
    description: 'Arme de survie légère pour le corps à corps sur Vesper.',
    category: 'weapon',
    price: 25,
    rarity: 'common',
    color: '#f97316',
    emissive: '#f97316',
    emissiveIntensity: 0.75,
    weaponShape: 'combat_knife',
    weaponStats: {
      fireRateLabel: '2,4 / s',
      speedLabel: 'Mêlée',
      precisionLabel: 'Corps à corps',
      bonusLabel: '40 dégâts (Vesper)',
    },
    attachSlot: 'rightHand',
  },
  // Armes à distance optimisées pour le Stand de Tir
  {
    id: 'weapon_tactical_pistol',
    name: 'Pistolet Impulsion',
    description: 'Cadence rapide et dispersion réduite au Stand de Tir.',
    category: 'weapon',
    price: 130,
    rarity: 'rare',
    color: '#00f0ff',
    emissive: '#00f0ff',
    emissiveIntensity: 1.75,
    weaponShape: 'tactical_pistol',
    weaponStats: {
      fireRateLabel: '4,8 / s',
      speedLabel: 'Très rapide',
      precisionLabel: 'Élevée',
      bonusLabel: '+25 pts · +20 loin',
    },
    attachSlot: 'rightHand',
  },
  {
    id: 'weapon_precision_crossbow',
    name: 'Arbalète Cryo',
    description: 'Carreau supersonique, gros bonus sur cibles mobiles.',
    category: 'weapon',
    price: 210,
    rarity: 'epic',
    color: '#67e8f9',
    emissive: '#22d3ee',
    emissiveIntensity: 1.85,
    weaponShape: 'precision_crossbow',
    weaponStats: {
      fireRateLabel: '2,4 / s',
      speedLabel: 'Supersonique',
      precisionLabel: 'Chirurgicale',
      bonusLabel: '+45 pts · +55 mobile',
    },
    attachSlot: 'rightHand',
  },

  // Accessoires procéduraux low-poly (Head / Spine)
  {
    id: 'acc_cyber_visor',
    name: 'Visière Cyber',
    description: 'Lunettes holographiques frontales.',
    category: 'accessory',
    price: 50,
    rarity: 'common',
    color: '#22d3ee',
    emissive: '#00f0ff',
    emissiveIntensity: 1.5,
    accessoryShape: 'cyber_visor',
    attachSlot: 'head',
  },
  {
    id: 'acc_golden_crown',
    name: 'Couronne Dorée',
    description: 'Symbole des champions de MAMA.',
    category: 'accessory',
    price: 160,
    rarity: 'rare',
    color: '#fbbf24',
    emissive: '#f59e0b',
    emissiveIntensity: 0.45,
    accessoryShape: 'golden_crown',
    attachSlot: 'head',
  },
  {
    id: 'acc_holo_wings',
    name: 'Ailes Holo',
    description: 'Ailes énergétiques translucides.',
    category: 'accessory',
    price: 240,
    rarity: 'epic',
    color: '#00f0ff',
    emissive: '#38bdf8',
    emissiveIntensity: 1.4,
    accessoryShape: 'holo_wings',
    attachSlot: 'back',
  },
] as const

const ITEM_BY_ID = new Map<string, ShopItem>(SHOP_CATALOG.map((item) => [item.id, item]))

export const DEFAULT_OWNED_IDS: readonly string[] = ['skin_elf_male', 'skin_mama_self']

export function getShopItem(id: string | null | undefined): ShopItem | undefined {
  if (!id) return undefined
  return ITEM_BY_ID.get(id)
}

export function getSkinItemByAvatarId(avatarId: AvatarId): ShopItem | undefined {
  return SHOP_CATALOG.find((item) => item.category === 'skin' && item.avatarId === avatarId)
}

export function isValidOutfitId(id: string): boolean {
  const item = ITEM_BY_ID.get(id)
  return item?.category === 'outfit'
}

export function isValidWeaponId(id: string): boolean {
  const item = ITEM_BY_ID.get(id)
  return item?.category === 'weapon'
}

export function isValidAccessoryId(id: string): boolean {
  const item = ITEM_BY_ID.get(id)
  return item?.category === 'accessory'
}
