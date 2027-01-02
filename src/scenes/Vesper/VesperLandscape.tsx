import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import {
  BackSide,
  BufferAttribute,
  Color,
  Object3D,
  PlaneGeometry,
  SphereGeometry,
  type InstancedMesh,
  type MeshStandardMaterial,
  type Points,
} from 'three'
import {
  getVesperHeight,
  VESPER_BARRIERS,
  VESPER_BUNKERS,
  VESPER_CRATERS,
  VESPER_CRATES,
  VESPER_FIRES,
  VESPER_STUMPS,
  VESPER_TOWERS,
} from './vesperLayout'

const ASH_COUNT = 95

function VesperWarSky() {
  const geometry = useMemo(() => {
    const sphere = new SphereGeometry(185, 32, 18)
    const pos = sphere.getAttribute('position')
    const colors = new Float32Array(pos.count * 3)
    const emberHorizon = new Color('#6d3a26')
    const smokeMid = new Color('#362c2b')
    const ashZenith = new Color('#16181f')
    const c = new Color()
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i)
      const h = Math.max(0, Math.min(1, y / 110))
      if (h < 0.35) {
        c.copy(emberHorizon).lerp(smokeMid, h / 0.35)
      } else {
        c.copy(smokeMid).lerp(ashZenith, (h - 0.35) / 0.65)
      }
      c.toArray(colors, i * 3)
    }
    sphere.setAttribute('color', new BufferAttribute(colors, 3))
    return sphere
  }, [])
  useEffect(() => () => geometry.dispose(), [geometry])
  return (
    <mesh geometry={geometry} position={[0, 0, 0]} renderOrder={-9}>
      <meshBasicMaterial vertexColors side={BackSide} depthWrite={false} fog={false} toneMapped={false} />
    </mesh>
  )
}

function AshAndEmbers() {
  const pointsRef = useRef<Points | null>(null)
  const positions = useMemo(() => {
    const arr = new Float32Array(ASH_COUNT * 3)
    let seed = 31337
    const rand = () => {
      seed = (seed * 16807) % 2147483647
      return (seed - 1) / 2147483646
    }
    for (let i = 0; i < ASH_COUNT; i++) {
      arr[i * 3] = (rand() - 0.5) * 180
      arr[i * 3 + 1] = 1.5 + rand() * 20
      arr[i * 3 + 2] = (rand() - 0.5) * 180
    }
    return arr
  }, [])
  const timeRef = useRef(0)

  useFrame((_state, delta) => {
    const pts = pointsRef.current
    if (!pts) return
    timeRef.current += Math.min(delta, 0.05)
    pts.position.x = Math.sin(timeRef.current * 0.2) * 3.5
    pts.position.y = Math.cos(timeRef.current * 0.3) * 0.9
  })

  return (
    <points ref={pointsRef}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
      </bufferGeometry>
      <pointsMaterial color="#fb923c" size={0.28} transparent opacity={0.62} depthWrite={false} />
    </points>
  )
}

