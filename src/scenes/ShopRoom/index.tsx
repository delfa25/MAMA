import { useEffect, useMemo, useRef, useState, type RefObject } from 'react'
import { useFrame, type ThreeEvent } from '@react-three/fiber'
import { MeshReflectorMaterial } from '@react-three/drei'
import { useXR } from '@react-three/xr'
import {
  CanvasTexture,
  DoubleSide,
  InstancedMesh,
  LinearFilter,
  Object3D,
  SRGBColorSpace,
  type Group,
  type Mesh,
  type Points,
} from 'three'
import { Portal } from '../../components/Scene/Portal'
import { DestinationIdentity } from '../../components/Scene/DestinationIdentity'
import { AvatarModel } from '../../components/Player/AvatarModel'
import { AccessoryMesh, WeaponMesh } from '../../components/Player/AvatarAttachments'
import { useProceduralTextureSet } from '../../procedural/useProceduralTextureSet'
import { useGraphicsQuality } from '../../state/graphicsQuality'
import { ArchitecturalWall, WindowBayWall } from '../../procedural/architecture'
import {
  RARITY_COLORS,
  SHOP_CATALOG,
  type ShopItem,
} from '../../data/shopCatalog'
import type { EconomyState } from '../../state/economyStore'

export interface ShopRoomProps {
  playerRef: RefObject<Group | null>
  cooldownUntilRef: RefObject<number>
  economy: EconomyState
  selectedItemId: string | null
  hoveredItemId: string | null
  onSelectItem: (itemId: string | null) => void
  onHoverItem: (itemId: string | null) => void
  onProximityItem: (itemId: string | null) => void
  onExit: () => void
}

const SHOP_RETURN_PORTAL_POS: [number, number, number] = [0, 0, -6]
const PROXIMITY_RADIUS_SQ = 2.15 * 2.15
const SHOWROOM_DUST_COUNT = 55

interface DisplaySlot {
  item: ShopItem
  position: [number, number, number]
  rotationY: number
}

// Disposition spacieuse en 4 ailes bien espacées (couloirs de 4 à 6 m entre catégories)
function buildDisplaySlots(): DisplaySlot[] {
  const skins = SHOP_CATALOG.filter((i) => i.category === 'skin' && i.id !== 'skin_mama_self')
  const costumes = SHOP_CATALOG.filter((i) => i.category === 'outfit')
  const weapons = SHOP_CATALOG.filter((i) => i.category === 'weapon')
  const accessories = SHOP_CATALOG.filter((i) => i.category === 'accessory')

  const slots: DisplaySlot[] = []

  // Zone SKINS (galerie centrale avant) : 2 rangées de 4 socles espacés
  const skinCoords: ReadonlyArray<{ pos: [number, number, number]; yaw: number }> = [
    { pos: [-5.0, 0, -1.2], yaw: Math.PI * 0.58 },
    { pos: [-5.0, 0, 2.5], yaw: Math.PI * 0.58 },
    { pos: [-5.0, 0, 6.2], yaw: Math.PI * 0.58 },
    { pos: [-5.0, 0, 9.9], yaw: Math.PI * 0.58 },
    { pos: [5.0, 0, -1.2], yaw: -Math.PI * 0.58 },
    { pos: [5.0, 0, 2.5], yaw: -Math.PI * 0.58 },
    { pos: [5.0, 0, 6.2], yaw: -Math.PI * 0.58 },
    { pos: [5.0, 0, 9.9], yaw: -Math.PI * 0.58 },
  ]
  skins.forEach((item, i) => {
    const cfg = skinCoords[i]
    if (cfg) slots.push({ item, position: cfg.pos, rotationY: cfg.yaw })
  })

  // Aile COSTUMES (gauche, séparée par une large allée de ~5.5 m)
  const outfitCoords: ReadonlyArray<[number, number, number]> = [
    [-13.8, 0, 0.8],
    [-13.8, 0, 5.4],
    [-13.8, 0, 10.0],
  ]
  costumes.forEach((item, i) => {
    const pos = outfitCoords[i]
    if (pos) slots.push({ item, position: pos, rotationY: Math.PI * 0.5 })
  })

  // Aile ACCESSOIRES (droite, séparée par une large allée de ~5.5 m)
  const accCoords: ReadonlyArray<[number, number, number]> = [
    [13.8, 0, 0.8],
    [13.8, 0, 5.4],
    [13.8, 0, 10.0],
  ]
  accessories.forEach((item, i) => {
    const pos = accCoords[i]
    if (pos) slots.push({ item, position: pos, rotationY: -Math.PI * 0.5 })
  })

  // Galerie ARMES (fond panoramique, 6 emplacements symétriques dont le couteau tactique)
  const weaponCoords: ReadonlyArray<[number, number, number]> = [
    [-10.2, 0, 15.8],
    [-6.1, 0, 16.5],
    [-2.05, 0, 16.9],
    [2.05, 0, 16.9],
    [6.1, 0, 16.5],
    [10.2, 0, 15.8],
  ]
  weapons.forEach((item, i) => {
    const pos = weaponCoords[i]
    if (pos) slots.push({ item, position: pos, rotationY: Math.PI })
  })

  return slots
}

