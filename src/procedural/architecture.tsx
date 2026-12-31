import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { DoubleSide, InstancedMesh, Object3D, type MeshStandardMaterial } from 'three'
import { getProceduralTextureSet } from './textures'

export interface PillarFieldProps {
  positions: ReadonlyArray<readonly [number, number, number]>
  ledColor?: string
  height?: number
}

// Piliers architecturaux détaillés (socle + fût plâtre + chapiteau métal brossé + bandeau LED respirant) via InstancedMesh
export function PillarField({
  positions,
  ledColor = '#00f0ff',
  height = 4.6,
}: PillarFieldProps) {
  const shaftRef = useRef<InstancedMesh | null>(null)
  const baseRef = useRef<InstancedMesh | null>(null)
  const capRef = useRef<InstancedMesh | null>(null)
  const ledRef = useRef<InstancedMesh | null>(null)
  const ledMatRef = useRef<MeshStandardMaterial | null>(null)

  const plasterTex = useMemo(() => getProceduralTextureSet('plaster'), [])
  const metalTex = useMemo(() => getProceduralTextureSet('brushedMetal'), [])

  useEffect(() => {
    const dummy = new Object3D()
    positions.forEach((pos, i) => {
      const zFace = pos[2] > 0 ? -0.225 : 0.225

      // Socle
      dummy.position.set(pos[0], 0.16, pos[2])
      dummy.rotation.set(0, 0, 0)
      dummy.scale.set(1, 1, 1)
      dummy.updateMatrix()
      baseRef.current?.setMatrixAt(i, dummy.matrix)

      // Fût
      dummy.position.set(pos[0], height * 0.5, pos[2])
      dummy.updateMatrix()
      shaftRef.current?.setMatrixAt(i, dummy.matrix)

      // Chapiteau
      dummy.position.set(pos[0], height - 0.14, pos[2])
      dummy.updateMatrix()
      capRef.current?.setMatrixAt(i, dummy.matrix)

      // Bandeau LED encastré
      dummy.position.set(pos[0], height * 0.5, pos[2] + zFace)
      dummy.updateMatrix()
      ledRef.current?.setMatrixAt(i, dummy.matrix)
    })

    if (baseRef.current) baseRef.current.instanceMatrix.needsUpdate = true
    if (shaftRef.current) shaftRef.current.instanceMatrix.needsUpdate = true
    if (capRef.current) capRef.current.instanceMatrix.needsUpdate = true
    if (ledRef.current) ledRef.current.instanceMatrix.needsUpdate = true
  }, [height, positions])

  const elapsedRef = useRef(0)
  useFrame((_state, delta) => {
    elapsedRef.current += Math.min(delta, 0.05)
    if (ledMatRef.current) {
      ledMatRef.current.emissiveIntensity = 0.85 + Math.sin(elapsedRef.current * 1.45) * 0.28
    }
  })

  return (
    <group name="procedural-pillars">
      <instancedMesh ref={baseRef} args={[undefined, undefined, positions.length]}>
        <boxGeometry args={[0.58, 0.32, 0.58]} />
        <meshStandardMaterial
          color="#475569"
          map={metalTex.map}
          roughnessMap={metalTex.roughnessMap}
          roughness={1}
          metalness={0.82}
        />
      </instancedMesh>
      <instancedMesh ref={shaftRef} args={[undefined, undefined, positions.length]}>
        <boxGeometry args={[0.42, height - 0.58, 0.42]} />
        <meshStandardMaterial
          map={plasterTex.map}
          bumpMap={plasterTex.bumpMap}
          bumpScale={0.02}
          roughnessMap={plasterTex.roughnessMap}
          roughness={1}
          metalness={0.08}
        />
      </instancedMesh>
      <instancedMesh ref={capRef} args={[undefined, undefined, positions.length]}>
        <boxGeometry args={[0.62, 0.28, 0.62]} />
        <meshStandardMaterial
          color="#475569"
          map={metalTex.map}
          roughnessMap={metalTex.roughnessMap}
          roughness={1}
          metalness={0.82}
        />
      </instancedMesh>
      <instancedMesh ref={ledRef} args={[undefined, undefined, positions.length]}>
        <boxGeometry args={[0.055, height - 1.1, 0.04]} />
        <meshStandardMaterial
          ref={ledMatRef}
          color={ledColor}
          emissive={ledColor}
          emissiveIntensity={1.0}
        />
      </instancedMesh>
    </group>
  )
}

export interface ArchitecturalWallProps {
  position: [number, number, number]
  width: number
  height?: number
  rotationY?: number
  ledColor?: string
}

// Mur architectural en plâtre texturé avec plinthe, corniche et bandeau LED encastré
export function ArchitecturalWall({
  position,
  width,
  height = 4.6,
  rotationY = 0,
  ledColor = '#00f0ff',
}: ArchitecturalWallProps) {
  const plasterTex = useMemo(() => getProceduralTextureSet('plaster'), [])
  const metalTex = useMemo(() => getProceduralTextureSet('brushedMetal'), [])

  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      {/* Panneau principal */}
      <mesh position={[0, height * 0.5, 0]}>
        <boxGeometry args={[width, height, 0.22]} />
        <meshStandardMaterial
          map={plasterTex.map}
          bumpMap={plasterTex.bumpMap}
          bumpScale={0.025}
          roughnessMap={plasterTex.roughnessMap}
          roughness={1}
          metalness={0.06}
        />
      </mesh>
      {/* Plinthe métal sombre */}
      <mesh position={[0, 0.12, 0.12]}>
        <boxGeometry args={[width, 0.24, 0.06]} />
        <meshStandardMaterial
          color="#1e293b"
          map={metalTex.map}
          roughnessMap={metalTex.roughnessMap}
          roughness={1}
          metalness={0.8}
        />
      </mesh>
      {/* Corniche haute */}
      <mesh position={[0, height - 0.1, 0.12]}>
        <boxGeometry args={[width, 0.2, 0.1]} />
        <meshStandardMaterial
          color="#1e293b"
          map={metalTex.map}
          roughnessMap={metalTex.roughnessMap}
          roughness={1}
          metalness={0.8}
        />
      </mesh>
      {/* Bandeau LED encastré */}
      <mesh position={[0, 0.27, 0.135]}>
        <boxGeometry args={[width - 0.4, 0.035, 0.02]} />
        <meshStandardMaterial color={ledColor} emissive={ledColor} emissiveIntensity={1.1} />
      </mesh>
    </group>
  )
}

