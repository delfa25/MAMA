import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { MeshReflectorMaterial } from '@react-three/drei'
import { useXR } from '@react-three/xr'
import {
  CanvasTexture,
  DoubleSide,
  InstancedMesh,
  LinearFilter,
  Object3D,
  SRGBColorSpace,
  type MeshBasicMaterial,
  type Points,
} from 'three'
import type { ConnectionStatus } from '../../network/colyseusClient'
import { PlazaInlay } from './PlazaInlay'
import { PlazaEmblem } from './PlazaEmblem'
import { LoungeSigns } from './LoungeSigns'
import { PLANETS } from '../../worlds/planets'
import { useProceduralTextureSet } from '../../procedural/useProceduralTextureSet'
import { useGraphicsQuality } from '../../state/graphicsQuality'
import { ArchitecturalWall, PillarField, WindowBayWall } from '../../procedural/architecture'
import {
  ProceduralArmchair,
  ProceduralCoffeeTable,
  ProceduralFloorLamp,
  ProceduralPlant,
  ProceduralSofa,
} from '../../procedural/furniture'
import {
  HUB_CENTER_Z,
  HUB_FURNITURE,
  HUB_LAMP_POSITIONS,
  HUB_LOUNGE_CENTERS,
  HUB_PILLAR_POSITIONS,
  HUB_PILLAR_XS,
  HUB_PILLAR_ZS,
  HUB_PLANT_POSITIONS,
  HUB_PORTAL_SHOP_POS,
  HUB_WALL_HEIGHT,
  HUB_WALL_NORTH_Z,
  HUB_WALL_SOUTH_Z,
  HUB_WALL_X,
} from './hubLayout'

export interface HubSceneProps {
  connectionStatus: ConnectionStatus
  playerCount: number
  onSitFurniture?: (furnitureId: string) => void
}

// Spots alignés symétriquement sur l'allée centrale, les 3 portails et les 2 salons
const SPOT_FIXTURE_POSITIONS: ReadonlyArray<readonly [number, number, number]> = [
  [HUB_PORTAL_SHOP_POS[0], HUB_WALL_HEIGHT - 0.16, HUB_PORTAL_SHOP_POS[2] + 1.5],
  ...PLANETS.map((planet): [number, number, number] => [planet.gate[0], HUB_WALL_HEIGHT - 0.16, planet.gate[2] + 1.5]),
  [-4.5, HUB_WALL_HEIGHT - 0.16, 2.8],
  [4.5, HUB_WALL_HEIGHT - 0.16, 2.8],
  [0, HUB_WALL_HEIGHT - 0.16, HUB_CENTER_Z],
  [-4.5, HUB_WALL_HEIGHT - 0.16, 11.2],
  [4.5, HUB_WALL_HEIGHT - 0.16, 11.2],
  [-19.0, HUB_WALL_HEIGHT - 0.16, HUB_CENTER_Z],
  [19.0, HUB_WALL_HEIGHT - 0.16, HUB_CENTER_Z],
]

const DUST_COUNT = 65

function drawStatusCanvas(
  canvas: HTMLCanvasElement,
  status: ConnectionStatus,
  playerCount: number,
  pulse: number,
): void {
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  ctx.fillStyle = '#0d1422'
  ctx.fillRect(0, 0, canvas.width, canvas.height)

  ctx.strokeStyle = '#00f0ff'
  ctx.lineWidth = 4
  ctx.strokeRect(6, 6, canvas.width - 12, canvas.height - 12)

  ctx.fillStyle = '#00f0ff'
  ctx.font = 'bold 30px system-ui, sans-serif'
  ctx.textAlign = 'center'
  ctx.fillText('MAMA · SALLE D’ATTENTE', canvas.width / 2, 52)

  const statusColor = status === 'connected' ? '#22c55e' : status === 'connecting' ? '#fbbf24' : '#94a3b8'
  const statusLabel = status === 'connected' ? 'EN LIGNE' : status === 'connecting' ? 'CONNEXION...' : 'MODE SOLO'

  ctx.fillStyle = statusColor
  ctx.font = 'bold 24px system-ui, sans-serif'
  ctx.fillText(`● ${statusLabel}  ·  ${playerCount} joueur${playerCount > 1 ? 's' : ''}`, canvas.width / 2, 102)

  ctx.fillStyle = '#cbd5e1'
  ctx.font = '20px system-ui, sans-serif'
  ctx.fillText('Terre · Vesper · Nacre · Boutique', canvas.width / 2, 158)
  ctx.fillText('← Salon Ouest  ·  Classement au centre  ·  Salon Est →', canvas.width / 2, 200)

  const barW = 420
  const x0 = (canvas.width - barW) / 2
  ctx.fillStyle = 'rgba(0, 240, 255, 0.16)'
  ctx.fillRect(x0, 236, barW, 12)
  ctx.fillStyle = '#00f0ff'
  ctx.fillRect(x0, 236, Math.round(barW * (0.28 + 0.62 * (0.5 + 0.5 * Math.sin(pulse)))), 12)
}

