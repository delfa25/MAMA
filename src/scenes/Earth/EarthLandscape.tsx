import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import { BackSide, BufferAttribute, CanvasTexture, Color, LinearFilter, Object3D, SphereGeometry, SRGBColorSpace, type InstancedMesh } from 'three'
import { EARTH_PATH, EARTH_TREES } from './earthLayout'

type Placement = { x: number; y: number; z: number; sx: number; sy: number; sz: number; yaw?: number }

function Instances({ placements, color, shape }: {
  placements: readonly Placement[]
  color: string
  shape: 'trunk' | 'pine' | 'crown' | 'rock' | 'grass' | 'flower' | 'hill'
}) {
  const ref = useRef<InstancedMesh | null>(null)
  useLayoutEffect(() => {
    if (!ref.current) return
    const dummy = new Object3D()
    placements.forEach((p, i) => {
      dummy.position.set(p.x, p.y, p.z)
      dummy.rotation.set(0, p.yaw ?? 0, 0)
      dummy.scale.set(p.sx, p.sy, p.sz)
      dummy.updateMatrix()
      ref.current?.setMatrixAt(i, dummy.matrix)
    })
    ref.current.instanceMatrix.needsUpdate = true
  }, [placements])
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, placements.length]}>
      {shape === 'trunk' && <cylinderGeometry args={[0.12, 0.23, 1, 7]} />}
      {shape === 'pine' && <coneGeometry args={[1, 1, 7]} />}
      {shape === 'crown' && <dodecahedronGeometry args={[1, 1]} />}
      {shape === 'rock' && <dodecahedronGeometry args={[1, 0]} />}
      {shape === 'grass' && <coneGeometry args={[0.045, 1, 3]} />}
      {shape === 'flower' && <icosahedronGeometry args={[1, 0]} />}
      {shape === 'hill' && <icosahedronGeometry args={[1, 1]} />}
      <meshStandardMaterial color={color} flatShading roughness={0.95} />
    </instancedMesh>
  )
}

function makeGroundTexture() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 512
  const ctx = canvas.getContext('2d')
  if (ctx) {
    const image = ctx.createImageData(512, 512)
    let seed = 9281
    for (let y = 0; y < 512; y++) {
      for (let x = 0; x < 512; x++) {
        seed = (seed * 16807) % 2147483647
        const noise = (seed % 100) / 100
        const patch = Math.sin(x * 0.034) * Math.cos(y * 0.027) * 8
        const i = (y * 512 + x) * 4
        image.data[i] = 52 + noise * 18 + patch
        image.data[i + 1] = 94 + noise * 24 + patch
        image.data[i + 2] = 49 + noise * 15
        image.data[i + 3] = 255
      }
    }
    ctx.putImageData(image, 0, 0)
    const px = (x: number) => ((x + 22) / 44) * 512
    const py = (z: number) => ((z + 19) / 44) * 512
    ctx.beginPath()
    EARTH_PATH.forEach(([x, z], i) => {
      if (i === 0) ctx.moveTo(px(x), py(z))
      else ctx.lineTo(px(x), py(z))
    })
    ctx.lineJoin = ctx.lineCap = 'round'
    ctx.strokeStyle = '#6c7044'
    ctx.lineWidth = 22
    ctx.stroke()
    ctx.strokeStyle = '#928454'
    ctx.lineWidth = 16
    ctx.stroke()
  }
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  texture.minFilter = LinearFilter
  return texture
}

