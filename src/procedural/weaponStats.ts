export type RangedWeaponId =
  | 'pistol_standard'
  | 'crossbow_standard'
  | 'knife_standard'
  | 'weapon_tactical_pistol'
  | 'weapon_precision_crossbow'
  | 'weapon_combat_knife'

export type RangedWeaponKind = 'pistol' | 'crossbow' | 'knife'

export interface RangedWeaponStats {
  id: RangedWeaponId
  kind: RangedWeaponKind
  name: string
  shortLabel: string
  isStandard: boolean
  fireCooldownMs: number
  projectileSpeed: number
  spreadRad: number
  pvpDamage: number
  pvpRange: number
  scoreBonus: number
  movingTargetBonus: number
  farTargetBonus: number
  arcDrop: number
  tracerColor: string
  accentColor: string
  fireRateLabel: string
  speedLabel: string
  precisionLabel: string
  bonusLabel: string
}

export const RANGED_WEAPON_STATS: Record<RangedWeaponId, RangedWeaponStats> = {
  pistol_standard: {
    id: 'pistol_standard',
    kind: 'pistol',
    name: 'Pistolet standard',
    shortLabel: 'Pistolet',
    isStandard: true,
    fireCooldownMs: 320,
    projectileSpeed: 56,
    spreadRad: 0.018,
    pvpDamage: 22,
    pvpRange: 62,
    scoreBonus: 0,
    movingTargetBonus: 0,
    farTargetBonus: 0,
    arcDrop: 0,
    tracerColor: '#38bdf8',
    accentColor: '#38bdf8',
    fireRateLabel: '3,1 / s',
    speedLabel: 'Rapide',
    precisionLabel: 'Moyenne',
    bonusLabel: 'Base',
  },
  crossbow_standard: {
    id: 'crossbow_standard',
    kind: 'crossbow',
    name: 'Arbalète standard',
    shortLabel: 'Arbalète',
    isStandard: true,
    fireCooldownMs: 560,
    projectileSpeed: 34,
    spreadRad: 0.012,
    pvpDamage: 36,
    pvpRange: 74,
    scoreBonus: 20,
    movingTargetBonus: 25,
    farTargetBonus: 15,
    arcDrop: 0.42,
    tracerColor: '#fbbf24',
    accentColor: '#fbbf24',
    fireRateLabel: '1,8 / s',
    speedLabel: 'Modérée',
    precisionLabel: 'Bonne',
    bonusLabel: '+20 pts · +25 mobile',
  },
  weapon_tactical_pistol: {
    id: 'weapon_tactical_pistol',
    kind: 'pistol',
    name: 'Pistolet Impulsion',
    shortLabel: 'Impulsion',
    isStandard: false,
    fireCooldownMs: 210,
    projectileSpeed: 82,
    spreadRad: 0.005,
    pvpDamage: 30,
    pvpRange: 72,
    scoreBonus: 25,
    movingTargetBonus: 20,
    farTargetBonus: 20,
    arcDrop: 0,
    tracerColor: '#00f0ff',
    accentColor: '#00f0ff',
    fireRateLabel: '4,8 / s',
    speedLabel: 'Très rapide',
    precisionLabel: 'Élevée',
    bonusLabel: '+25 pts · +20 loin',
  },
  weapon_precision_crossbow: {
    id: 'weapon_precision_crossbow',
    kind: 'crossbow',
    name: 'Arbalète Cryo',
    shortLabel: 'Arbalète Cryo',
    isStandard: false,
    fireCooldownMs: 410,
    projectileSpeed: 66,
    spreadRad: 0.002,
    pvpDamage: 52,
    pvpRange: 96,
    scoreBonus: 45,
    movingTargetBonus: 55,
    farTargetBonus: 40,
    arcDrop: 0.14,
    tracerColor: '#67e8f9',
    accentColor: '#67e8f9',
    fireRateLabel: '2,4 / s',
    speedLabel: 'Supersonique',
    precisionLabel: 'Chirurgicale',
    bonusLabel: '+45 pts · +55 mobile',
  },
  knife_standard: {
    id: 'knife_standard',
    kind: 'knife',
    name: 'Couteau tactique',
    shortLabel: 'Couteau',
    isStandard: true,
    fireCooldownMs: 420,
    projectileSpeed: 0,
    spreadRad: 0,
    pvpDamage: 40,
    pvpRange: 3.8,
    scoreBonus: 0,
    movingTargetBonus: 0,
    farTargetBonus: 0,
    arcDrop: 0,
    tracerColor: '#f97316',
    accentColor: '#f97316',
    fireRateLabel: '2,4 / s',
    speedLabel: 'Mêlée',
    precisionLabel: 'Corps à corps',
    bonusLabel: '40 dégâts',
  },
  weapon_combat_knife: {
    id: 'weapon_combat_knife',
    kind: 'knife',
    name: 'Couteau de combat',
    shortLabel: 'Couteau ★',
    isStandard: false,
    fireCooldownMs: 310,
    projectileSpeed: 0,
    spreadRad: 0,
    pvpDamage: 48,
    pvpRange: 4.4,
    scoreBonus: 0,
    movingTargetBonus: 0,
    farTargetBonus: 0,
    arcDrop: 0,
    tracerColor: '#fb923c',
    accentColor: '#fb923c',
    fireRateLabel: '3,2 / s',
    speedLabel: 'Mêlée rapide',
    precisionLabel: 'Corps à corps',
    bonusLabel: '48 dégâts (Vesper)',
  },
}

export function isRangedWeaponId(id: string | null | undefined): id is RangedWeaponId {
  return (
    id === 'pistol_standard' ||
    id === 'crossbow_standard' ||
    id === 'knife_standard' ||
    id === 'weapon_tactical_pistol' ||
    id === 'weapon_precision_crossbow' ||
    id === 'weapon_combat_knife'
  )
}

// Résout l'arme réellement utilisée selon l'emplacement (1 = pistolet, 2 = arbalète, 3 = couteau) et l'inventaire
export function resolveActiveRangeWeapon(
  slot: 1 | 2 | 3,
  ownedIds: readonly string[],
  equippedWeaponId: string,
): RangedWeaponStats {
  if (slot === 3) {
    if (
      equippedWeaponId === 'weapon_combat_knife' ||
      ownedIds.includes('weapon_combat_knife')
    ) {
      return RANGED_WEAPON_STATS.weapon_combat_knife
    }
    return RANGED_WEAPON_STATS.knife_standard
  }
  if (slot === 1) {
    if (
      equippedWeaponId === 'weapon_tactical_pistol' ||
      ownedIds.includes('weapon_tactical_pistol')
    ) {
      return RANGED_WEAPON_STATS.weapon_tactical_pistol
    }
    return RANGED_WEAPON_STATS.pistol_standard
  }
  if (
    equippedWeaponId === 'weapon_precision_crossbow' ||
    ownedIds.includes('weapon_precision_crossbow')
  ) {
    return RANGED_WEAPON_STATS.weapon_precision_crossbow
  }
  return RANGED_WEAPON_STATS.crossbow_standard
}
