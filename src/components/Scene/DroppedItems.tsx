import { useEffect, useMemo, useRef, type RefObject } from 'react'
import { useFrame, type ThreeEvent } from '@react-three/fiber'
import { CanvasTexture, DoubleSide, LinearFilter, SRGBColorSpace, type Group } from 'three'
import type { DroppedItemData } from '../../network/colyseusClient'
import { RARITY_COLORS, getShopItem } from '../../data/shopCatalog'

export interface DroppedItemsProps {
  items: DroppedItemData[]
  playerRef: RefObject<Group | null>
  localSessionId: string | null
  onPickup: (id: string) => void
}

const PICKUP_RADIUS_SQ = 1.2 * 1.2
const OWNER_GRACE_MS = 1800

function createDropLabelTexture(name: string, color: string): CanvasTexture {
  const c = document.createElement('canvas')
  c.width = 320
  c.height = 72
  const ctx = c.getContext('2d')
  if (ctx) {
    ctx.clearRect(0, 0, c.width, c.height)
    ctx.fillStyle = 'rgba(11, 14, 20, 0.88)'
    ctx.fillRect(4, 4, c.width - 8, c.height - 8)
    ctx.strokeStyle = color
    ctx.lineWidth = 3
    ctx.strokeRect(4, 4, c.width - 8, c.height - 8)
    ctx.fillStyle = '#f8fafc'
    ctx.font = 'bold 24px system-ui, sans-serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(name.slice(0, 18), c.width / 2, c.height / 2 + 1)
  }
  const tex = new CanvasTexture(c)
  tex.colorSpace = SRGBColorSpace
  tex.minFilter = LinearFilter
  tex.magFilter = LinearFilter
  tex.needsUpdate = true
  return tex
}

function DroppedItemMarker({
  drop,
  playerRef,
  localSessionId,
  onPickup,
}: {
  drop: DroppedItemData
  playerRef: RefObject<Group | null>
  localSessionId: string | null
  onPickup: (id: string) => void
}) {
  const meshRef = useRef<Group | null>(null)
  const requestedRef = useRef(false)
  const elapsedRef = useRef(0)
  const item = getShopItem(drop.itemId)
  const label = item?.name ?? drop.itemId
  const color = item ? RARITY_COLORS[item.rarity] : '#00f0ff'

  const labelTexture = useMemo(() => createDropLabelTexture(label, color), [color, label])
  useEffect(() => () => labelTexture.dispose(), [labelTexture])

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05)
    elapsedRef.current += dt
    if (meshRef.current) {
      meshRef.current.rotation.y += dt * 1.4
      meshRef.current.position.y = 0.55 + Math.sin(elapsedRef.current * 2.8 + drop.x) * 0.08
    }

    if (requestedRef.current) return
    // Court délai de grâce pour que celui qui dépose ne le ramasse pas à la même frame
    if (drop.droppedBy === localSessionId && Date.now() - drop.ts < OWNER_GRACE_MS) return

    const pos = state.gl.xr.isPresenting ? state.camera.position : playerRef.current?.position
    if (!pos) return

    const dx = pos.x - drop.x
    const dz = pos.z - drop.z
    if (dx * dx + dz * dz <= PICKUP_RADIUS_SQ) {
      requestedRef.current = true
      onPickup(drop.id)
    }
  })

  const handleClick = (event: ThreeEvent<MouseEvent>) => {
    event.stopPropagation()
    if (requestedRef.current) return
    requestedRef.current = true
    onPickup(drop.id)
  }

  return (
    <group position={[drop.x, 0, drop.z]} name={`dropped-item-${drop.id}`} onClick={handleClick}>
      {/* Anneau lumineux au sol */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.03, 0]}>
        <ringGeometry args={[0.38, 0.52, 24]} />
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={1.5} side={DoubleSide} />
      </mesh>

      {/* Cristal flottant low-poly */}
      <group ref={meshRef} position={[0, 0.55, 0]}>
        <mesh>
          <octahedronGeometry args={[0.24, 0]} />
          <meshStandardMaterial
            color={item?.color ?? color}
            emissive={item?.emissive ?? color}
            emissiveIntensity={1.3}
            roughness={0.2}
            metalness={0.4}
          />
        </mesh>
      </group>

      {/* Label discret orienté caméra */}
      <sprite position={[0, 1.12, 0]} scale={[1.28, 0.29, 1]} renderOrder={12}>
        <spriteMaterial map={labelTexture} transparent toneMapped={false} depthWrite={false} />
      </sprite>
    </group>
  )
}

// Rendu léger des objets déposés au sol dans la salle active
export function DroppedItems({ items, playerRef, localSessionId, onPickup }: DroppedItemsProps) {
  if (items.length === 0) return null
  return (
    <group name="dropped-items">
      {items.map((drop) => (
        <DroppedItemMarker
          key={drop.id}
          drop={drop}
          playerRef={playerRef}
          localSessionId={localSessionId}
          onPickup={onPickup}
        />
      ))}
    </group>
  )
}