const landscape = (() => {
  const trunks: Placement[] = []
  const pines: Placement[] = []
  const crowns: Placement[] = []
  EARTH_TREES.forEach(({ x, z, scale: s, conifer, rotation }) => {
    trunks.push({ x, y: 1.1 * s, z, sx: s, sy: 2.2 * s, sz: s, yaw: rotation })
    if (conifer) {
      for (let tier = 0; tier < 3; tier++) {
        const r = (1.5 - tier * 0.3) * s
        pines.push({ x, y: (2.15 + tier * 0.85) * s, z, sx: r, sy: 2.1 * s, sz: r, yaw: rotation })
      }
    } else {
      crowns.push({ x, y: 2.8 * s, z, sx: 1.45 * s, sy: 1.65 * s, sz: 1.4 * s, yaw: rotation })
      crowns.push({ x: x + 0.85 * s, y: 2.6 * s, z, sx: 0.85 * s, sy: 0.95 * s, sz: 0.95 * s, yaw: rotation })
    }
  })
  const grass: Placement[] = []
  const flowers: Placement[] = []
  const rocks: Placement[] = []
  let seed = 3601
  const random = () => {
    seed = (seed * 16807) % 2147483647
    return (seed - 1) / 2147483646
  }
  for (let i = 0; i < 750; i++) {
    const x = (random() - 0.5) * 35
    const z = -15 + random() * 36
    if (Math.abs(x) < 11 && random() > 0.48) continue
    const h = 0.12 + random() * 0.27
    grass.push({ x, y: h / 2, z, sx: 1, sy: h, sz: 1, yaw: random() * 6.28 })
    if (i % 8 === 0) flowers.push({ x, y: h + 0.04, z, sx: 0.075, sy: 0.085, sz: 0.075 })
  }
  for (const [x, z] of [[-12, -8], [-12, 12], [12, -8], [12, 17], [7, 12], [-5, 18]]) {
    rocks.push({ x, y: 0.25, z, sx: 0.8, sy: 0.5, sz: 0.7, yaw: random() * 6.28 })
    rocks.push({ x: x + 0.7, y: 0.13, z: z + 0.4, sx: 0.4, sy: 0.25, sz: 0.4 })
  }
  const hills: Placement[] = []
  for (let i = 0; i < 24; i++) {
    const a = i * Math.PI * 2 / 24
    hills.push({ x: Math.sin(a) * 34, y: -2, z: 3 + Math.cos(a) * 36, sx: 7 + random() * 5, sy: 5 + random() * 8, sz: 8 + random() * 4, yaw: a })
  }
  return { trunks, pines, crowns, grass, flowers, rocks, hills }
})()

function ValleySky() {
  const geometry = useMemo(() => {
    const sphere = new SphereGeometry(48, 32, 16)
    const positions = sphere.getAttribute('position')
    const colors = new Float32Array(positions.count * 3)
    const horizon = new Color('#b5d6d1')
    const zenith = new Color('#3674aa')
    const color = new Color()
    for (let i = 0; i < positions.count; i++) {
      const h = Math.max(0, Math.min(1, positions.getY(i) / 32))
      color.copy(horizon).lerp(zenith, h)
      color.toArray(colors, i * 3)
    }
    sphere.setAttribute('color', new BufferAttribute(colors, 3))
    return sphere
  }, [])
  useEffect(() => () => geometry.dispose(), [geometry])
  return (
    <mesh geometry={geometry} position={[0, 0, 3]} renderOrder={-9}>
      <meshBasicMaterial vertexColors side={BackSide} depthWrite={false} fog={false} toneMapped={false} />
    </mesh>
  )
}

export function EarthLandscape() {
  const ground = useMemo(() => makeGroundTexture(), [])
  useEffect(() => () => ground.dispose(), [ground])
  return (
    <group name="terre-vallee-forestiere">
      <ValleySky />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.035, 3]}>
        <planeGeometry args={[110, 110]} />
        <meshStandardMaterial color="#49663b" roughness={1} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 3]}>
        <planeGeometry args={[44, 44]} />
        <meshStandardMaterial map={ground} roughness={1} />
      </mesh>
      <Instances placements={landscape.hills} color="#395744" shape="hill" />
      <Instances placements={landscape.trunks} color="#6b4830" shape="trunk" />
      <Instances placements={landscape.pines} color="#235b3a" shape="pine" />
      <Instances placements={landscape.crowns} color="#5c8d42" shape="crown" />
      <Instances placements={landscape.grass} color="#709650" shape="grass" />
      <Instances placements={landscape.flowers} color="#f6d781" shape="flower" />
      <Instances placements={landscape.rocks} color="#798171" shape="rock" />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[11, 0.035, 12]} scale={[2.85, 2.75, 1]}>
        <circleGeometry args={[1, 48]} />
        <meshStandardMaterial color="#427f78" metalness={0.2} roughness={0.3} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[11, 0.045, 12]} scale={[2.65, 2.55, 1]}>
        <circleGeometry args={[1, 48]} />
        <meshStandardMaterial color="#438b88" metalness={0.22} roughness={0.24} />
      </mesh>
      {[[10.2, 11], [12.1, 12.4], [10.5, 13.1]].map(([x, z]) => (
        <mesh key={x} rotation={[-Math.PI / 2, 0, 0]} position={[x, 0.065, z]}>
          <circleGeometry args={[0.23, 12]} />
          <meshStandardMaterial color="#6a9b49" roughness={0.9} />
        </mesh>
      ))}
    </group>
  )
}
