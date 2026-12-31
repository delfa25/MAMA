import { useEffect, useMemo, useRef } from 'react'
import { useFrame, type ThreeEvent } from '@react-three/fiber'
import { RoundedBox } from '@react-three/drei'
import {
  CatmullRomCurve3,
  DoubleSide,
  LatheGeometry,
  TubeGeometry,
  Vector2,
  Vector3,
  type Group,
  type MeshStandardMaterial,
} from 'three'
import { getProceduralTextureSet } from './textures'

// Géométries de plante partagées (pot LatheGeometry + 3 tiges courbées TubeGeometry)
let plantGeoCache: {
  pot: LatheGeometry
  stems: TubeGeometry[]
} | null = null

function getPlantGeometries() {
  if (plantGeoCache) return plantGeoCache

  const potPts = [
    new Vector2(0.01, 0.0),
    new Vector2(0.18, 0.0),
    new Vector2(0.24, 0.18),
    new Vector2(0.27, 0.42),
    new Vector2(0.25, 0.56),
    new Vector2(0.22, 0.56),
    new Vector2(0.21, 0.5),
  ]
  const pot = new LatheGeometry(potPts, 16)

  const makeStem = (tipX: number, tipY: number, tipZ: number) => {
    const curve = new CatmullRomCurve3([
      new Vector3(0, 0, 0),
      new Vector3(tipX * 0.35, tipY * 0.52, tipZ * 0.35),
      new Vector3(tipX, tipY, tipZ),
    ])
    return new TubeGeometry(curve, 8, 0.018, 6, false)
  }

  plantGeoCache = {
    pot,
    stems: [
      makeStem(0.02, 0.72, 0.02),
      makeStem(0.22, 0.58, 0.12),
      makeStem(-0.2, 0.6, -0.1),
      makeStem(0.08, 0.52, -0.2),
      makeStem(-0.14, 0.54, 0.18),
    ],
  }
  return plantGeoCache
}

export function ProceduralPlant({
  position,
  seed = 0,
}: {
  position: [number, number, number]
  seed?: number
}) {
  const frondsRef = useRef<Group | null>(null)
  const elapsedRef = useRef(seed)
  const geos = useMemo(() => getPlantGeometries(), [])

  useFrame((_state, delta) => {
    elapsedRef.current += Math.min(delta, 0.05)
    if (frondsRef.current) {
      frondsRef.current.rotation.z = Math.sin(elapsedRef.current * 1.1) * 0.036
      frondsRef.current.rotation.x = Math.cos(elapsedRef.current * 0.85) * 0.022
    }
  })

  return (
    <group position={position} name="procedural-plant">
      <mesh geometry={geos.pot}>
        <meshStandardMaterial color="#334155" roughness={0.68} metalness={0.12} />
      </mesh>
      <mesh position={[0, 0.51, 0]}>
        <cylinderGeometry args={[0.215, 0.215, 0.04, 14]} />
        <meshStandardMaterial color="#2a1f16" roughness={0.96} />
      </mesh>
      <group ref={frondsRef} position={[0, 0.52, 0]}>
        {geos.stems.map((stemGeo, i) => {
          const tips: ReadonlyArray<[number, number, number, number, number]> = [
            [0.02, 0.72, 0.02, 0.2, 0.1],
            [0.22, 0.58, 0.12, 0.35, -0.5],
            [-0.2, 0.6, -0.1, -0.3, 0.52],
            [0.08, 0.52, -0.2, -0.45, -0.18],
            [-0.14, 0.54, 0.18, 0.42, 0.35],
          ]
          const [x, y, z, rx, rz] = tips[i]
          return (
            <group key={i}>
              <mesh geometry={stemGeo}>
                <meshStandardMaterial color="#1f5c44" roughness={0.82} />
              </mesh>
              <mesh position={[x, y, z]} rotation={[rx, i * 0.9, rz]} scale={[1.15, 0.14, 0.58]}>
                <sphereGeometry args={[0.24, 10, 8]} />
                <meshStandardMaterial color={i % 2 === 0 ? '#24805e' : '#2d9670'} roughness={0.78} />
              </mesh>
            </group>
          )
        })}
      </group>
    </group>
  )
}

