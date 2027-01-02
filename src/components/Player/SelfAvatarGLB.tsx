import { Component, Suspense, useEffect, useMemo, useRef, type ReactNode } from 'react'
import { useFrame } from '@react-three/fiber'
import { useGLTF } from '@react-three/drei'
import {
  Color,
  Mesh,
  MeshStandardMaterial,
  Object3D,
  Quaternion,
  Vector3,
  type Bone,
} from 'three'
import { clone as cloneSkeleton } from 'three/examples/jsm/utils/SkeletonUtils.js'
import { getShopItem } from '../../data/shopCatalog'
import { isRangedWeaponId, type RangedWeaponId } from '../../procedural/weaponStats'
import { AvatarAttachments } from './AvatarAttachments'
import { AVATAR_HAND_ANCHOR_QUATERNION } from './avatarHandAnchor'
import { ProceduralAvatar, type AvatarAnim } from './ProceduralAvatar'

const SELF_AVATAR_URL = '/models/mama_self.glb'

interface BoneRecord {
  bone: Bone
  restLocalQuat: Quaternion
  restWorldQuat: Quaternion
  restWorldQuatInv: Quaternion
}

interface RigMap {
  hips?: BoneRecord
  hipsRestY: number
  hipsRestZ: number
  spine?: BoneRecord
  spine1?: BoneRecord
  spine2?: BoneRecord
  neck?: BoneRecord
  head?: BoneRecord
  armL?: BoneRecord
  armR?: BoneRecord
  foreArmL?: BoneRecord
  foreArmR?: BoneRecord
  handL?: BoneRecord
  handR?: BoneRecord
  upLegL?: BoneRecord
  upLegR?: BoneRecord
  legL?: BoneRecord
  legR?: BoneRecord
  footL?: BoneRecord
  footR?: BoneRecord
}

// Variables scratch module-level (zéro allocation dans useFrame)
const AXIS_X = new Vector3(1, 0, 0)
const AXIS_Y = new Vector3(0, 1, 0)
const AXIS_Z = new Vector3(0, 0, 1)
const qTmpA = new Quaternion()
const qTmpB = new Quaternion()
const qTmpC = new Quaternion()
const qWorldDelta = new Quaternion()
const qLocalDelta = new Quaternion()

function applyWorldDelta(rec: BoneRecord | undefined, worldDelta: Quaternion): void {
  if (!rec) return
  // qLocalDelta = qRestWorld^-1 * qWorldDelta * qRestWorld
  qLocalDelta.copy(rec.restWorldQuatInv).multiply(worldDelta).multiply(rec.restWorldQuat)
  rec.bone.quaternion.copy(rec.restLocalQuat).multiply(qLocalDelta)
}

function setAxisRot(out: Quaternion, axis: Vector3, angle: number): Quaternion {
  return out.setFromAxisAngle(axis, angle)
}

function setWorldXYZ(out: Quaternion, rx: number, ry: number, rz: number): Quaternion {
  setAxisRot(qTmpA, AXIS_X, rx)
  setAxisRot(qTmpB, AXIS_Y, ry)
  setAxisRot(qTmpC, AXIS_Z, rz)
  return out.copy(qTmpB).multiply(qTmpA).multiply(qTmpC)
}

class SelfAvatarErrorBoundary extends Component<
  { fallback: ReactNode; children: ReactNode },
  { hasError: boolean }
> {
  state = { hasError: false }

  static getDerivedStateFromError(): { hasError: boolean } {
    return { hasError: true }
  }

  render() {
    if (this.state.hasError) return this.props.fallback
    return this.props.children
  }
}

export interface SelfAvatarGLBProps {
  anim: AvatarAnim
  color?: string
  outfitId?: string
  weaponId?: string
  accessoryId?: string
  activeRangeWeaponId?: RangedWeaponId | null
  recoilTrigger?: number
  scale?: number
}