function AmbientDust({
  center,
  spreadX,
  spreadZ,
  color = '#fde68a',
}: {
  center: [number, number, number]
  spreadX: number
  spreadZ: number
  color?: string
}) {
  const pointsRef = useRef<Points | null>(null)
  const positions = useMemo(() => {
    const arr = new Float32Array(DUST_COUNT * 3)
    let seed = 2026
    const rand = () => {
      seed = (seed * 16807) % 2147483647
      return (seed - 1) / 2147483646
    }
    for (let i = 0; i < DUST_COUNT; i++) {
      arr[i * 3] = center[0] + (rand() - 0.5) * spreadX
      arr[i * 3 + 1] = 0.6 + rand() * 4.4
      arr[i * 3 + 2] = center[2] + (rand() - 0.5) * spreadZ
    }
    return arr
  }, [center, spreadX, spreadZ])

  const elapsedRef = useRef(0)

  useFrame((_state, delta) => {
    const pts = pointsRef.current
    if (!pts) return
    elapsedRef.current += Math.min(delta, 0.05)
    pts.position.y = Math.sin(elapsedRef.current * 0.45) * 0.14
    pts.rotation.y = Math.sin(elapsedRef.current * 0.12) * 0.06
  })

  return (
    <points ref={pointsRef}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
      </bufferGeometry>
      <pointsMaterial color={color} size={0.075} transparent opacity={0.48} depthWrite={false} />
    </points>
  )
}