export function ProceduralSofa({
  position,
  rotationY,
  onSitClick,
}: {
  position: [number, number, number]
  rotationY: number
  onSitClick?: () => void
}) {
  const fabricTex = useMemo(() => getProceduralTextureSet('fabric'), [])
  const metalTex = useMemo(() => getProceduralTextureSet('brushedMetal'), [])

  const handleClick = (event: ThreeEvent<MouseEvent>) => {
    if (!onSitClick) return
    event.stopPropagation()
    onSitClick()
  }

  return (
    <group
      position={position}
      rotation={[0, rotationY, 0]}
      name="procedural-sofa"
      onClick={onSitClick ? handleClick : undefined}
      onPointerOver={
        onSitClick
          ? (e) => {
              e.stopPropagation()
              document.body.style.cursor = 'pointer'
            }
          : undefined
      }
      onPointerOut={
        onSitClick
          ? () => {
              document.body.style.cursor = ''
            }
          : undefined
      }
    >
      {/* 4 pieds fins métalliques */}
      {[
        [-0.92, 0.08, -0.34],
        [0.92, 0.08, -0.34],
        [-0.92, 0.08, 0.34],
        [0.92, 0.08, 0.34],
      ].map((leg, i) => (
        <mesh key={i} position={[leg[0], leg[1], leg[2]]}>
          <cylinderGeometry args={[0.025, 0.02, 0.16, 8]} />
          <meshStandardMaterial
            color="#94a3b8"
            map={metalTex.map}
            roughnessMap={metalTex.roughnessMap}
            roughness={1}
            metalness={0.85}
          />
        </mesh>
      ))}

      {/* Châssis bois */}
      <RoundedBox args={[2.12, 0.14, 0.88]} radius={0.03} smoothness={2} position={[0, 0.18, 0]}>
        <meshStandardMaterial color="#4e3422" roughness={0.68} metalness={0.05} />
      </RoundedBox>

      {/* Assise tissu tissé mat */}
      <RoundedBox args={[1.94, 0.24, 0.78]} radius={0.06} smoothness={2} position={[0, 0.36, 0.04]}>
        <meshStandardMaterial
          color="#3b4d66"
          map={fabricTex.map}
          bumpMap={fabricTex.bumpMap}
          bumpScale={0.015}
          roughnessMap={fabricTex.roughnessMap}
          roughness={1}
          metalness={0.02}
        />
      </RoundedBox>

      {/* Dossier arrondi */}
      <RoundedBox args={[1.98, 0.54, 0.24]} radius={0.07} smoothness={2} position={[0, 0.69, -0.3]}>
        <meshStandardMaterial
          color="#2c3a4f"
          map={fabricTex.map}
          bumpMap={fabricTex.bumpMap}
          bumpScale={0.015}
          roughnessMap={fabricTex.roughnessMap}
          roughness={1}
          metalness={0.02}
        />
      </RoundedBox>

      {/* Accoudoirs biseautés */}
      <RoundedBox args={[0.17, 0.42, 0.84]} radius={0.05} smoothness={2} position={[-0.98, 0.5, 0]}>
        <meshStandardMaterial
          color="#2c3a4f"
          map={fabricTex.map}
          roughnessMap={fabricTex.roughnessMap}
          roughness={1}
        />
      </RoundedBox>
      <RoundedBox args={[0.17, 0.42, 0.84]} radius={0.05} smoothness={2} position={[0.98, 0.5, 0]}>
        <meshStandardMaterial
          color="#2c3a4f"
          map={fabricTex.map}
          roughnessMap={fabricTex.roughnessMap}
          roughness={1}
        />
      </RoundedBox>

      {/* Coussins accent inclinés */}
      <RoundedBox
        args={[0.38, 0.3, 0.12]}
        radius={0.04}
        smoothness={2}
        position={[-0.64, 0.58, -0.1]}
        rotation={[0.28, 0.22, 0.12]}
      >
        <meshStandardMaterial
          color="#d97706"
          map={fabricTex.map}
          roughnessMap={fabricTex.roughnessMap}
          roughness={1}
        />
      </RoundedBox>
      <RoundedBox
        args={[0.38, 0.3, 0.12]}
        radius={0.04}
        smoothness={2}
        position={[0.64, 0.58, -0.1]}
        rotation={[0.28, -0.22, -0.12]}
      >
        <meshStandardMaterial
          color="#0891b2"
          map={fabricTex.map}
          roughnessMap={fabricTex.roughnessMap}
          roughness={1}
        />
      </RoundedBox>
    </group>
  )
}