export interface WindowBayWallProps {
  position: [number, number, number]
  width: number
  height?: number
  rotationY?: number
  ledColor?: string
  bayCount?: number
  lowWallHeight?: number
}

// Grande façade architecturale à baies vitrées (muret bas + plinthe + LED + montants acier + vitrage léger)
export function WindowBayWall({
  position,
  width,
  height = 6.2,
  rotationY = 0,
  ledColor = '#00f0ff',
  bayCount = 5,
  lowWallHeight = 0.72,
}: WindowBayWallProps) {
  const plasterTex = useMemo(() => getProceduralTextureSet('plaster'), [])
  const metalTex = useMemo(() => getProceduralTextureSet('brushedMetal'), [])

  const mullionPositions = useMemo(() => {
    const arr: number[] = []
    for (let i = 0; i <= bayCount; i++) {
      arr.push(-width * 0.5 + (width / bayCount) * i)
    }
    return arr
  }, [bayCount, width])

  const glassHeight = height - lowWallHeight - 0.35

  return (
    <group position={position} rotation={[0, rotationY, 0]} name="procedural-window-bay-wall">
      {/* Allège / muret bas */}
      <mesh position={[0, lowWallHeight * 0.5, 0]}>
        <boxGeometry args={[width, lowWallHeight, 0.28]} />
        <meshStandardMaterial
          map={plasterTex.map}
          bumpMap={plasterTex.bumpMap}
          bumpScale={0.022}
          roughnessMap={plasterTex.roughnessMap}
          roughness={1}
          metalness={0.08}
        />
      </mesh>
      {/* Plinthe métal sombre */}
      <mesh position={[0, 0.12, 0.15]}>
        <boxGeometry args={[width, 0.24, 0.06]} />
        <meshStandardMaterial
          color="#1e293b"
          map={metalTex.map}
          roughnessMap={metalTex.roughnessMap}
          roughness={1}
          metalness={0.82}
        />
      </mesh>
      {/* Bandeau LED bas */}
      <mesh position={[0, 0.27, 0.165]}>
        <boxGeometry args={[width - 0.4, 0.035, 0.02]} />
        <meshStandardMaterial color={ledColor} emissive={ledColor} emissiveIntensity={1.15} />
      </mesh>
      {/* Rebord haut du muret */}
      <mesh position={[0, lowWallHeight + 0.04, 0.04]}>
        <boxGeometry args={[width, 0.08, 0.34]} />
        <meshStandardMaterial
          color="#334155"
          map={metalTex.map}
          roughnessMap={metalTex.roughnessMap}
          roughness={1}
          metalness={0.82}
        />
      </mesh>

      {/* Vitrage panoramique laissant voir le ciel procédural */}
      <mesh position={[0, lowWallHeight + 0.08 + glassHeight * 0.5, 0]}>
        <planeGeometry args={[width - 0.2, glassHeight]} />
        <meshStandardMaterial
          color="#1e293b"
          roughness={0.08}
          metalness={0.72}
          transparent
          opacity={0.16}
          side={DoubleSide}
        />
      </mesh>

      {/* Montants verticaux en acier brossé */}
      {mullionPositions.map((mx, i) => (
        <mesh key={i} position={[mx, height * 0.5, 0]}>
          <boxGeometry args={[i === 0 || i === bayCount ? 0.34 : 0.18, height, 0.3]} />
          <meshStandardMaterial
            color="#334155"
            map={metalTex.map}
            roughnessMap={metalTex.roughnessMap}
            roughness={1}
            metalness={0.85}
          />
        </mesh>
      ))}

      {/* Traverse intermédiaire horizontale */}
      <mesh position={[0, lowWallHeight + glassHeight * 0.58, 0]}>
        <boxGeometry args={[width, 0.09, 0.16]} />
        <meshStandardMaterial
          color="#334155"
          map={metalTex.map}
          roughnessMap={metalTex.roughnessMap}
          roughness={1}
          metalness={0.82}
        />
      </mesh>

      {/* Corniche supérieure + liseré LED discret */}
      <mesh position={[0, height - 0.14, 0.04]}>
        <boxGeometry args={[width + 0.3, 0.28, 0.38]} />
        <meshStandardMaterial
          color="#1e293b"
          map={metalTex.map}
          roughnessMap={metalTex.roughnessMap}
          roughness={1}
          metalness={0.84}
        />
      </mesh>
      <mesh position={[0, height - 0.3, 0.18]}>
        <boxGeometry args={[width - 0.4, 0.04, 0.025]} />
        <meshStandardMaterial color={ledColor} emissive={ledColor} emissiveIntensity={0.85} />
      </mesh>
    </group>
  )
}