const DISPLAY_SLOTS: readonly DisplaySlot[] = buildDisplaySlots()

function createSignTexture(title: string, color: string): CanvasTexture {
  const c = document.createElement('canvas')
  c.width = 512
  c.height = 128
  const ctx = c.getContext('2d')
  if (ctx) {
    ctx.clearRect(0, 0, c.width, c.height)
    ctx.fillStyle = 'rgba(11, 14, 20, 0.88)'
    ctx.fillRect(8, 12, c.width - 16, c.height - 24)
    ctx.strokeStyle = color
    ctx.lineWidth = 4
    ctx.strokeRect(8, 12, c.width - 16, c.height - 24)
    ctx.fillStyle = color
    ctx.font = 'bold 46px system-ui, sans-serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(title, c.width / 2, c.height / 2 + 2)
  }
  const tex = new CanvasTexture(c)
  tex.colorSpace = SRGBColorSpace
  tex.minFilter = LinearFilter
  tex.magFilter = LinearFilter
  tex.needsUpdate = true
  return tex
}

function CategorySign({
  title,
  color,
  position,
  rotationY = Math.PI,
}: {
  title: string
  color: string
  position: [number, number, number]
  rotationY?: number
}) {
  const texture = useMemo(() => createSignTexture(title, color), [color, title])
  useEffect(() => () => texture.dispose(), [texture])

  return (
    <mesh position={position} rotation={[0, rotationY, 0]}>
      <planeGeometry args={[2.8, 0.7]} />
      <meshBasicMaterial map={texture} transparent toneMapped={false} side={DoubleSide} />
    </mesh>
  )
}

function createPriceTagTexture(
  name: string,
  priceText: string,
  borderColor: string,
  accentColor: string,
): CanvasTexture {
  const c = document.createElement('canvas')
  c.width = 384
  c.height = 112
  const ctx = c.getContext('2d')
  if (ctx) {
    ctx.clearRect(0, 0, c.width, c.height)
    ctx.fillStyle = 'rgba(11, 14, 20, 0.9)'
    ctx.fillRect(6, 6, c.width - 12, c.height - 12)
    ctx.strokeStyle = borderColor
    ctx.lineWidth = 4
    ctx.strokeRect(6, 6, c.width - 12, c.height - 12)

    ctx.fillStyle = '#f8fafc'
    ctx.font = 'bold 28px system-ui, sans-serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(name.slice(0, 18), c.width / 2, 40)

    ctx.fillStyle = accentColor
    ctx.font = 'bold 24px system-ui, sans-serif'
    ctx.fillText(priceText, c.width / 2, 78)
  }
  const tex = new CanvasTexture(c)
  tex.colorSpace = SRGBColorSpace
  tex.minFilter = LinearFilter
  tex.magFilter = LinearFilter
  tex.needsUpdate = true
  return tex
}