export function ProceduralArmchair({
  position,
  rotationY,
  accentColor = '#d97706',
  onSitClick,
}: {
  position: [number, number, number]
  rotationY: number
  accentColor?: string
  onSitClick?: () => void
}) {
  const fabricTex = useMemo(() => getProceduralTextureSet('fabric'), [])
  const metalTex = useMemo(() => getProceduralTextureSet('brushedMetal'), [])

  const handleClick = (event: ThreeEvent<MouseEvent>) => {
    if (!onSitClick) return
    event.stopPropagation()
    onSitClick()
  }

  return (
    <group
      position={position}
      rotation={[0, rotationY, 0]}
      name="procedural-armchair"
      onClick={onSitClick ? handleClick : undefined}
      onPointerOver={
        onSitClick
          ? (e) => {
              e.stopPropagation()
              document.body.style.cursor = 'pointer'
            }
          : undefined
      }
      onPointerOut={
        onSitClick
          ? () => {
              document.body.style.cursor = ''
            }
          : undefined
      }
    >
      {[
        [-0.36, 0.08, -0.32],
        [0.36, 0.08, -0.32],
        [-0.36, 0.08, 0.32],
        [0.36, 0.08, 0.32],
      ].map((leg, i) => (
        <mesh key={i} position={[leg[0], leg[1], leg[2]]}>
          <cylinderGeometry args={[0.024, 0.018, 0.16, 8]} />
          <meshStandardMaterial
            color="#94a3b8"
            map={metalTex.map}
            roughnessMap={metalTex.roughnessMap}
            roughness={1}
            metalness={0.85}
          />
        </mesh>
      ))}
      {/* Châssis bois */}
      <RoundedBox args={[0.94, 0.14, 0.84]} radius={0.03} smoothness={2} position={[0, 0.18, 0]}>
        <meshStandardMaterial color="#4e3422" roughness={0.68} metalness={0.05} />
      </RoundedBox>
      {/* Assise */}
      <RoundedBox args={[0.74, 0.24, 0.74]} radius={0.06} smoothness={2} position={[0, 0.36, 0.04]}>
        <meshStandardMaterial
          color="#3b4d66"
          map={fabricTex.map}
          bumpMap={fabricTex.bumpMap}
          bumpScale={0.015}
          roughnessMap={fabricTex.roughnessMap}
          roughness={1}
          metalness={0.02}
        />
      </RoundedBox>
      {/* Dossier */}
      <RoundedBox args={[0.8, 0.52, 0.22]} radius={0.07} smoothness={2} position={[0, 0.68, -0.29]}>
        <meshStandardMaterial
          color="#2c3a4f"
          map={fabricTex.map}
          bumpMap={fabricTex.bumpMap}
          bumpScale={0.015}
          roughnessMap={fabricTex.roughnessMap}
          roughness={1}
          metalness={0.02}
        />
      </RoundedBox>
      {/* Accoudoirs */}
      <RoundedBox args={[0.14, 0.4, 0.78]} radius={0.045} smoothness={2} position={[-0.41, 0.5, 0]}>
        <meshStandardMaterial
          color="#2c3a4f"
          map={fabricTex.map}
          roughnessMap={fabricTex.roughnessMap}
          roughness={1}
        />
      </RoundedBox>
      <RoundedBox args={[0.14, 0.4, 0.78]} radius={0.045} smoothness={2} position={[0.41, 0.5, 0]}>
        <meshStandardMaterial
          color="#2c3a4f"
          map={fabricTex.map}
          roughnessMap={fabricTex.roughnessMap}
          roughness={1}
        />
      </RoundedBox>
      {/* Coussin accent */}
      <RoundedBox
        args={[0.32, 0.26, 0.11]}
        radius={0.04}
        smoothness={2}
        position={[0, 0.56, -0.1]}
        rotation={[0.26, 0, 0.05]}
      >
        <meshStandardMaterial
          color={accentColor}
          map={fabricTex.map}
          roughnessMap={fabricTex.roughnessMap}
          roughness={1}
        />
      </RoundedBox>
    </group>
  )
}

