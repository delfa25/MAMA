import { useEffect, useMemo, useRef, useLayoutEffect } from 'react'
import { BackSide, BufferAttribute, CanvasTexture, Color, Object3D, SphereGeometry, SRGBColorSpace, type InstancedMesh } from 'three'
import type { PlanetId } from './planets'
import { ALIEN_EDGES, type FormationPlacement as Place } from './planetLayout'

type WorldVariant = Exclude<PlanetId, 'terre'>

function Instances({ places, shape, color }: {
  places: readonly Place[]
  shape: 'crystal' | 'stone' | 'pearl'
  color: string
}) {
  const ref = useRef<InstancedMesh | null>(null)
  useLayoutEffect(() => {
    if (!ref.current) return
    const obj = new Object3D()
    places.forEach((p, i) => {
      obj.position.set(p.x, p.y, p.z)
      obj.rotation.set(0, p.yaw, 0)
      obj.scale.set(p.sx, p.sy, p.sz)
      obj.updateMatrix()
      ref.current?.setMatrixAt(i, obj.matrix)
    })
    ref.current.instanceMatrix.needsUpdate = true
  }, [places])
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, places.length]}>
      {shape === 'crystal' && <octahedronGeometry args={[1, 0]} />}
      {shape === 'stone' && <dodecahedronGeometry args={[1, 0]} />}
      {shape === 'pearl' && <icosahedronGeometry args={[1, 1]} />}
      <meshStandardMaterial color={color} flatShading roughness={shape === 'stone' ? 0.85 : 0.38} metalness={0.15} />
    </instancedMesh>
  )
}

const formations: Record<WorldVariant, Place[]> = {
  vesper: ALIEN_EDGES.flatMap((p) => [-1, 0, 1].map((offset) => ({
    ...p, x: p.x + offset * 0.4, z: p.z + offset * 0.28, y: p.sy * 0.48,
    sx: 0.55, sy: p.sy * (offset === 0 ? 1 : 0.68), sz: 0.55,
  }))),
  nacre: ALIEN_EDGES.map((p) => ({ ...p, y: p.sy * 0.32, sx: 1.1, sy: p.sy * 0.55, sz: 1.25 })),
}
const pearls: Place[] = ALIEN_EDGES.map((p) => ({ ...p, y: p.sy * 0.95, sx: 0.26, sy: 0.26, sz: 0.26 }))
const distant: Place[] = Array.from({ length: 24 }, (_, i) => {
  const a = i * Math.PI * 2 / 24
  return { x: Math.sin(a) * 34, y: -2, z: 3 + Math.cos(a) * 36,
    sx: 5 + i % 4, sy: 4 + i % 5, sz: 6 + i % 3, yaw: a }
})
const islets: Place[] = Array.from({ length: 12 }, (_, i) => {
  const a = i * Math.PI * 2 / 12
  return { x: Math.sin(a) * 26, y: -0.2, z: 3 + Math.cos(a) * 28,
    sx: 1.8 + i % 3, sy: 0.32, sz: 1.5 + i % 2, yaw: a }
})

function Sky({ variant }: { variant: WorldVariant }) {
  const geometry = useMemo(() => {
    const sphere = new SphereGeometry(48, 32, 16)
    const pos = sphere.getAttribute('position')
    const colors = new Float32Array(pos.count * 3)
    const horizon = new Color(variant === 'vesper' ? '#e3a4b8' : '#bce8e6')
    const top = new Color(variant === 'vesper' ? '#523c87' : '#237ba5')
    const c = new Color()
    for (let i = 0; i < pos.count; i++) {
      c.copy(horizon).lerp(top, Math.max(0, Math.min(1, pos.getY(i) / 30)))
      c.toArray(colors, i * 3)
    }
    sphere.setAttribute('color', new BufferAttribute(colors, 3))
    return sphere
  }, [variant])
  useEffect(() => () => geometry.dispose(), [geometry])
  return (
    <mesh geometry={geometry} position={[0, 0, 3]} renderOrder={-9}>
      <meshBasicMaterial vertexColors side={BackSide} depthWrite={false} fog={false} toneMapped={false} />
    </mesh>
  )
}

function groundTexture(variant: WorldVariant) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 256
  const ctx = canvas.getContext('2d')
  if (ctx) {
    ctx.fillStyle = variant === 'vesper' ? '#ad776f' : '#cbbd93'
    ctx.fillRect(0, 0, 256, 256)
    ctx.strokeStyle = variant === 'vesper' ? '#d19784' : '#dfd0a6'
    ctx.lineWidth = 1
    for (let y = -8; y < 264; y += 5) {
      ctx.beginPath()
      for (let x = 0; x <= 256; x += 4) {
        const yy = y + Math.sin(x * 0.055 + y * 0.035) * 3
        if (x === 0) ctx.moveTo(x, yy)
        else ctx.lineTo(x, yy)
      }
      ctx.stroke()
    }
  }
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  return texture
}

export function PlanetLandscape({ variant }: { variant: WorldVariant }) {
  const ground = useMemo(() => groundTexture(variant), [variant])
  useEffect(() => () => ground.dispose(), [ground])
  return (
    <group name={`paysage-${variant}`}>
      <Sky variant={variant} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.06, 3]}>
        <planeGeometry args={[110, 110]} />
        <meshStandardMaterial color={variant === 'vesper' ? '#83536b' : '#3299a4'} roughness={0.3} metalness={0.2} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 3]}>
        <planeGeometry args={[41, 43]} />
        <meshStandardMaterial map={ground} roughness={0.9} />
      </mesh>
      <Instances places={distant} shape="stone" color={variant === 'vesper' ? '#69517d' : '#547f87'} />
      {variant === 'nacre' && <Instances places={islets} shape="stone" color="#c5b68c" />}
      <Instances places={formations[variant]} shape={variant === 'vesper' ? 'crystal' : 'stone'}
        color={variant === 'vesper' ? '#ad73db' : '#83b5b7'} />
      {variant === 'nacre' && <Instances places={pearls} shape="pearl" color="#d0f2e9" />}
      <group position={[0, 0, 19]} name="arche-naturelle">
        <mesh>
          <torusGeometry args={[3, 0.45, 6, 18, Math.PI]} />
          <meshStandardMaterial color={variant === 'vesper' ? '#a16bc2' : '#81afb1'} flatShading roughness={0.7} />
        </mesh>
      </group>
    </group>
  )
}