function ItemPreview({ item }: { item: ShopItem }) {
  if (item.category === 'skin' && item.avatarId) {
    const scale = item.avatarId === 'puglin' ? 0.95 : 0.76
    return (
      <group scale={scale}>
        <AvatarModel anim="idle" avatarId={item.avatarId} color={item.color} />
      </group>
    )
  }

  if (item.category === 'outfit') {
    return (
      <group position={[0, 0.9, 0]}>
        <mesh>
          <octahedronGeometry args={[0.38, 0]} />
          <meshStandardMaterial
            color={item.tintColor ?? item.color}
            emissive={item.emissive ?? item.color}
            emissiveIntensity={0.95}
            roughness={0.2}
            metalness={0.45}
          />
        </mesh>
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.52, 0.028, 8, 28]} />
          <meshStandardMaterial
            color={item.color}
            emissive={item.emissive ?? item.color}
            emissiveIntensity={1.4}
          />
        </mesh>
      </group>
    )
  }

  if (item.category === 'weapon' && item.weaponShape) {
    return (
      <group position={[0, 0.95, 0]} rotation={[-Math.PI / 3, 0.4, 0]}>
        <group position={[0, -0.1, -0.35]}>
          <WeaponMesh
            shape={item.weaponShape}
            color={item.color}
            emissive={item.emissive ?? item.color}
            emissiveIntensity={item.emissiveIntensity ?? 1.5}
            scale={1.08}
          />
        </group>
      </group>
    )
  }

  if (item.category === 'accessory' && item.accessoryShape) {
    const y = item.accessoryShape === 'holo_wings' ? 0.92 : 0.78
    const s = item.accessoryShape === 'holo_wings' ? 1.05 : 2.1
    return (
      <group position={[0, y, 0]}>
        <AccessoryMesh
          shape={item.accessoryShape}
          color={item.color}
          emissive={item.emissive ?? item.color}
          emissiveIntensity={item.emissiveIntensity ?? 1.0}
          scale={s}
        />
      </group>
    )
  }

  return null
}