export function ProceduralCoffeeTable({
  position,
  scale = 1,
}: {
  position: [number, number, number]
  scale?: number
}) {
  const flameMatRef = useRef<MeshStandardMaterial | null>(null)
  const metalTex = useMemo(() => getProceduralTextureSet('brushedMetal'), [])
  const elapsedRef = useRef(0)

  useEffect(() => {
    return () => {
      flameMatRef.current = null
    }
  }, [])

  useFrame((_state, delta) => {
    elapsedRef.current += Math.min(delta, 0.05)
    if (flameMatRef.current) {
      flameMatRef.current.emissiveIntensity =
        1.15 + Math.sin(elapsedRef.current * 3.1) * 0.32 + Math.cos(elapsedRef.current * 5.2) * 0.12
    }
  })

  return (
    <group position={position} scale={scale} name="procedural-coffee-table">
      <mesh position={[0, 0.2, 0]}>
        <cylinderGeometry args={[0.54, 0.66, 0.34, 18]} />
        <meshStandardMaterial
          color="#334155"
          map={metalTex.map}
          roughnessMap={metalTex.roughnessMap}
          roughness={1}
          metalness={0.82}
        />
      </mesh>
      {/* Plateau verre biseauté */}
      <mesh position={[0, 0.4, 0]}>
        <cylinderGeometry args={[0.96, 0.96, 0.042, 28]} />
        <meshStandardMaterial
          color="#cbd5e1"
          roughness={0.08}
          metalness={0.25}
          transparent
          opacity={0.48}
        />
      </mesh>
      <mesh position={[0, 0.4, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.96, 0.015, 8, 32]} />
        <meshStandardMaterial color="#94a3b8" metalness={0.88} roughness={0.22} />
      </mesh>
      {/* Diffuseur / flamme holo centrale */}
      <mesh position={[0, 0.56, 0]}>
        <octahedronGeometry args={[0.16, 0]} />
        <meshStandardMaterial
          ref={flameMatRef}
          color="#fde68a"
          emissive="#f59e0b"
          emissiveIntensity={1.2}
          roughness={0.2}
        />
      </mesh>
    </group>
  )
}

export function ProceduralFloorLamp({ position }: { position: [number, number, number] }) {
  const metalTex = useMemo(() => getProceduralTextureSet('brushedMetal'), [])
  return (
    <group position={position} name="procedural-floor-lamp">
      <mesh position={[0, 0.04, 0]}>
        <cylinderGeometry args={[0.24, 0.28, 0.08, 16]} />
        <meshStandardMaterial
          color="#334155"
          map={metalTex.map}
          roughnessMap={metalTex.roughnessMap}
          roughness={1}
          metalness={0.82}
        />
      </mesh>
      <mesh position={[0, 1.05, 0]}>
        <cylinderGeometry args={[0.028, 0.032, 2.0, 8]} />
        <meshStandardMaterial color="#475569" metalness={0.85} roughness={0.28} />
      </mesh>
      <mesh position={[0, 2.05, 0]}>
        <cylinderGeometry args={[0.2, 0.29, 0.36, 18, 1, true]} />
        <meshStandardMaterial
          color="#fde68a"
          emissive="#f59e0b"
          emissiveIntensity={1.15}
          roughness={0.78}
          side={DoubleSide}
        />
      </mesh>
    </group>
  )
}