// Salle d'attente symétrique (56×42) : 2 salons aux extrêmes, colonnades équidistantes, 3 portails alignés
export function HubScene({ connectionStatus, playerCount, onSitFurniture }: HubSceneProps) {
  const quality = useGraphicsQuality()
  const isXRPresenting = useXR((state) => Boolean(state.session))
  const useReflections = quality === 'high' && !isXRPresenting
  const spotMeshRef = useRef<InstancedMesh | null>(null)
  const statusMatRef = useRef<MeshBasicMaterial | null>(null)

  const marbleTex = useProceduralTextureSet('marble')
  const parquetTex = useProceduralTextureSet('parquet')
  const fabricTex = useProceduralTextureSet('fabric')
  const metalTex = useProceduralTextureSet('brushedMetal')

  const statusCanvas = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = 640
    c.height = 276
    return c
  }, [])

  const statusTex = useMemo(() => {
    drawStatusCanvas(statusCanvas, 'offline', 1, 0)
    const t = new CanvasTexture(statusCanvas)
    t.colorSpace = SRGBColorSpace
    t.minFilter = LinearFilter
    t.magFilter = LinearFilter
    return t
  }, [statusCanvas])

  useEffect(() => {
    return () => {
      document.body.style.cursor = ''
      statusTex.dispose()
    }
  }, [statusTex])

  useEffect(() => {
    if (!spotMeshRef.current) return
    const dummy = new Object3D()
    SPOT_FIXTURE_POSITIONS.forEach((pos, idx) => {
      dummy.position.set(pos[0], pos[1], pos[2])
      dummy.rotation.set(0, 0, 0)
      dummy.scale.set(1, 1, 1)
      dummy.updateMatrix()
      spotMeshRef.current?.setMatrixAt(idx, dummy.matrix)
    })
    spotMeshRef.current.instanceMatrix.needsUpdate = true
  }, [])

  const animTimeRef = useRef(0)
  const screenTimerRef = useRef(0)
  const statusRef = useRef(connectionStatus)
  const countRef = useRef(playerCount)

  useEffect(() => {
    statusRef.current = connectionStatus
    countRef.current = playerCount
    screenTimerRef.current = 1
  }, [connectionStatus, playerCount])

  useFrame((_state, delta) => {
    const dt = Math.min(delta, 0.05)
    animTimeRef.current += dt
    screenTimerRef.current += dt
    if (screenTimerRef.current >= 0.25) {
      screenTimerRef.current = 0
      drawStatusCanvas(statusCanvas, statusRef.current, countRef.current, animTimeRef.current)
      const sMap = statusMatRef.current?.map
      if (sMap) sMap.needsUpdate = true
    }
  })

  const hallWidth = HUB_WALL_X * 2 // 56
  const hallDepth = HUB_WALL_SOUTH_Z - HUB_WALL_NORTH_Z // 42

  return (
    <group name="hub-lounge-scene">
      {/* === 1. SOL MARBRÉ & AXES LUMINEUX VERS LES 3 PORTAILS === */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.004, HUB_CENTER_Z]}>
        <planeGeometry args={[hallWidth, hallDepth]} />
        {useReflections ? (
          <MeshReflectorMaterial
            map={marbleTex.map}
            roughnessMap={marbleTex.roughnessMap}
            bumpMap={marbleTex.bumpMap}
            bumpScale={0.025}
            roughness={0.32}
            metalness={0.28}
            mirror={0.2}
            resolution={256}
            blur={[256, 128]}
            mixBlur={1}
            mixStrength={0.32}
          />
        ) : (
          <meshStandardMaterial
            map={marbleTex.map}
            roughnessMap={marbleTex.roughnessMap}
            bumpMap={marbleTex.bumpMap}
            bumpScale={0.025}
            roughness={1}
            metalness={0.28}
          />
        )}
      </mesh>

      {/* Guides lumineux vers la boutique et les mondes. */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[HUB_PORTAL_SHOP_POS[0], 0.008, -3.5]}>
        <planeGeometry args={[0.14, 10.6]} />
        <meshStandardMaterial color="#fbbf24" emissive="#fbbf24" emissiveIntensity={1.1} />
      </mesh>
      {PLANETS.map((planet) => (
        <mesh key={planet.id} rotation={[-Math.PI / 2, 0, 0]} position={[planet.gate[0], 0.008, -3.5]}>
          <planeGeometry args={[0.14, 10.6]} />
          <meshStandardMaterial color={planet.color} emissive={planet.color} emissiveIntensity={1.1} />
        </mesh>
      ))}

      {/* Liseré transversal reliant les deux salons au classement central */}
      <PlazaInlay />
      <PlazaEmblem />
      <LoungeSigns />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.007, HUB_CENTER_Z]}>
        <planeGeometry args={[25.6, 0.12]} />
        <meshStandardMaterial color="#38bdf8" emissive="#38bdf8" emissiveIntensity={0.65} />
      </mesh>

      {/* === 2. ENCEINTE ARCHITECTURALE SYMÉTRIQUE (56 × 42) === */}
      <WindowBayWall
        position={[0, 0, HUB_WALL_NORTH_Z]}
        width={hallWidth}
        height={HUB_WALL_HEIGHT}
        rotationY={0}
        ledColor="#00f0ff"
        bayCount={7}
      />
      <WindowBayWall
        position={[0, 0, HUB_WALL_SOUTH_Z]}
        width={hallWidth}
        height={HUB_WALL_HEIGHT}
        rotationY={Math.PI}
        ledColor="#38bdf8"
        bayCount={7}
      />

      {/* Mur Ouest symétrique (panneaux + baie centrale face au Salon Ouest) */}
      <ArchitecturalWall
        position={[-HUB_WALL_X, 0, -6.5]}
        width={15}
        height={HUB_WALL_HEIGHT}
        rotationY={Math.PI * 0.5}
        ledColor="#f59e0b"
      />
      <WindowBayWall
        position={[-HUB_WALL_X, 0, HUB_CENTER_Z]}
        width={12}
        height={HUB_WALL_HEIGHT}
        rotationY={Math.PI * 0.5}
        ledColor="#f59e0b"
        bayCount={3}
      />
      <ArchitecturalWall
        position={[-HUB_WALL_X, 0, 20.5]}
        width={15}
        height={HUB_WALL_HEIGHT}
        rotationY={Math.PI * 0.5}
        ledColor="#f59e0b"
      />

      {/* Mur Est symétrique (miroir exact face au Salon Est) */}
      <ArchitecturalWall
        position={[HUB_WALL_X, 0, -6.5]}
        width={15}
        height={HUB_WALL_HEIGHT}
        rotationY={-Math.PI * 0.5}
        ledColor="#f59e0b"
      />
      <WindowBayWall
        position={[HUB_WALL_X, 0, HUB_CENTER_Z]}
        width={12}
        height={HUB_WALL_HEIGHT}
        rotationY={-Math.PI * 0.5}
        ledColor="#f59e0b"
        bayCount={3}
      />
      <ArchitecturalWall
        position={[HUB_WALL_X, 0, 20.5]}
        width={15}
        height={HUB_WALL_HEIGHT}
        rotationY={-Math.PI * 0.5}
        ledColor="#f59e0b"
      />

      {/* Poutres de toiture exactement alignées sur les colonnades */}
      {HUB_PILLAR_XS.map((bx) => (
        <mesh key={`beam-x-${bx}`} position={[bx, HUB_WALL_HEIGHT - 0.14, HUB_CENTER_Z]}>
          <boxGeometry args={[0.32, 0.28, hallDepth]} />
          <meshStandardMaterial
            color="#1e293b"
            map={metalTex.map}
            roughnessMap={metalTex.roughnessMap}
            roughness={1}
            metalness={0.85}
          />
        </mesh>
      ))}
      {HUB_PILLAR_ZS.map((bz) => (
        <mesh key={`beam-z-${bz}`} position={[0, HUB_WALL_HEIGHT - 0.14, bz]}>
          <boxGeometry args={[hallWidth, 0.24, 0.28]} />
          <meshStandardMaterial
            color="#1e293b"
            map={metalTex.map}
            roughnessMap={metalTex.roughnessMap}
            roughness={1}
            metalness={0.85}
          />
        </mesh>
      ))}

      {/* Colonnades équidistantes sur la longueur (pas exact de 8.4 m) */}
      <PillarField positions={HUB_PILLAR_POSITIONS} ledColor="#00f0ff" height={HUB_WALL_HEIGHT} />

      {/* Spots de plafond via InstancedMesh */}
      <instancedMesh ref={spotMeshRef} args={[undefined, undefined, SPOT_FIXTURE_POSITIONS.length]}>
        <cylinderGeometry args={[0.28, 0.34, 0.16, 12]} />
        <meshStandardMaterial
          color="#1e293b"
          map={metalTex.map}
          roughnessMap={metalTex.roughnessMap}
          roughness={1}
          metalness={0.85}
        />
      </instancedMesh>

      {/* Écran de statut centré au-dessus du portail médian */}
      <group position={[0, 4.35, -13.5]} name="hub-status-screen">
        <mesh>
          <planeGeometry args={[5.2, 2.24]} />
          <meshBasicMaterial ref={statusMatRef} map={statusTex} toneMapped={false} side={DoubleSide} />
        </mesh>
      </group>

      <AmbientDust center={[0, 0, HUB_CENTER_Z]} spreadX={44} spreadZ={30} color="#fde68a" />

      {/* === 3. DEUX SALONS SYMÉTRIQUES AUX EXTRÊMES DE LA LARGEUR (x = ±19, z = 7) === */}
      {HUB_LOUNGE_CENTERS.map(([cx, , cz], idx) => (
        <group key={`lounge-${idx}`} name={idx === 0 ? 'hub-lounge-west' : 'hub-lounge-east'}>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[cx, 0.006, cz]}>
            <planeGeometry args={[12.4, 13.6]} />
            <meshStandardMaterial
              map={parquetTex.map}
              roughnessMap={parquetTex.roughnessMap}
              bumpMap={parquetTex.bumpMap}
              bumpScale={0.025}
              roughness={1}
              metalness={0.08}
            />
          </mesh>
          {/* Bordures laiton */}
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[cx, 0.007, cz - 6.8]}>
            <planeGeometry args={[12.5, 0.12]} />
            <meshStandardMaterial color="#f59e0b" emissive="#f59e0b" emissiveIntensity={0.45} />
          </mesh>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[cx, 0.007, cz + 6.8]}>
            <planeGeometry args={[12.5, 0.12]} />
            <meshStandardMaterial color="#f59e0b" emissive="#f59e0b" emissiveIntensity={0.45} />
          </mesh>
          {/* Tapis rond tissé mat */}
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[cx, 0.012, cz]}>
            <circleGeometry args={[4.4, 36]} />
            <meshStandardMaterial
              color="#2c3342"
              map={fabricTex.map}
              bumpMap={fabricTex.bumpMap}
              bumpScale={0.012}
              roughnessMap={fabricTex.roughnessMap}
              roughness={1}
              metalness={0}
            />
          </mesh>
          <ProceduralCoffeeTable position={[cx, 0, cz]} scale={1.1} />
        </group>
      ))}

      {/* Lampadaires et plantes symétriques */}
      {HUB_LAMP_POSITIONS.map((p, idx) => (
        <ProceduralFloorLamp key={`lamp-${idx}`} position={[p[0], p[1], p[2]]} />
      ))}
      {HUB_PLANT_POSITIONS.map((p, idx) => (
        <ProceduralPlant key={`plant-${idx}`} position={[p[0], p[1], p[2]]} seed={idx * 1.1} />
      ))}

      {/* === 4. CANAPÉS & FAUTEUILS INTERACTIFS === */}
      {HUB_FURNITURE.map((item) =>
        item.kind === 'sofa' ? (
          <ProceduralSofa
            key={item.id}
            position={item.position}
            rotationY={item.rotationY}
            onSitClick={onSitFurniture ? () => onSitFurniture(item.id) : undefined}
          />
        ) : (
          <ProceduralArmchair
            key={item.id}
            position={item.position}
            rotationY={item.rotationY}
            accentColor={item.id.includes('s') && !item.id.includes('east_chair_ne') && !item.id.includes('west_chair_nw') ? '#0891b2' : '#d97706'}
            onSitClick={onSitFurniture ? () => onSitFurniture(item.id) : undefined}
          />
        ),
      )}
    </group>
  )
}