function SelfAvatarInner({
  anim,
  outfitId = '',
  weaponId = '',
  accessoryId = '',
  activeRangeWeaponId = null,
  recoilTrigger = 0,
  scale = 1,
}: SelfAvatarGLBProps) {
  const { scene } = useGLTF(SELF_AVATAR_URL)

  // Clone indépendant du squelette + capture de la T-pose + points d'ancrage (local + distants)
  const { clonedScene, initialRig, handBone, headBone, backBone } = useMemo(() => {
    const clone = cloneSkeleton(scene)
    clone.traverse((obj) => {
      if (obj instanceof Mesh) {
        obj.frustumCulled = true
      }
    })

    clone.updateMatrixWorld(true)
    const rootWorldQuatInv = new Quaternion()
    clone.getWorldQuaternion(rootWorldQuatInv).invert()

    const byName = new Map<string, Bone>()
    clone.traverse((obj) => {
      if ((obj as Bone).isBone) {
        byName.set(obj.name, obj as Bone)
      }
    })

    const makeRec = (name: string): BoneRecord | undefined => {
      const bone = byName.get(name)
      if (!bone) return undefined
      const restWorldQuat = new Quaternion()
      bone.getWorldQuaternion(restWorldQuat)
      restWorldQuat.premultiply(rootWorldQuatInv)
      return {
        bone,
        restLocalQuat: bone.quaternion.clone(),
        restWorldQuat,
        restWorldQuatInv: restWorldQuat.clone().invert(),
      }
    }

    const hipsRec = makeRec('Hips')
    const builtRig: RigMap = {
      hips: hipsRec,
      hipsRestY: hipsRec ? hipsRec.bone.position.y : 0.984,
      hipsRestZ: hipsRec ? hipsRec.bone.position.z : 0.005,
      spine: makeRec('Spine'),
      spine1: makeRec('Spine1'),
      spine2: makeRec('Spine2'),
      neck: makeRec('Neck'),
      head: makeRec('Head'),
      armL: makeRec('LeftArm'),
      armR: makeRec('RightArm'),
      foreArmL: makeRec('LeftForeArm'),
      foreArmR: makeRec('RightForeArm'),
      handL: makeRec('LeftHand'),
      handR: makeRec('RightHand'),
      upLegL: makeRec('LeftUpLeg'),
      upLegR: makeRec('RightUpLeg'),
      legL: makeRec('LeftLeg'),
      legR: makeRec('RightLeg'),
      footL: makeRec('LeftFoot'),
      footR: makeRec('RightFoot'),
    }

    // Crée un ancrage orienté proprement sur RightHand pour pointer armes/épées vers l'avant
    const rHand = byName.get('RightHand') ?? null
    let anchor: Object3D | null = null
    if (rHand) {
      anchor = new Object3D()
      anchor.name = 'mama-self-hand-anchor'
      anchor.position.set(0, 0.09, 0.03)
      anchor.quaternion.copy(AVATAR_HAND_ANCHOR_QUATERNION)
      rHand.add(anchor)
    }

    return {
      clonedScene: clone,
      initialRig: builtRig,
      handBone: anchor,
      headBone: byName.get('Head') ?? null,
      backBone: byName.get('Spine2') ?? byName.get('Spine1') ?? null,
    }
  }, [scene])

  const rootRef = useRef<Object3D | null>(null)
  const rigRef = useRef<RigMap | null>(null)

  useEffect(() => {
    rigRef.current = initialRig
    return () => {
      rigRef.current = null
    }
  }, [initialRig])

  // Applique la teinte du costume sur la tenue (avaturn_look_0) uniquement si un costume est actif
  useEffect(() => {
    const outfit = getShopItem(outfitId)
    const hasOutfit = outfit?.category === 'outfit'
    const tint = hasOutfit ? new Color(outfit.tintColor ?? '#ffffff') : new Color('#ffffff')
    const em = hasOutfit && outfit.emissive ? new Color(outfit.emissive) : new Color('#000000')
    const emInt = hasOutfit ? (outfit.emissiveIntensity ?? 0.14) : 0

    const disposables: MeshStandardMaterial[] = []
    const origMaterials: Array<{ mesh: Mesh; mat: MeshStandardMaterial }> = []

    clonedScene.traverse((obj) => {
      if (!(obj instanceof Mesh) || !obj.name.includes('look')) return
      if (obj.material instanceof MeshStandardMaterial) {
        origMaterials.push({ mesh: obj, mat: obj.material })
        if (hasOutfit) {
          const mat = obj.material.clone()
          mat.color.copy(tint)
          mat.emissive.copy(em)
          mat.emissiveIntensity = emInt
          obj.material = mat
          disposables.push(mat)
        }
      }
    })

    return () => {
      for (const entry of origMaterials) {
        entry.mesh.material = entry.mat
      }
      for (const mat of disposables) {
        mat.dispose()
      }
    }
  }, [clonedScene, outfitId])

  // Poids d'animation lissés (zéro allocation par frame)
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

  const weaponItem = getShopItem(weaponId)
  const accessoryItem = getShopItem(accessoryId)
  const resolvedRangeWeaponId: RangedWeaponId | null =
    activeRangeWeaponId ?? (isRangedWeaponId(weaponId) ? weaponId : null)

  useFrame((_state, delta) => {
    const rig = rigRef.current
    if (!rig) return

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
    if (rootRef.current) rootRef.current.rotation.x = (Math.PI / 2) * crawlWRef.current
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

    // Bassin (debout y = hipsRestY, assis -0.39 m pour reposer sur le canapé)
    if (rig.hips) {
      const bob =
        (-Math.pow(Math.abs(stride), 1.4) * (0.042 + 0.024 * r) + 0.008 * r) * w +
        breath * 0.006 * (idleW + sitW) +
        danceBounce * 0.036 * danceW +
        cheerBounce * 0.06 * cheerW
      rig.hips.bone.position.y = rig.hipsRestY - 0.39 * sitW - 0.24 * crouchW + 0.04 * jumpW + bob
      rig.hips.bone.position.z = rig.hipsRestZ - 0.05 * sitW
      setWorldXYZ(
        qWorldDelta,
        (0.035 + 0.05 * r) * w + 0.12 * crouchW - 0.06 * sitW - 0.03 * cheerW,
        stride * (0.1 + 0.05 * r) * w + danceBeat * 0.18 * danceW,
        cosP * 0.03 * w + danceBeat * 0.06 * danceW,
      )
      applyWorldDelta(rig.hips, qWorldDelta)
    }

    // Colonne & Buste
    setWorldXYZ(
      qWorldDelta,
      (0.03 + 0.05 * r) * w + breath * 0.014 * (idleW + sitW) - 0.05 * sitW,
      opp * (0.06 + 0.03 * r) * w - danceBeat * 0.12 * danceW,
      -cosP * 0.018 * w - danceBeat * 0.04 * danceW,
    )
    applyWorldDelta(rig.spine, qWorldDelta)
    applyWorldDelta(rig.spine1, qWorldDelta)

    setWorldXYZ(
      qWorldDelta,
      (0.02 + 0.04 * r) * w + breath * 0.018 * (idleW + sitW) - 0.04 * cheerW,
      opp * (0.07 + 0.04 * r) * w - danceBeat * 0.08 * danceW + 0.07 * waveW,
      -cosP * 0.015 * w,
    )
    applyWorldDelta(rig.spine2, qWorldDelta)

    // Cou & Tête
    setWorldXYZ(
      qWorldDelta,
      -(0.03 + 0.04 * r) * w + 0.04 * sitW - 0.03 * cheerW,
      stride * 0.025 * w,
      danceBeat * 0.04 * danceW,
    )
    applyWorldDelta(rig.neck, qWorldDelta)

    setWorldXYZ(
      qWorldDelta,
      -(0.02 + 0.04 * r) * w - breath * 0.01 * (idleW + sitW) + 0.04 * sitW - 0.05 * cheerW,
      Math.sin(t * 0.65) * 0.05 * idleW +
        Math.sin(t * 0.45) * 0.12 * sitW +
        Math.sin(t * 2.5) * 0.05 * waveW,
      danceBeat * 0.06 * danceW - 0.04 * waveW,
    )
    applyWorldDelta(rig.head, qWorldDelta)

    // Bras en T-pose (LeftArm pointe +X : -1.36 rad autour de Z baisse le bras ; RightArm pointe -X : +1.36 rad baisse)
    const armSwing = 0.48 + 0.34 * r
    const lLowerZ =
      (-1.38 + breath * 0.028 * idleW) * (idleW + w + waveW + sitW) +
      (-0.35 + danceBeat * 0.42) * danceW +
      (0.88 + cheerBounce * 0.14) * cheerW +
      1.05 * jumpW -
      0.18 * crouchW
    const lSwingX = -opp * armSwing * w - 0.38 * sitW - 0.18 * danceW - 0.2 * cheerW
    // Applique abaissement Z puis balancement avant/arrière X
    setAxisRot(qTmpA, AXIS_X, lSwingX)
    setAxisRot(qTmpC, AXIS_Z, lLowerZ)
    qWorldDelta.copy(qTmpA).multiply(qTmpC)
    applyWorldDelta(rig.armL, qWorldDelta)

    const rLowerZ =
      (1.38 - breath * 0.028 * idleW) * (idleW + w + sitW) * (1 - aimW) +
      1.42 * aimW +
      -1.05 * jumpW +
      0.18 * crouchW +
      (-0.85 + waveOsc * 0.1) * waveW +
      (0.35 + danceBeat * 0.42) * danceW +
      (-0.88 - cheerBounce * 0.14) * cheerW
    const rSwingX =
      -stride * armSwing * w * (1 - aimW * 0.9) -
      (1.42 + rec * 0.22) * aimW -
      0.16 * crouchW -
      0.38 * sitW -
      0.24 * waveW -
      0.18 * danceW -
      0.2 * cheerW
    setAxisRot(qTmpA, AXIS_X, rSwingX)
    setAxisRot(qTmpC, AXIS_Z, rLowerZ)
    qWorldDelta.copy(qTmpA).multiply(qTmpC)
    applyWorldDelta(rig.armR, qWorldDelta)

    // Avant-bras (flexion coude en T-pose : Y négatif à gauche, Y positif à droite)
    const elbowBase = 0.18 + 0.1 * w + 0.42 * r
    const lElbow =
      (elbowBase + Math.max(0, opp) * 0.34 * w) * (idleW + w + waveW) +
      0.92 * sitW +
      (0.65 + danceBounce * 0.22) * danceW +
      0.2 * cheerW
    setAxisRot(qWorldDelta, AXIS_Y, -lElbow)
    applyWorldDelta(rig.foreArmL, qWorldDelta)

    const rElbow =
      (elbowBase + Math.max(0, stride) * 0.34 * w) * (idleW + w) * (1 - aimW) +
      (0.12 + rec * 0.16) * aimW +
      0.92 * sitW +
      (0.45 + waveOsc * 0.26) * waveW +
      (0.65 + danceBounce * 0.22) * danceW +
      0.2 * cheerW
    setWorldXYZ(qWorldDelta, 0, rElbow, waveOsc * 0.28 * waveW)
    applyWorldDelta(rig.foreArmR, qWorldDelta)

    // Jambes : cuisses (avant = X négatif), genoux (pli arrière = X positif), chevilles
    const thighAmp = 0.46 + 0.28 * r
    const kneeSwing = 0.7 + 0.4 * r
    const kneeStance = 0.05 + 0.08 * r
    const emoteKnee = danceBounce * 0.18 * danceW + cheerBounce * 0.14 * cheerW

    const lThigh =
      -stride * thighAmp * w - emoteKnee * 0.55 - 1.52 * sitW - 0.82 * crouchW - 0.52 * jumpW
    const rThigh =
      -opp * thighAmp * w - emoteKnee * 0.55 - 1.52 * sitW - 0.82 * crouchW - 0.52 * jumpW
    const lKnee =
      Math.max(
        kneeStance,
        Math.max(0, Math.cos(phase + 0.35)) * kneeSwing + (stride < 0 ? -stride * 0.16 : 0),
      ) *
        w +
      emoteKnee +
      1.52 * sitW +
      1.42 * crouchW +
      0.82 * jumpW
    const rKnee =
      Math.max(
        kneeStance,
        Math.max(0, Math.cos(phase + Math.PI + 0.35)) * kneeSwing + (opp < 0 ? -opp * 0.16 : 0),
      ) *
        w +
      emoteKnee +
      1.52 * sitW +
      1.42 * crouchW +
      0.82 * jumpW

    setAxisRot(qWorldDelta, AXIS_X, lThigh)
    applyWorldDelta(rig.upLegL, qWorldDelta)
    setAxisRot(qWorldDelta, AXIS_X, rThigh)
    applyWorldDelta(rig.upLegR, qWorldDelta)

    setAxisRot(qWorldDelta, AXIS_X, lKnee)
    applyWorldDelta(rig.legL, qWorldDelta)
    setAxisRot(qWorldDelta, AXIS_X, rKnee)
    applyWorldDelta(rig.legR, qWorldDelta)

    setAxisRot(qWorldDelta, AXIS_X, ((-lThigh - lKnee) * 0.55 + (stride < -0.3 ? 0.2 : 0)) * w)
    applyWorldDelta(rig.footL, qWorldDelta)
    setAxisRot(qWorldDelta, AXIS_X, ((-rThigh - rKnee) * 0.55 + (opp < -0.3 ? 0.2 : 0)) * w)
    applyWorldDelta(rig.footR, qWorldDelta)
  })

  return (
    <group
      ref={rootRef}
      scale={scale}
      name="mama-self-avatar-glb"
    >
      <primitive object={clonedScene} />

      <AvatarAttachments
        handBone={handBone}
        headBone={headBone}
        backBone={backBone}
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

// Charge /models/mama_self.glb uniquement quand mama_self est équipé (repli propre sur ProceduralAvatar)
export function SelfAvatarGLB(props: SelfAvatarGLBProps) {
  const fallback = (
    <ProceduralAvatar
      anim={props.anim}
      avatarId="mama_self"
      color={props.color}
      outfitId={props.outfitId}
      weaponId={props.weaponId}
      accessoryId={props.accessoryId}
      activeRangeWeaponId={props.activeRangeWeaponId}
      recoilTrigger={props.recoilTrigger}
      scale={props.scale}
    />
  )

  return (
    <SelfAvatarErrorBoundary fallback={fallback}>
      <Suspense fallback={fallback}>
        <SelfAvatarInner {...props} />
      </Suspense>
    </SelfAvatarErrorBoundary>
  )
}