function ShopPedestal({
  slot,
  owned,
  equipped,
  isHighlighted,
  onHover,
  onSelect,
}: {
  slot: DisplaySlot
  owned: boolean
  equipped: boolean
  isHighlighted: boolean
  onHover: (id: string | null) => void
  onSelect: (id: string) => void
}) {
  const { item, position, rotationY } = slot
  const turntableRef = useRef<Group | null>(null)
  const ringRef = useRef<Mesh | null>(null)
  const holoRingRef = useRef<Mesh | null>(null)
  const rarityColor = RARITY_COLORS[item.rarity]
  const isGlassCase = item.category !== 'skin'

  const statusText = equipped ? 'ÉQUIPÉ' : owned ? 'POSSÉDÉ' : `${item.price} DLX`
  const statusColor = equipped ? '#00f0ff' : owned ? '#34d399' : '#fbbf24'
  const borderColor = isHighlighted ? '#00f0ff' : equipped ? '#00f0ff' : rarityColor

  const tagTexture = useMemo(
    () => createPriceTagTexture(item.name, statusText, borderColor, statusColor),
    [borderColor, item.name, statusColor, statusText],
  )
  useEffect(() => () => tagTexture.dispose(), [tagTexture])

  useFrame((_state, delta) => {
    const dt = Math.min(delta, 0.05)
    if (turntableRef.current) {
      turntableRef.current.rotation.y += dt * (isHighlighted ? 1.15 : 0.45)
    }
    if (ringRef.current) {
      const targetScale = isHighlighted ? 1.12 : 1.0
      ringRef.current.scale.x += (targetScale - ringRef.current.scale.x) * Math.min(1, dt * 8)
      ringRef.current.scale.y += (targetScale - ringRef.current.scale.y) * Math.min(1, dt * 8)
    }
    if (holoRingRef.current) {
      holoRingRef.current.rotation.z += dt * 1.4
    }
  })

  const handlePointerOver = (event: ThreeEvent<PointerEvent>) => {
    event.stopPropagation()
    document.body.style.cursor = 'pointer'
    onHover(item.id)
  }

  const handlePointerOut = (event: ThreeEvent<PointerEvent>) => {
    event.stopPropagation()
    document.body.style.cursor = 'auto'
    onHover(null)
  }

  const handleClick = (event: ThreeEvent<MouseEvent>) => {
    event.stopPropagation()
    onSelect(item.id)
  }

  return (
    <group
      position={position}
      rotation={[0, rotationY, 0]}
      name={`shop-pedestal-${item.id}`}
      onPointerOver={handlePointerOver}
      onPointerOut={handlePointerOut}
      onClick={handleClick}
    >
      {/* Socle showroom laqué / métal */}
      <mesh position={[0, 0.14, 0]}>
        <cylinderGeometry args={[0.78, 0.88, 0.28, 24]} />
        <meshStandardMaterial
          color={isHighlighted ? '#1e293b' : '#0f172a'}
          metalness={0.72}
          roughness={0.22}
        />
      </mesh>
      <mesh position={[0, 0.285, 0]}>
        <cylinderGeometry args={[0.74, 0.74, 0.02, 24]} />
        <meshStandardMaterial color="#334155" metalness={0.85} roughness={0.18} />
      </mesh>

      {/* Anneau lumineux de rareté / survol */}
      <mesh ref={ringRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
        <ringGeometry args={[0.88, 1.02, 32]} />
        <meshStandardMaterial
          color={borderColor}
          emissive={borderColor}
          emissiveIntensity={isHighlighted ? 2.1 : equipped ? 1.5 : 0.85}
          side={DoubleSide}
        />
      </mesh>

      {/* Vitrine en verre translucide pour Costumes, Armes et Accessoires */}
      {isGlassCase && (
        <group position={[0, 1.08, 0]}>
          <mesh>
            <cylinderGeometry args={[0.72, 0.72, 1.56, 20, 1, true]} />
            <meshStandardMaterial
              color="#dbeafe"
              roughness={0.08}
              metalness={0.25}
              transparent
              opacity={isHighlighted ? 0.18 : 0.11}
              side={DoubleSide}
              depthWrite={false}
            />
          </mesh>
          <mesh position={[0, 0.79, 0]}>
            <cylinderGeometry args={[0.74, 0.74, 0.04, 20]} />
            <meshStandardMaterial color="#1e293b" metalness={0.78} roughness={0.22} />
          </mesh>
        </group>
      )}

      {/* Halo holographique animé au survol / sélection / proximité */}
      {isHighlighted && (
        <mesh ref={holoRingRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.42, 0]}>
          <ringGeometry args={[0.96, 1.06, 24]} />
          <meshBasicMaterial color="#00f0ff" transparent opacity={0.65} side={DoubleSide} />
        </mesh>
      )}

      {/* Zone cliquable transparente englobant l'article pour un survol facile */}
      <mesh position={[0, 1.15, 0]}>
        <cylinderGeometry args={[0.85, 0.85, 2.0, 12]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>

      {/* Article 3D en rotation sur le socle */}
      <group ref={turntableRef} position={[0, 0.29, 0]}>
        <ItemPreview item={item} />
      </group>

      {/* Étiquette prix / état (CanvasTexture instantanée) */}
      <sprite position={[0, 2.22, 0]} scale={[1.65, 0.48, 1]} renderOrder={10}>
        <spriteMaterial map={tagTexture} transparent toneMapped={false} depthWrite={false} />
      </sprite>
    </group>
  )
}

function ShowroomDust() {
  const pointsRef = useRef<Points | null>(null)
  const positions = useMemo(() => {
    const arr = new Float32Array(SHOWROOM_DUST_COUNT * 3)
    let seed = 777
    const rand = () => {
      seed = (seed * 16807) % 2147483647
      return (seed - 1) / 2147483646
    }
    for (let i = 0; i < SHOWROOM_DUST_COUNT; i++) {
      arr[i * 3] = (rand() - 0.5) * 32
      arr[i * 3 + 1] = 0.6 + rand() * 4.2
      arr[i * 3 + 2] = -2 + rand() * 20
    }
    return arr
  }, [])
  const elapsedRef = useRef(0)

  useFrame((_state, delta) => {
    if (!pointsRef.current) return
    elapsedRef.current += Math.min(delta, 0.05)
    pointsRef.current.position.y = Math.sin(elapsedRef.current * 0.4) * 0.12
  })

  return (
    <points ref={pointsRef}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
      </bufferGeometry>
      <pointsMaterial color="#bae6fd" size={0.065} transparent opacity={0.42} depthWrite={false} />
    </points>
  )
}

// Vraie salle Boutique Showroom 3D (sol poli sombre, vitrines verre/métal, spots InstancedMesh, comptoir)
export function ShopRoom({
  playerRef,
  cooldownUntilRef,
  economy,
  selectedItemId,
  hoveredItemId,
  onSelectItem,
  onHoverItem,
  onProximityItem,
  onExit,
}: ShopRoomProps) {
  const [nearbyId, setNearbyId] = useState<string | null>(null)
  const quality = useGraphicsQuality()
  const isXRPresenting = useXR((state) => Boolean(state.session))
  const useReflections = quality === 'high' && !isXRPresenting
  const nearbyIdRef = useRef<string | null>(null)
  const spotHousingRef = useRef<InstancedMesh | null>(null)
  const spotConeRef = useRef<InstancedMesh | null>(null)
  const polishTex = useProceduralTextureSet('darkPolish')
  const metalTex = useProceduralTextureSet('brushedMetal')

  useEffect(() => {
    return () => {
      document.body.style.cursor = 'auto'
    }
  }, [])

  // Positionne tous les spots et faisceaux doux au-dessus des 15 présentoirs via InstancedMesh
  useEffect(() => {
    const dummy = new Object3D()
    if (spotHousingRef.current && spotConeRef.current) {
      DISPLAY_SLOTS.forEach((slot, idx) => {
        dummy.position.set(slot.position[0], 4.85, slot.position[2])
        dummy.rotation.set(0, 0, 0)
        dummy.scale.set(1, 1, 1)
        dummy.updateMatrix()
        spotHousingRef.current?.setMatrixAt(idx, dummy.matrix)

        dummy.position.set(slot.position[0], 2.55, slot.position[2])
        dummy.updateMatrix()
        spotConeRef.current?.setMatrixAt(idx, dummy.matrix)
      })
      spotHousingRef.current.instanceMatrix.needsUpdate = true
      spotConeRef.current.instanceMatrix.needsUpdate = true
    }
  }, [])

  // Détection de l'article le plus proche quand le joueur se déplace dans la salle (zéro allocation)
  useFrame((state) => {
    const pos = state.gl.xr.isPresenting ? state.camera.position : playerRef.current?.position
    if (!pos) return

    let bestId: string | null = null
    let bestDistSq = PROXIMITY_RADIUS_SQ
    for (let i = 0; i < DISPLAY_SLOTS.length; i++) {
      const slot = DISPLAY_SLOTS[i]
      const dx = pos.x - slot.position[0]
      const dz = pos.z - slot.position[2]
      const dSq = dx * dx + dz * dz
      if (dSq <= bestDistSq) {
        bestDistSq = dSq
        bestId = slot.item.id
      }
    }

    if (bestId !== nearbyIdRef.current) {
      nearbyIdRef.current = bestId
      setNearbyId(bestId)
      onProximityItem(bestId)
    }
  })

  const isEquipped = (item: ShopItem): boolean => {
    if (item.category === 'skin') return economy.equipped.skinId === item.id
    if (item.category === 'outfit') return economy.equipped.outfitId === item.id
    if (item.category === 'weapon') return economy.equipped.weaponId === item.id
    return economy.equipped.accessoryId === item.id
  }

  return (
    <group name="shop-room">
      <DestinationIdentity destination="shop" halfWidth={18.44} centerZ={6.4} wallLength={30} height={5.2} />
      {/* Sol showroom agrandi sombre poli qui accroche l'HDRI */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.002, 6.45]}>
        <planeGeometry args={[37.2, 29.5]} />
        {useReflections ? (
          <MeshReflectorMaterial
            map={polishTex.map}
            roughnessMap={polishTex.roughnessMap}
            bumpMap={polishTex.bumpMap}
            bumpScale={0.018}
            roughness={0.28}
            metalness={0.42}
            mirror={0.28}
            resolution={320}
            blur={[256, 128]}
            mixBlur={1}
            mixStrength={0.38}
          />
        ) : (
          <meshStandardMaterial
            map={polishTex.map}
            roughnessMap={polishTex.roughnessMap}
            bumpMap={polishTex.bumpMap}
            bumpScale={0.018}
            roughness={1}
            metalness={0.42}
          />
        )}
      </mesh>

      {/* Enceinte showroom spacieuse (38 × 30) avec baie vitrée Nord */}
      <WindowBayWall position={[0, 0, -8.3]} width={38} height={5.2} rotationY={0} ledColor="#fbbf24" bayCount={6} />
      <ArchitecturalWall position={[-18.6, 0, 6.4]} width={30} height={5.2} rotationY={Math.PI * 0.5} ledColor="#00f0ff" />
      <ArchitecturalWall position={[18.6, 0, 6.4]} width={30} height={5.2} rotationY={-Math.PI * 0.5} ledColor="#c084fc" />
      <ArchitecturalWall position={[0, 0, 21.2]} width={38} height={5.2} rotationY={Math.PI} ledColor="#f472b6" />

      {/* Délimitations visuelles au sol des 4 zones (espacements nets) */}
      {/* Allée centrale dorée */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.005, 5.2]}>
        <planeGeometry args={[3.2, 18.6]} />
        <meshStandardMaterial
          color="#1e1b2e"
          emissive="#f59e0b"
          emissiveIntensity={0.08}
          roughness={0.48}
          metalness={0.28}
        />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-1.65, 0.007, 5.2]}>
        <planeGeometry args={[0.07, 18.6]} />
        <meshStandardMaterial color="#fbbf24" emissive="#fbbf24" emissiveIntensity={1.2} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[1.65, 0.007, 5.2]}>
        <planeGeometry args={[0.07, 18.6]} />
        <meshStandardMaterial color="#fbbf24" emissive="#fbbf24" emissiveIntensity={1.2} />
      </mesh>

      {/* Tapis zone COSTUMES (gauche) */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-13.8, 0.005, 5.4]}>
        <planeGeometry args={[5.4, 13.4]} />
        <meshStandardMaterial color="#0f1f2d" roughness={0.4} metalness={0.25} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-11.1, 0.007, 5.4]}>
        <planeGeometry args={[0.08, 13.4]} />
        <meshStandardMaterial color="#00f0ff" emissive="#00f0ff" emissiveIntensity={1.1} />
      </mesh>

      {/* Tapis zone ACCESSOIRES (droite) */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[13.8, 0.005, 5.4]}>
        <planeGeometry args={[5.4, 13.4]} />
        <meshStandardMaterial color="#1d142c" roughness={0.4} metalness={0.25} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[11.1, 0.007, 5.4]}>
        <planeGeometry args={[0.08, 13.4]} />
        <meshStandardMaterial color="#c084fc" emissive="#c084fc" emissiveIntensity={1.1} />
      </mesh>

      {/* Tapis zone ARMES (fond panoramique) */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.005, 16.5]}>
        <planeGeometry args={[22.4, 5.6]} />
        <meshStandardMaterial color="#231224" roughness={0.4} metalness={0.25} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.007, 13.7]}>
        <planeGeometry args={[22.4, 0.08]} />
        <meshStandardMaterial color="#f472b6" emissive="#f472b6" emissiveIntensity={1.1} />
      </mesh>

      {/* Comptoir d'accueil showroom (dégagé des allées) */}
      <group position={[-5.2, 0, -4.2]} rotation={[0, Math.PI * 0.18, 0]} name="shop-welcome-counter">
        <mesh position={[0, 0.52, 0]}>
          <boxGeometry args={[2.6, 1.04, 0.72]} />
          <meshStandardMaterial
            color="#334155"
            map={metalTex.map}
            roughnessMap={metalTex.roughnessMap}
            roughness={1}
            metalness={0.82}
          />
        </mesh>
        <mesh position={[0, 1.06, 0]}>
          <boxGeometry args={[2.72, 0.06, 0.84]} />
          <meshStandardMaterial color="#0f172a" roughness={0.18} metalness={0.65} />
        </mesh>
        <mesh position={[0, 0.08, 0.37]}>
          <boxGeometry args={[2.4, 0.06, 0.03]} />
          <meshStandardMaterial color="#fbbf24" emissive="#fbbf24" emissiveIntensity={1.3} />
        </mesh>
      </group>

      {/* Spots d'exposition dirigés + cônes lumineux via InstancedMesh */}
      <instancedMesh ref={spotHousingRef} args={[undefined, undefined, DISPLAY_SLOTS.length]}>
        <cylinderGeometry args={[0.14, 0.22, 0.16, 12]} />
        <meshStandardMaterial color="#0f172a" metalness={0.8} roughness={0.25} />
      </instancedMesh>
      <instancedMesh ref={spotConeRef} args={[undefined, undefined, DISPLAY_SLOTS.length]}>
        <coneGeometry args={[1.15, 4.45, 16, 1, true]} />
        <meshBasicMaterial
          color="#bae6fd"
          transparent
          opacity={0.035}
          side={DoubleSide}
          depthWrite={false}
        />
      </instancedMesh>

      {/* Enseignes lumineuses surélevées au-dessus de chaque catégorie */}
      <CategorySign title="SKINS" color="#38bdf8" position={[0, 3.85, 4.6]} rotationY={Math.PI} />
      <CategorySign title="COSTUMES" color="#00f0ff" position={[-13.8, 3.75, 5.4]} rotationY={Math.PI * 0.5} />
      <CategorySign title="ACCESSOIRES" color="#c084fc" position={[13.8, 3.75, 5.4]} rotationY={-Math.PI * 0.5} />
      <CategorySign title="ARMES" color="#f472b6" position={[0, 3.85, 18.8]} rotationY={Math.PI} />

      {/* Présentoirs interactifs */}
      {DISPLAY_SLOTS.map((slot) => {
        const id = slot.item.id
        const owned = economy.ownedIds.includes(id)
        const equipped = isEquipped(slot.item)
        const isHighlighted = hoveredItemId === id || selectedItemId === id || nearbyId === id

        return (
          <ShopPedestal
            key={id}
            slot={slot}
            owned={owned}
            equipped={equipped}
            isHighlighted={isHighlighted}
            onHover={onHoverItem}
            onSelect={(itemId) => onSelectItem(selectedItemId === itemId ? null : itemId)}
          />
        )
      })}

      {/* Poussière lumineuse ambiante */}
      <ShowroomDust />

      {/* Portail doré de retour vers le Hub */}
      <Portal
        position={SHOP_RETURN_PORTAL_POS}
        label="Retour Hub"
        color="#fbbf24"
        targetRef={playerRef}
        cooldownUntilRef={cooldownUntilRef}
        onEnter={onExit}
      />
    </group>
  )
}

export default ShopRoom
