import { useEffect, useMemo, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import {
  BoxGeometry,
  CapsuleGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  LatheGeometry,
  MeshStandardMaterial,
  SphereGeometry,
  Vector2,
  type Group,
  type Object3D,
} from 'three'
import type { AvatarId } from '../../constants/avatars'
import { getShopItem } from '../../data/shopCatalog'
import { useProceduralTextureSet } from '../../procedural/useProceduralTextureSet'
import { isRangedWeaponId, type RangedWeaponId } from '../../procedural/weaponStats'
import { AvatarAttachments } from './AvatarAttachments'
import { AVATAR_HAND_ANCHOR_QUATERNION } from './avatarHandAnchor'

export type EmoteId = 'wave' | 'dance' | 'cheer'
export type AvatarAnim =
  | 'idle'
  | 'walk'
  | 'run'
  | 'sit'
  | 'crouch'
  | 'crouch_walk'
  | 'crawl'
  | 'crawl_move'
  | 'jump'
  | EmoteId
export type AnimState = AvatarAnim

export interface ProceduralAvatarProps {
  anim: AvatarAnim
  avatarId?: AvatarId
  outfitId?: string
  weaponId?: string
  accessoryId?: string
  activeRangeWeaponId?: RangedWeaponId | null
  recoilTrigger?: number
  color?: string
  scale?: number
}

interface ArchetypeStyle {
  scale: number
  shoulderWidth: number
  torsoWidth: number
  hipWidth: number
  skin: string
  top: string
  pants: string
  boots: string
  hair: string
  eyes: string
  accent: string
  hairStyle: 'short' | 'long' | 'mohawk' | 'braid' | 'horns' | 'crest'
  hasPointedEars?: boolean
  hasHorns?: boolean
  hasTusks?: boolean
  hasBeard?: boolean
  hasGlasses?: boolean
  bareUpperArms?: boolean
  sneakerAccent?: boolean
}

const ARCHETYPES: Record<Exclude<AvatarId, 'mama_self'>, ArchetypeStyle> = {
  mama_anime: {
    scale: 1.01,
    shoulderWidth: 0.225,
    torsoWidth: 1.06,
    hipWidth: 0.108,
    skin: '#7c5c3e',
    top: '#1f2124',
    pants: '#16283a',
    boots: '#18181b',
    hair: '#171514',
    eyes: '#1e1612',
    accent: '#ef4444',
    hairStyle: 'short',
    hasBeard: true,
    hasGlasses: true,
    sneakerAccent: true,
  },
  mama_body: {
    scale: 1.01,
    shoulderWidth: 0.228,
    torsoWidth: 1.08,
    hipWidth: 0.106,
    skin: '#7c5c3e',
    top: '#243038',
    pants: '#2f636f',
    boots: '#1e293b',
    hair: '#171514',
    eyes: '#1e1612',
    accent: '#38bdf8',
    hairStyle: 'short',
    hasBeard: true,
    bareUpperArms: true,
  },
  elf_male: {
    scale: 1.0,
    shoulderWidth: 0.215,
    torsoWidth: 1.0,
    hipWidth: 0.105,
    skin: '#e7c2a3',
    top: '#1e3a5f',
    pants: '#1f2937',
    boots: '#3b281c',
    hair: '#d6c291',
    eyes: '#34d399',
    accent: '#00f0ff',
    hairStyle: 'short',
    hasPointedEars: true,
  },
  elf_female: {
    scale: 0.95,
    shoulderWidth: 0.19,
    torsoWidth: 0.9,
    hipWidth: 0.115,
    skin: '#efd0b6',
    top: '#16655a',
    pants: '#1e293b',
    boots: '#432e20',
    hair: '#7c2d12',
    eyes: '#22d3ee',
    accent: '#34d399',
    hairStyle: 'long',
    hasPointedEars: true,
  },
  orc_male: {
    scale: 1.06,
    shoulderWidth: 0.255,
    torsoWidth: 1.18,
    hipWidth: 0.12,
    skin: '#5f8b5a',
    top: '#4a3525',
    pants: '#282522',
    boots: '#1f1916',
    hair: '#1c1917',
    eyes: '#fbbf24',
    accent: '#4ade80',
    hairStyle: 'mohawk',
    hasTusks: true,
  },
  orc_female: {
    scale: 0.98,
    shoulderWidth: 0.22,
    torsoWidth: 1.04,
    hipWidth: 0.122,
    skin: '#689664',
    top: '#4c1d95',
    pants: '#27272a',
    boots: '#29201b',
    hair: '#271e1e',
    eyes: '#f59e0b',
    accent: '#a78bfa',
    hairStyle: 'braid',
    hasTusks: true,
  },
  imp: {
    scale: 0.9,
    shoulderWidth: 0.195,
    torsoWidth: 0.92,
    hipWidth: 0.1,
    skin: '#b8404b',
    top: '#2e101c',
    pants: '#1a1118',
    boots: '#150c12',
    hair: '#18181b',
    eyes: '#fde047',
    accent: '#fb7185',
    hairStyle: 'horns',
    hasHorns: true,
    hasPointedEars: true,
  },
  puglin: {
    scale: 0.66,
    shoulderWidth: 0.22,
    torsoWidth: 1.12,
    hipWidth: 0.118,
    skin: '#8ca16c',
    top: '#92400e',
    pants: '#292524',
    boots: '#1c1917',
    hair: '#44403c',
    eyes: '#fbbf24',
    accent: '#fbbf24',
    hairStyle: 'crest',
    hasPointedEars: true,
  },
}

// Géométries sculptées partagées en mémoire (singleton — zéro duplication entre joueurs)
interface SharedGeometries {
  torso: LatheGeometry
  pelvis: LatheGeometry
  neck: CylinderGeometry
  head: SphereGeometry
  joint: SphereGeometry
  upperArm: CapsuleGeometry
  lowerArm: CapsuleGeometry
  hand: BoxGeometry
  thigh: LatheGeometry
  calf: LatheGeometry
  boot: BoxGeometry
  sole: BoxGeometry
  eye: SphereGeometry
  hairCap: SphereGeometry
  hairSpike: ConeGeometry
  horn: ConeGeometry
  ear: ConeGeometry
  belt: CylinderGeometry
  collar: CylinderGeometry
  iris: SphereGeometry
  pupil: SphereGeometry
  nose: SphereGeometry
  mouth: BoxGeometry
}

let sharedGeo: SharedGeometries | null = null

function getSharedGeometries(): SharedGeometries {
  if (sharedGeo) return sharedGeo

  // Profil du torse (taille cintrée -> poitrine sculptée)
  const torsoPts = [
    new Vector2(0.01, 0.0),
    new Vector2(0.118, 0.03),
    new Vector2(0.112, 0.12),
    new Vector2(0.132, 0.26),
    new Vector2(0.154, 0.39),
    new Vector2(0.145, 0.45),
    new Vector2(0.055, 0.475),
  ]
  const torsoGeo = new LatheGeometry(torsoPts, 14)
  torsoGeo.scale(1.18, 1.0, 0.72)

  const pelvisPts = [
    new Vector2(0.01, -0.07),
    new Vector2(0.11, -0.06),
    new Vector2(0.132, 0.0),
    new Vector2(0.122, 0.075),
    new Vector2(0.01, 0.085),
  ]
  const pelvisGeo = new LatheGeometry(pelvisPts, 14)
  pelvisGeo.scale(1.15, 1.0, 0.78)

  const thighPts = [
    new Vector2(0.01, -0.39),
    new Vector2(0.056, -0.37),
    new Vector2(0.068, -0.2),
    new Vector2(0.086, -0.03),
    new Vector2(0.072, 0.03),
    new Vector2(0.01, 0.035),
  ]
  const thighGeo = new LatheGeometry(thighPts, 12)

  const calfPts = [
    new Vector2(0.01, -0.39),
    new Vector2(0.04, -0.37),
    new Vector2(0.048, -0.26),
    new Vector2(0.061, -0.11),
    new Vector2(0.054, 0.02),
    new Vector2(0.01, 0.025),
  ]
  const calfGeo = new LatheGeometry(calfPts, 12)

  sharedGeo = {
    torso: torsoGeo,
    pelvis: pelvisGeo,
    neck: new CylinderGeometry(0.05, 0.058, 0.11, 10),
    head: new SphereGeometry(0.132, 16, 14),
    joint: new SphereGeometry(0.054, 10, 8),
    upperArm: new CapsuleGeometry(0.048, 0.19, 6, 10),
    lowerArm: new CapsuleGeometry(0.041, 0.18, 6, 10),
    hand: new BoxGeometry(0.072, 0.095, 0.042),
    thigh: thighGeo,
    calf: calfGeo,
    boot: new BoxGeometry(0.11, 0.085, 0.215),
    sole: new BoxGeometry(0.116, 0.028, 0.228),
    eye: new SphereGeometry(0.019, 8, 8),
    iris: new SphereGeometry(0.009, 8, 6),
    pupil: new SphereGeometry(0.0045, 6, 5),
    nose: new SphereGeometry(0.018, 8, 6),
    mouth: new BoxGeometry(0.038, 0.008, 0.006),
    hairCap: new SphereGeometry(0.139, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.58),
    hairSpike: new ConeGeometry(0.045, 0.14, 6),
    horn: new ConeGeometry(0.026, 0.16, 7),
    ear: new ConeGeometry(0.022, 0.11, 5),
    belt: new CylinderGeometry(0.14, 0.142, 0.048, 14),
    collar: new CylinderGeometry(0.095, 0.13, 0.065, 14),
  }

  return sharedGeo
}

// Avatar 100 % procédural réaliste/stylisé PBR (zéro .glb, zéro allocation par frame)
export function ProceduralAvatar({
  anim,
  avatarId = 'elf_male',
  outfitId = '',
  weaponId = '',
  accessoryId = '',
  activeRangeWeaponId = null,
  recoilTrigger = 0,
  scale = 1,
  color,
}: ProceduralAvatarProps) {
  const geo = useMemo(() => getSharedGeometries(), [])
  const style =
    avatarId === 'mama_self'
      ? ARCHETYPES.mama_anime
      : (ARCHETYPES[avatarId] ?? ARCHETYPES.elf_male)
  const fabricTex = useProceduralTextureSet('fabric')
  const metalTex = useProceduralTextureSet('brushedMetal')

  // Refs hiérarchiques d'articulation
  const hipsRef = useRef<Group | null>(null)
  const spineRef = useRef<Group | null>(null)
  const chestRef = useRef<Group | null>(null)
  const neckRef = useRef<Group | null>(null)
  const headRef = useRef<Group | null>(null)
  const armLRef = useRef<Group | null>(null)
  const armRRef = useRef<Group | null>(null)
  const foreArmLRef = useRef<Group | null>(null)
  const foreArmRRef = useRef<Group | null>(null)
  const handLRef = useRef<Group | null>(null)
  const handRRef = useRef<Group | null>(null)
  const thighLRef = useRef<Group | null>(null)
  const thighRRef = useRef<Group | null>(null)
  const calfLRef = useRef<Group | null>(null)
  const calfRRef = useRef<Group | null>(null)
  const footLRef = useRef<Group | null>(null)
  const footRRef = useRef<Group | null>(null)

  // Matériaux PBR différenciés par instance (peau satinée, tissu tissé, métal brossé)
  const mats = useMemo(() => {
    const outfit = getShopItem(outfitId)
    const hasOutfit = outfit && outfit.category === 'outfit'
    const tint = hasOutfit ? new Color(outfit.tintColor ?? '#ffffff') : null
    const emissiveColor = hasOutfit && outfit.emissive ? new Color(outfit.emissive) : new Color('#000000')
    const emissiveInt = hasOutfit ? (outfit.emissiveIntensity ?? 0.16) : 0

    const topColor = new Color(style.top)
    const pantsColor = new Color(style.pants)
    if (tint) {
      topColor.multiply(tint)
      pantsColor.multiply(tint)
    }

    return {
      skin: new MeshStandardMaterial({
        color: style.skin,
        roughness: 0.56,
        metalness: 0.04,
      }),
      top: new MeshStandardMaterial({
        color: topColor,
        map: fabricTex.map,
        bumpMap: fabricTex.bumpMap,
        bumpScale: 0.012,
        roughnessMap: fabricTex.roughnessMap,
        roughness: 0.9,
        metalness: 0.04,
        emissive: emissiveColor,
        emissiveIntensity: emissiveInt,
      }),
      pants: new MeshStandardMaterial({
        color: pantsColor,
        map: fabricTex.map,
        roughness: 0.92,
        metalness: 0.03,
        emissive: emissiveColor,
        emissiveIntensity: emissiveInt * 0.5,
      }),
      boots: new MeshStandardMaterial({
        color: style.boots,
        roughness: 0.42,
        metalness: 0.18,
      }),
      metal: new MeshStandardMaterial({
        color: '#94a3b8',
        map: metalTex.map,
        roughnessMap: metalTex.roughnessMap,
        roughness: 1,
        metalness: 0.85,
      }),
      accent: new MeshStandardMaterial({
        color: style.accent,
        emissive: style.accent,
        emissiveIntensity: 0.9,
        roughness: 0.25,
      }),
      personal: new MeshStandardMaterial({
        color: color ?? style.accent,
        emissive: color ?? style.accent,
        emissiveIntensity: 0.55,
        roughness: 0.3,
      }),
      hair: new MeshStandardMaterial({
        color: style.hair,
        roughness: 0.72,
        metalness: 0.08,
      }),
      eyes: new MeshStandardMaterial({
        color: style.eyes,
        emissive: style.eyes,
        emissiveIntensity: 0.22,
        roughness: 0.15,
      }),
      eyeWhite: new MeshStandardMaterial({ color: '#f8fafc', roughness: 0.32 }),
      mouth: new MeshStandardMaterial({ color: '#4a2024', roughness: 0.82 }),
      dark: new MeshStandardMaterial({
        color: '#111827',
        roughness: 0.65,
      }),
      ivory: new MeshStandardMaterial({
        color: '#f1f5f9',
        roughness: 0.35,
      }),
    }
  }, [color, fabricTex, metalTex, outfitId, style])

  useEffect(() => {
    return () => {
      Object.values(mats).forEach((m) => m.dispose())
    }
  }, [mats])

  // Points d'attache réels pour les armes et accessoires (via callbacks refs React state)
  const [handBone, setHandBone] = useState<Object3D | null>(null)
  const [headBone, setHeadBone] = useState<Object3D | null>(null)
  const [chestBone, setChestBone] = useState<Object3D | null>(null)

  const weaponItem = getShopItem(weaponId)
  const accessoryItem = getShopItem(accessoryId)
  const resolvedRangeWeaponId: RangedWeaponId | null =
    activeRangeWeaponId ?? (isRangedWeaponId(weaponId) ? weaponId : null)

  // Poids d'animation lissés (aucune allocation par frame)
  const moveWRef = useRef(0)
  const runWRef = useRef(0)
  const sitWRef = useRef(0)
  const waveWRef = useRef(0)
  const danceWRef = useRef(0)
  const cheerWRef = useRef(0)
  const aimWRef = useRef(0)
  const crouchWRef = useRef(0)
  const crawlWRef = useRef(0)
  const jumpWRef = useRef(0)
  const avatarRootRef = useRef<Group | null>(null)
  const recoilRef = useRef(0)
  const handledRecoilRef = useRef(recoilTrigger)
  const phaseRef = useRef(0)
  const timeRef = useRef(0)

  useEffect(() => {
    if (recoilTrigger !== handledRecoilRef.current) {
      handledRecoilRef.current = recoilTrigger
      recoilRef.current = 1
    }
  }, [recoilTrigger])

  useFrame((_state, delta) => {
    const dt = Math.min(delta, 0.05)
    const blend = Math.min(1, dt * 10)

    const isMoving =
      anim === 'walk' || anim === 'run' || anim === 'crouch_walk' || anim === 'crawl_move'
    const isAiming =
      Boolean(resolvedRangeWeaponId) &&
      anim !== 'wave' &&
      anim !== 'dance' &&
      anim !== 'cheer' &&
      anim !== 'sit'
    moveWRef.current += ((isMoving ? 1 : 0) - moveWRef.current) * blend
    runWRef.current += ((anim === 'run' ? 1 : 0) - runWRef.current) * blend
    sitWRef.current += ((anim === 'sit' ? 1 : 0) - sitWRef.current) * blend
    waveWRef.current += ((anim === 'wave' ? 1 : 0) - waveWRef.current) * blend
    danceWRef.current += ((anim === 'dance' ? 1 : 0) - danceWRef.current) * blend
    cheerWRef.current += ((anim === 'cheer' ? 1 : 0) - cheerWRef.current) * blend
    aimWRef.current += ((isAiming ? 1 : 0) - aimWRef.current) * blend
    const crouchTarget = anim === 'crouch' || anim === 'crouch_walk' ? 1 : 0
    const crawlTarget = anim === 'crawl' || anim === 'crawl_move' ? 1 : 0
    const jumpTarget = anim === 'jump' ? 1 : 0
    crouchWRef.current += (crouchTarget - crouchWRef.current) * blend
    crawlWRef.current += (crawlTarget - crawlWRef.current) * blend
    jumpWRef.current += (jumpTarget - jumpWRef.current) * blend
    if (avatarRootRef.current) avatarRootRef.current.rotation.x = (Math.PI / 2) * crawlWRef.current
    recoilRef.current = Math.max(0, recoilRef.current - dt * 6.5)

    const w = moveWRef.current
    const r = runWRef.current
    const sitW = sitWRef.current
    const waveW = waveWRef.current
    const danceW = danceWRef.current
    const cheerW = cheerWRef.current
    const aimW = aimWRef.current
    const crouchW = crouchWRef.current
    const jumpW = jumpWRef.current
    const rec = recoilRef.current
    const idleW = Math.max(0, 1 - w - sitW - waveW - danceW - cheerW)

    timeRef.current += dt
    const t = timeRef.current
    if (w > 0.005) {
      phaseRef.current += dt * (7.6 + 4.2 * r)
    }

    const phase = phaseRef.current
    const stride = Math.sin(phase)
    const opp = -stride
    const cosP = Math.cos(phase)
    const breath = Math.sin(t * 1.9)
    const waveOsc = Math.sin(t * 10.5)
    const danceBeat = Math.sin(t * 6.4)
    const danceBounce = Math.abs(Math.sin(t * 6.4))
    const cheerBounce = Math.abs(Math.sin(t * 7.8))

    // Bassin (debout y = 0.89 m -> assis y = 0.52 m, posé sur le coussin)
    if (hipsRef.current) {
      const bob =
        (-Math.pow(Math.abs(stride), 1.4) * (0.05 + 0.025 * r) + 0.01 * r) * w +
        breath * 0.006 * (idleW + sitW) +
        danceBounce * 0.04 * danceW +
        cheerBounce * 0.065 * cheerW
      const swayX = cosP * 0.02 * w + danceBeat * 0.055 * danceW
      hipsRef.current.position.set(
        swayX,
        0.89 - 0.37 * sitW - 0.24 * crouchW + 0.04 * jumpW + bob,
        -0.04 * sitW,
      )
      hipsRef.current.rotation.set(
        (0.04 + 0.05 * r) * w + 0.12 * crouchW - 0.04 * cheerW - 0.06 * sitW,
        stride * (0.12 + 0.05 * r) * w + danceBeat * 0.2 * danceW,
        cosP * 0.035 * w + danceBeat * 0.07 * danceW,
      )
    }

    // Colonne & buste (légèrement détendu vers l'arrière en position assise)
    if (spineRef.current) {
      spineRef.current.rotation.set(
        (0.04 + 0.06 * r) * w + breath * 0.016 * (idleW + sitW) + danceBounce * 0.04 * danceW - 0.06 * sitW,
        opp * (0.07 + 0.04 * r) * w - danceBeat * 0.14 * danceW,
        -cosP * 0.02 * w - danceBeat * 0.045 * danceW,
      )
    }
    if (chestRef.current) {
      chestRef.current.rotation.set(
        (0.03 + 0.05 * r) * w +
          breath * 0.022 * (idleW + sitW) +
          0.1 * crouchW -
          0.06 * cheerW -
          0.04 * sitW,
        opp * (0.08 + 0.04 * r) * w - danceBeat * 0.1 * danceW + 0.08 * waveW,
        -cosP * 0.018 * w - danceBeat * 0.04 * danceW,
      )
    }

    // Cou & tête
    if (neckRef.current) {
      neckRef.current.rotation.set(
        -(0.04 + 0.05 * r) * w - 0.04 * cheerW + 0.05 * sitW,
        stride * 0.03 * w,
        danceBeat * 0.05 * danceW,
      )
    }
    if (headRef.current) {
      headRef.current.rotation.set(
        -(0.03 + 0.05 * r) * w - breath * 0.012 * (idleW + sitW) - 0.06 * cheerW + 0.04 * sitW,
        Math.sin(t * 0.65) * 0.05 * idleW +
          Math.sin(t * 0.45) * 0.12 * sitW +
          Math.sin(t * 2.5) * 0.05 * waveW,
        danceBeat * 0.07 * danceW - 0.05 * waveW,
      )
    }

    // Bras (repère anatomique direct : +X = avant pitch négatif, +Z = bras droit vers l'extérieur)
    const armSwing = 0.54 + 0.34 * r
    if (armLRef.current) {
      armLRef.current.rotation.set(
        -opp * armSwing * w - 0.25 * cheerW - 0.2 * danceW - 0.38 * sitW,
        0,
        (0.14 + breath * 0.03 * idleW) * (idleW + w + waveW) +
          (0.18 + breath * 0.015) * sitW +
          (1.25 + danceBeat * 0.5) * danceW +
          1.05 * jumpW +
          (2.48 + cheerBounce * 0.16) * cheerW,
      )
    }
    if (armRRef.current) {
      armRRef.current.rotation.set(
        -stride * armSwing * w * (1 - aimW * 0.85) -
          (1.38 + rec * 0.24) * aimW -
          0.32 * waveW -
          0.25 * cheerW -
          0.2 * danceW -
          0.38 * sitW,
        0,
        (-0.14 - breath * 0.03 * idleW) * (idleW + w) * (1 - aimW) +
          -0.06 * aimW +
          (-0.18 - breath * 0.015) * sitW +
          (-2.35 + waveOsc * 0.08) * waveW +
          (-1.25 + danceBeat * 0.5) * danceW -
          1.05 * jumpW +
          (-2.48 - cheerBounce * 0.16) * cheerW,
      )
    }

    // Coudes (avant-bras : flexion avant = X négatif)
    const elbowBase = 0.2 + 0.08 * w + 0.42 * r
    const elbowPump = 0.38 + 0.22 * r
    if (foreArmLRef.current) {
      const bendL =
        (elbowBase + Math.max(0, opp) * elbowPump * w) * (idleW + w + waveW) +
        0.95 * sitW +
        (0.75 + danceBounce * 0.25) * danceW +
        0.18 * cheerW
      foreArmLRef.current.rotation.set(-bendL, 0, 0)
    }
    if (foreArmRRef.current) {
      const bendR =
        (elbowBase + Math.max(0, stride) * elbowPump * w) * (idleW + w) * (1 - aimW) +
        (0.14 + rec * 0.18) * aimW +
        0.95 * sitW +
        (0.75 + danceBounce * 0.25) * danceW +
        0.18 * cheerW
      foreArmRRef.current.rotation.set(-bendR, 0, (-0.24 + waveOsc * 0.36) * waveW)
    }

    // Poignets / mains
    if (handLRef.current) {
      handLRef.current.rotation.set(-opp * 0.12 * w, 0, 0.08 * idleW - 0.15 * cheerW)
    }
    if (handRRef.current) {
      handRRef.current.rotation.set(
        -stride * 0.12 * w,
        0,
        -0.08 * idleW + waveOsc * 0.32 * waveW + 0.15 * cheerW,
      )
    }

    // Jambes : cuisses (avant = X négatif), genoux (pli arrière = X positif), chevilles
    // En position assise : cuisses à ~90° vers l'avant (-1.52 rad), mollets vers le bas (+1.52 rad)
    const thighAmp = 0.48 + 0.28 * r
    const kneeSwing = 0.72 + 0.42 * r
    const kneeStance = 0.05 + 0.08 * r
    const emoteKnee = danceBounce * 0.2 * danceW + cheerBounce * 0.15 * cheerW

    const lThigh =
      -stride * thighAmp * w - emoteKnee * 0.55 - 1.52 * sitW - 0.82 * crouchW - 0.52 * jumpW
    const rThigh =
      -opp * thighAmp * w - emoteKnee * 0.55 - 1.52 * sitW - 0.82 * crouchW - 0.52 * jumpW
    const lKnee =
      Math.max(kneeStance, Math.max(0, Math.cos(phase + 0.35)) * kneeSwing + (stride < 0 ? -stride * 0.18 : 0)) * w +
      emoteKnee +
      1.52 * sitW +
      1.42 * crouchW +
      0.82 * jumpW
    const rKnee =
      Math.max(kneeStance, Math.max(0, Math.cos(phase + Math.PI + 0.35)) * kneeSwing + (opp < 0 ? -opp * 0.18 : 0)) * w +
      emoteKnee +
      1.52 * sitW +
      1.42 * crouchW +
      0.82 * jumpW

    if (thighLRef.current) thighLRef.current.rotation.x = lThigh
    if (thighRRef.current) thighRRef.current.rotation.x = rThigh
    if (calfLRef.current) calfLRef.current.rotation.x = lKnee
    if (calfRRef.current) calfRRef.current.rotation.x = rKnee
    if (footLRef.current) {
      footLRef.current.rotation.x = ((-lThigh - lKnee) * 0.6 + (stride < -0.3 ? 0.22 : 0)) * w
    }
    if (footRRef.current) {
      footRRef.current.rotation.x = ((-rThigh - rKnee) * 0.6 + (opp < -0.3 ? 0.22 : 0)) * w
    }
  })

  const totalScale = scale * style.scale
  const hipX = style.hipWidth
  const shX = style.shoulderWidth

  return (
    <group
      ref={avatarRootRef}
      scale={totalScale}
      name={`procedural-avatar-${avatarId}`}
    >
      {/* Hips (bassin) */}
      <group ref={hipsRef} position={[0, 0.89, 0]}>
        <mesh geometry={geo.pelvis} material={mats.pants} scale={[style.torsoWidth, 1, 1]} />
        {/* Ceinture + boucle métallique */}
        <mesh
          geometry={geo.belt}
          material={mats.dark}
          position={[0, 0.068, 0]}
          scale={[1.14 * style.torsoWidth, 1, 0.78]}
        />
        <mesh position={[0, 0.068, 0.108]} material={mats.metal}>
          <boxGeometry args={[0.07, 0.048, 0.025]} />
        </mesh>

        {/* Spine -> Chest */}
        <group ref={spineRef} position={[0, 0.07, 0]}>
          <group ref={chestRef}>
            <mesh
              geometry={geo.torso}
              material={mats.top}
              scale={[style.torsoWidth, 1, 1]}
            />
            {/* Col superposé + liseré lumineux subtil */}
            <mesh geometry={geo.collar} material={mats.dark} position={[0, 0.44, 0]} />
            <mesh position={[0, 0.34, 0.112]} material={mats.accent}>
              <boxGeometry args={[0.085, 0.024, 0.018]} />
            </mesh>
            {/* Insigne personnel visible depuis la caméra à la troisième personne. */}
            <group position={[0, 0.32, -0.119]} rotation={[0, Math.PI, 0]}>
              <mesh material={mats.personal}>
                <ringGeometry args={[0.048, 0.069, avatarId === 'imp' ? 3 : avatarId.startsWith('orc') ? 4 : 6]} />
              </mesh>
              <mesh material={mats.personal} rotation={[0, 0, Math.PI / 4]}>
                <boxGeometry args={[0.035, 0.035, 0.012]} />
              </mesh>
            </group>
            {[-1, 1].map((side) => (
              <mesh
                key={side}
                position={[side * 0.105 * style.torsoWidth, 0.39, -0.077]}
                rotation={[0, side * -0.35, side * -0.2]}
                material={mats.personal}
              >
                <boxGeometry args={[0.065, 0.014, 0.012]} />
              </mesh>
            ))}
            {/* Point d'attache dos (ailes holo) */}
            <group ref={setChestBone} position={[0, 0.32, 0]} />

            {/* Cou & Tête */}
            <group ref={neckRef} position={[0, 0.46, 0]}>
              <mesh geometry={geo.neck} material={mats.skin} position={[0, 0.05, 0]} />

              <group ref={headRef} position={[0, 0.165, 0]}>
                <mesh geometry={geo.head} material={mats.skin} scale={[0.92, 1.06, 0.98]} />

                {/* Yeux détaillés */}
                <mesh geometry={geo.eye} material={mats.eyeWhite} position={[-0.046, 0.015, 0.114]} scale={[1, 0.82, 0.5]} />
                <mesh geometry={geo.eye} material={mats.eyeWhite} position={[0.046, 0.015, 0.114]} scale={[1, 0.82, 0.5]} />
                <mesh geometry={geo.iris} material={mats.eyes} position={[-0.046, 0.015, 0.125]} />
                <mesh geometry={geo.iris} material={mats.eyes} position={[0.046, 0.015, 0.125]} />
                <mesh geometry={geo.pupil} material={mats.dark} position={[-0.046, 0.015, 0.132]} />
                <mesh geometry={geo.pupil} material={mats.dark} position={[0.046, 0.015, 0.132]} />
                <mesh geometry={geo.nose} material={mats.skin} position={[0, -0.018, 0.12]} scale={[0.72, 0.9, 0.65]} />
                <mesh geometry={geo.mouth} material={mats.mouth} position={[0, -0.055, 0.122]} />
                {/* Sourcils */}
                <mesh position={[-0.046, 0.048, 0.116]} rotation={[0, 0, 0.08]} material={mats.hair}>
                  <boxGeometry args={[0.042, 0.012, 0.014]} />
                </mesh>
                <mesh position={[0.046, 0.048, 0.116]} rotation={[0, 0, -0.08]} material={mats.hair}>
                  <boxGeometry args={[0.042, 0.012, 0.014]} />
                </mesh>

                {/* Lunettes fines (MAMA Street / inspiré mamaanime.glb) */}
                {style.hasGlasses && (
                  <group position={[0, 0.015, 0.128]}>
                    <mesh position={[-0.046, 0, 0]} material={mats.dark}>
                      <boxGeometry args={[0.068, 0.04, 0.012]} />
                    </mesh>
                    <mesh position={[0.046, 0, 0]} material={mats.dark}>
                      <boxGeometry args={[0.068, 0.04, 0.012]} />
                    </mesh>
                    <mesh position={[0, 0.008, 0]} material={mats.dark}>
                      <boxGeometry args={[0.028, 0.01, 0.012]} />
                    </mesh>
                    <mesh position={[-0.046, 0, 0.007]} material={mats.metal}>
                      <boxGeometry args={[0.056, 0.028, 0.004]} />
                    </mesh>
                    <mesh position={[0.046, 0, 0.007]} material={mats.metal}>
                      <boxGeometry args={[0.056, 0.028, 0.004]} />
                    </mesh>
                    <mesh position={[-0.095, 0.004, -0.068]} material={mats.dark}>
                      <boxGeometry args={[0.01, 0.01, 0.14]} />
                    </mesh>
                    <mesh position={[0.095, 0.004, -0.068]} material={mats.dark}>
                      <boxGeometry args={[0.01, 0.01, 0.14]} />
                    </mesh>
                  </group>
                )}

                {/* Barbe courte sculptée (MAMA Street & Athlète) */}
                {style.hasBeard && (
                  <mesh position={[0, -0.072, 0.072]} scale={[0.92, 0.56, 0.72]} material={mats.hair}>
                    <sphereGeometry args={[0.104, 12, 8, 0, Math.PI * 2, Math.PI * 0.45, Math.PI * 0.55]} />
                  </mesh>
                )}

                {/* Défenses (Orcs) */}
                {style.hasTusks && (
                  <>
                    <mesh position={[-0.032, -0.058, 0.12]} rotation={[-0.35, 0, 0.18]} material={mats.ivory}>
                      <coneGeometry args={[0.012, 0.045, 5]} />
                    </mesh>
                    <mesh position={[0.032, -0.058, 0.12]} rotation={[-0.35, 0, -0.18]} material={mats.ivory}>
                      <coneGeometry args={[0.012, 0.045, 5]} />
                    </mesh>
                  </>
                )}

                {/* Oreilles pointues (Elfes, Imp, Puglin) */}
                {style.hasPointedEars && (
                  <>
                    <mesh
                      geometry={geo.ear}
                      material={mats.skin}
                      position={[-0.13, 0.012, -0.01]}
                      rotation={[0.1, 0, 1.25]}
                    />
                    <mesh
                      geometry={geo.ear}
                      material={mats.skin}
                      position={[0.13, 0.012, -0.01]}
                      rotation={[0.1, 0, -1.25]}
                    />
                  </>
                )}

                {/* Cornes (Imp) */}
                {style.hasHorns && (
                  <>
                    <mesh
                      geometry={geo.horn}
                      material={mats.dark}
                      position={[-0.068, 0.145, 0.015]}
                      rotation={[-0.25, 0, 0.35]}
                    />
                    <mesh
                      geometry={geo.horn}
                      material={mats.dark}
                      position={[0.068, 0.145, 0.015]}
                      rotation={[-0.25, 0, -0.35]}
                    />
                  </>
                )}

                {/* Coiffure modulaire selon l'archétype */}
                <mesh
                  geometry={geo.hairCap}
                  material={mats.hair}
                  position={[0, 0.025, -0.01]}
                  scale={[0.96, 1.04, 1.02]}
                />
                {style.hairStyle === 'long' && (
                  <mesh position={[0, -0.09, -0.105]} material={mats.hair}>
                    <boxGeometry args={[0.2, 0.28, 0.08]} />
                  </mesh>
                )}
                {style.hairStyle === 'mohawk' && (
                  <>
                    <mesh geometry={geo.hairSpike} material={mats.hair} position={[0, 0.18, 0.04]} rotation={[0.1, 0, 0]} />
                    <mesh geometry={geo.hairSpike} material={mats.hair} position={[0, 0.17, -0.04]} rotation={[-0.25, 0, 0]} />
                  </>
                )}
                {style.hairStyle === 'braid' && (
                  <mesh position={[0, -0.08, -0.125]} rotation={[0.2, 0, 0]} material={mats.hair}>
                    <capsuleGeometry args={[0.036, 0.22, 5, 8]} />
                  </mesh>
                )}
                {style.hairStyle === 'crest' && (
                  <mesh geometry={geo.hairSpike} material={mats.accent} position={[0, 0.165, 0.02]} rotation={[0.2, 0, 0]} />
                )}

                {/* Point d'attache tête (visière, couronne) */}
                <group ref={setHeadBone} position={[0, -0.14, 0]} />
              </group>
            </group>

            {/* Bras gauche */}
            <group ref={armLRef} position={[shX, 0.39, 0]}>
              <mesh geometry={geo.joint} material={style.bareUpperArms ? mats.skin : mats.top} />
              <mesh geometry={geo.upperArm} material={style.bareUpperArms ? mats.skin : mats.top} position={[0, -0.14, 0]} />
              <group ref={foreArmLRef} position={[0, -0.28, 0]}>
                <mesh geometry={geo.joint} material={style.bareUpperArms ? mats.skin : mats.metal} scale={0.78} />
                <mesh geometry={geo.lowerArm} material={mats.skin} position={[0, -0.13, 0]} />
                <group ref={handLRef} position={[0, -0.26, 0]}>
                  <mesh geometry={geo.hand} material={mats.skin} position={[0, -0.035, 0]} />
                </group>
              </group>
            </group>

            {/* Bras droit */}
            <group ref={armRRef} position={[-shX, 0.39, 0]}>
              <mesh geometry={geo.joint} material={style.bareUpperArms ? mats.skin : mats.top} />
              <mesh geometry={geo.upperArm} material={style.bareUpperArms ? mats.skin : mats.top} position={[0, -0.14, 0]} />
              <group ref={foreArmRRef} position={[0, -0.28, 0]}>
                <mesh geometry={geo.joint} material={style.bareUpperArms ? mats.skin : mats.metal} scale={0.78} />
                <mesh geometry={geo.lowerArm} material={mats.skin} position={[0, -0.13, 0]} />
                <group ref={handRRef} position={[0, -0.26, 0]}>
                  <mesh geometry={geo.hand} material={mats.skin} position={[0, -0.035, 0]} />
                  {/* Point d'attache arme */}
                  <group
                    ref={setHandBone}
                    position={[0, -0.04, 0]}
                    quaternion={AVATAR_HAND_ANCHOR_QUATERNION}
                  />
                </group>
              </group>
            </group>
          </group>
        </group>

        {/* Jambe gauche */}
        <group ref={thighLRef} position={[hipX, -0.02, 0]}>
          <mesh geometry={geo.thigh} material={mats.pants} />
          <group ref={calfLRef} position={[0, -0.39, 0]}>
            <mesh geometry={geo.joint} material={mats.dark} scale={0.95} />
            <mesh geometry={geo.calf} material={mats.pants} />
            <group ref={footLRef} position={[0, -0.39, 0]}>
              <mesh geometry={geo.boot} material={mats.boots} position={[0, -0.028, 0.045]} />
              <mesh geometry={geo.sole} material={style.sneakerAccent ? mats.accent : mats.dark} position={[0, -0.075, 0.045]} />
            </group>
          </group>
        </group>

        {/* Jambe droite */}
        <group ref={thighRRef} position={[-hipX, -0.02, 0]}>
          <mesh geometry={geo.thigh} material={mats.pants} />
          <group ref={calfRRef} position={[0, -0.39, 0]}>
            <mesh geometry={geo.joint} material={mats.dark} scale={0.95} />
            <mesh geometry={geo.calf} material={mats.pants} />
            <group ref={footRRef} position={[0, -0.39, 0]}>
              <mesh geometry={geo.boot} material={mats.boots} position={[0, -0.028, 0.045]} />
              <mesh geometry={geo.sole} material={style.sneakerAccent ? mats.accent : mats.dark} position={[0, -0.075, 0.045]} />
            </group>
          </group>
        </group>
      </group>

      {/* Armes et accessoires attachés directement aux os réels */}
      <AvatarAttachments
        handBone={handBone}
        headBone={headBone}
        backBone={chestBone}
        legScale={1}
        rangeWeaponId={resolvedRangeWeaponId}
        weaponShape={weaponItem?.category === 'weapon' ? weaponItem.weaponShape : undefined}
        weaponColor={weaponItem?.color}
        weaponEmissive={weaponItem?.emissive}
        weaponEmissiveIntensity={weaponItem?.emissiveIntensity}
        accessoryShape={accessoryItem?.category === 'accessory' ? accessoryItem.accessoryShape : undefined}
        accessoryColor={accessoryItem?.color}
        accessoryEmissive={accessoryItem?.emissive}
        accessoryEmissiveIntensity={accessoryItem?.emissiveIntensity}
      />
    </group>
  )
}