// Environnement de guerre Vesper (terrain 260×260 à relief réel + structures InstancedMesh)
export function VesperLandscape() {
  const bunkerRef = useRef<InstancedMesh | null>(null)
  const bunkerCapRef = useRef<InstancedMesh | null>(null)
  const barrierRef = useRef<InstancedMesh | null>(null)
  const crateRef = useRef<InstancedMesh | null>(null)
  const towerRef = useRef<InstancedMesh | null>(null)
  const beaconRef = useRef<InstancedMesh | null>(null)
  const beaconMatRef = useRef<MeshStandardMaterial | null>(null)
  const stumpRef = useRef<InstancedMesh | null>(null)
  const craterRef = useRef<InstancedMesh | null>(null)
  const fireBarrelRef = useRef<InstancedMesh | null>(null)
  const fireGlowRef = useRef<InstancedMesh | null>(null)
  const fireMatRef = useRef<MeshStandardMaterial | null>(null)

  // Terrain 260×260 avec relief multi-collines + couleurs de guerre (boue, cendre, olive, rouille)
  const terrainGeo = useMemo(() => {
    const geo = new PlaneGeometry(260, 260, 72, 72)
    geo.rotateX(-Math.PI / 2)
    const pos = geo.getAttribute('position')
    const colors = new Float32Array(pos.count * 3)
    const cAsh = new Color('#2e2a28')
    const cMud = new Color('#523f2f')
    const cOlive = new Color('#3d442e')
    const cRust = new Color('#5c2f22')
    const tmp = new Color()

    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i)
      const z = pos.getZ(i)
      const y = getVesperHeight(x, z)
      pos.setY(i, y)

      const rCenter = Math.hypot(x, z - 8)
      const mixA = (Math.sin(x * 0.045) * Math.cos(z * 0.04) + 1) * 0.5
      if (rCenter < 22) {
        tmp.copy(cRust).lerp(cAsh, rCenter / 22)
      } else if (y > 4.2) {
        tmp.copy(cAsh).lerp(cMud, 0.35)
      } else {
        tmp.copy(cMud).lerp(cOlive, mixA * 0.72)
      }
      if (Math.hypot(x - 52, z - 12) < 12 || Math.hypot(x + 54, z + 18) < 13) {
        tmp.lerp(cAsh, 0.7)
      }
      tmp.toArray(colors, i * 3)
    }

    geo.setAttribute('color', new BufferAttribute(colors, 3))
    geo.computeVertexNormals()
    return geo
  }, [])

  useEffect(() => () => terrainGeo.dispose(), [terrainGeo])

  useLayoutEffect(() => {
    const d = new Object3D()

    if (bunkerRef.current && bunkerCapRef.current) {
      VESPER_BUNKERS.forEach((b, i) => {
        const y = getVesperHeight(b.x, b.z)
        d.position.set(b.x, y + b.h * 0.42, b.z)
        d.rotation.set(0, b.yaw, 0)
        d.scale.set(b.w, b.h, b.d)
        d.updateMatrix()
        bunkerRef.current?.setMatrixAt(i, d.matrix)

        d.position.set(b.x, y + b.h * 0.94, b.z)
        d.scale.set(b.w + 0.5, 0.45, b.d + 0.6)
        d.updateMatrix()
        bunkerCapRef.current?.setMatrixAt(i, d.matrix)
      })
      bunkerRef.current.instanceMatrix.needsUpdate = true
      bunkerCapRef.current.instanceMatrix.needsUpdate = true
    }

    if (barrierRef.current) {
      VESPER_BARRIERS.forEach((b, i) => {
        const y = getVesperHeight(b.x, b.z)
        d.position.set(b.x, y + b.h * 0.4, b.z)
        d.rotation.set(0, b.yaw, 0)
        d.scale.set(b.w, b.h, b.d)
        d.updateMatrix()
        barrierRef.current?.setMatrixAt(i, d.matrix)
      })
      barrierRef.current.instanceMatrix.needsUpdate = true
    }

    if (crateRef.current) {
      VESPER_CRATES.forEach((c, i) => {
        const y = getVesperHeight(c.x, c.z)
        d.position.set(c.x, y + c.h * 0.42, c.z)
        d.rotation.set(0, c.yaw, 0)
        d.scale.set(c.w, c.h, c.d)
        d.updateMatrix()
        crateRef.current?.setMatrixAt(i, d.matrix)
      })
      crateRef.current.instanceMatrix.needsUpdate = true
    }

    if (towerRef.current && beaconRef.current) {
      VESPER_TOWERS.forEach((t, i) => {
        const y = getVesperHeight(t.x, t.z)
        const h = 11.5 * t.scale
        d.position.set(t.x, y + h * 0.5 - 0.5, t.z)
        d.rotation.set(0, t.yaw, 0)
        d.scale.set(t.scale, h, t.scale)
        d.updateMatrix()
        towerRef.current?.setMatrixAt(i, d.matrix)

        d.position.set(t.x, y + h - 0.2, t.z)
        d.scale.set(0.42, 0.42, 0.42)
        d.updateMatrix()
        beaconRef.current?.setMatrixAt(i, d.matrix)
      })
      towerRef.current.instanceMatrix.needsUpdate = true
      beaconRef.current.instanceMatrix.needsUpdate = true
    }

    if (stumpRef.current) {
      VESPER_STUMPS.forEach((s, i) => {
        const y = getVesperHeight(s.x, s.z)
        const h = 2.6 * s.scale
        d.position.set(s.x, y + h * 0.42, s.z)
        d.rotation.set(0.08 * Math.sin(s.yaw), s.yaw, 0.08 * Math.cos(s.yaw))
        d.scale.set(s.scale, h, s.scale)
        d.updateMatrix()
        stumpRef.current?.setMatrixAt(i, d.matrix)
      })
      stumpRef.current.instanceMatrix.needsUpdate = true
    }

    if (craterRef.current) {
      VESPER_CRATERS.forEach((c, i) => {
        const y = getVesperHeight(c.x, c.z)
        d.position.set(c.x, y + 0.06, c.z)
        d.rotation.set(-Math.PI / 2, 0, c.yaw)
        d.scale.set(c.scale, c.scale * 0.9, 1)
        d.updateMatrix()
        craterRef.current?.setMatrixAt(i, d.matrix)
      })
      craterRef.current.instanceMatrix.needsUpdate = true
    }

    if (fireBarrelRef.current && fireGlowRef.current) {
      VESPER_FIRES.forEach((f, i) => {
        const y = getVesperHeight(f.x, f.z)
        d.position.set(f.x, y + 0.55 * f.scale, f.z)
        d.rotation.set(0, 0, 0)
        d.scale.set(f.scale, f.scale, f.scale)
        d.updateMatrix()
        fireBarrelRef.current?.setMatrixAt(i, d.matrix)

        d.position.set(f.x, y + 1.25 * f.scale, f.z)
        d.scale.set(0.36 * f.scale, 0.55 * f.scale, 0.36 * f.scale)
        d.updateMatrix()
        fireGlowRef.current?.setMatrixAt(i, d.matrix)
      })
      fireBarrelRef.current.instanceMatrix.needsUpdate = true
      fireGlowRef.current.instanceMatrix.needsUpdate = true
    }
  }, [])

  const tRef = useRef(0)
  useFrame((_state, delta) => {
    tRef.current += Math.min(delta, 0.05)
    if (fireMatRef.current) {
      fireMatRef.current.emissiveIntensity = 1.6 + Math.sin(tRef.current * 9.5) * 0.45 + Math.cos(tRef.current * 14.3) * 0.25
    }
    if (beaconMatRef.current) {
      beaconMatRef.current.emissiveIntensity = Math.sin(tRef.current * 2.8) > 0.25 ? 2.2 : 0.2
    }
  })

  return (
    <group name="vesper-warzone-landscape">
      <VesperWarSky />
      <AshAndEmbers />

      {/* Terrain 260×260 à relief variable */}
      <mesh geometry={terrainGeo}>
        <meshStandardMaterial vertexColors roughness={0.94} metalness={0.08} flatShading />
      </mesh>

      {/* Cratères sombres brûlés */}
      <instancedMesh ref={craterRef} args={[undefined, undefined, VESPER_CRATERS.length]}>
        <circleGeometry args={[1, 16]} />
        <meshStandardMaterial color="#1f1916" roughness={0.98} />
      </instancedMesh>

      {/* Bunkers béton armé */}
      <instancedMesh ref={bunkerRef} args={[undefined, undefined, VESPER_BUNKERS.length]}>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color="#4a4842" roughness={0.92} metalness={0.12} />
      </instancedMesh>
      <instancedMesh ref={bunkerCapRef} args={[undefined, undefined, VESPER_BUNKERS.length]}>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color="#35332f" roughness={0.86} metalness={0.22} />
      </instancedMesh>

      {/* Barricades béton Jersey */}
      <instancedMesh ref={barrierRef} args={[undefined, undefined, VESPER_BARRIERS.length]}>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color="#59564e" roughness={0.9} metalness={0.1} />
      </instancedMesh>

      {/* Caisses militaires olive drab */}
      <instancedMesh ref={crateRef} args={[undefined, undefined, VESPER_CRATES.length]}>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color="#4b5134" roughness={0.78} metalness={0.28} />
      </instancedMesh>

      {/* Pylônes de guet / antennes rouillées */}
      <instancedMesh ref={towerRef} args={[undefined, undefined, VESPER_TOWERS.length]}>
        <cylinderGeometry args={[0.32, 0.72, 1, 6]} />
        <meshStandardMaterial color="#4a3126" roughness={0.72} metalness={0.58} />
      </instancedMesh>
      <instancedMesh ref={beaconRef} args={[undefined, undefined, VESPER_TOWERS.length]}>
        <sphereGeometry args={[1, 8, 8]} />
        <meshStandardMaterial
          ref={beaconMatRef}
          color="#ef4444"
          emissive="#ef4444"
          emissiveIntensity={2.0}
        />
      </instancedMesh>

      {/* Arbres calcinés */}
      <instancedMesh ref={stumpRef} args={[undefined, undefined, VESPER_STUMPS.length]}>
        <cylinderGeometry args={[0.14, 0.42, 1, 6]} />
        <meshStandardMaterial color="#2a221d" roughness={0.96} />
      </instancedMesh>

      {/* Barils en feu / foyers de guerre */}
      <instancedMesh ref={fireBarrelRef} args={[undefined, undefined, VESPER_FIRES.length]}>
        <cylinderGeometry args={[0.42, 0.42, 1.1, 10]} />
        <meshStandardMaterial color="#47281e" roughness={0.7} metalness={0.62} />
      </instancedMesh>
      <instancedMesh ref={fireGlowRef} args={[undefined, undefined, VESPER_FIRES.length]}>
        <octahedronGeometry args={[1, 0]} />
        <meshStandardMaterial
          ref={fireMatRef}
          color="#fdba74"
          emissive="#f97316"
          emissiveIntensity={1.8}
          toneMapped={false}
        />
      </instancedMesh>
    </group>
  )
}
