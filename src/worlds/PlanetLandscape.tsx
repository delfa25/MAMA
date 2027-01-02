import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import { BackSide, BufferAttribute, CanvasTexture, Color, Object3D, SphereGeometry, SRGBColorSpace, type InstancedMesh } from 'three'
import type { PlanetId } from './planets'
import { ALIEN_EDGES, type FormationPlacement as Place } from './planetLayout'

type WorldVariant = Exclude<PlanetId, 'terre'>

function Instances({
  places,
  shape,
  color,
}: {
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
  vesper: ALIEN_EDGES.flatMap((p) =>
    [-1, 0, 1].map((offset) => ({
      ...p,
      x: p.x + offset * 0.65,
      z: p.z + offset * 0.42,
      y: p.sy * 0.48,
      sx: 0.78,
      sy: p.sy * (offset === 0 ? 1 : 0.68),
      sz: 0.78,
    })),
  ),
  nacre: ALIEN_EDGES.map((p) => ({ ...p, y: p.sy * 0.32, sx: 1.5, sy: p.sy * 0.58, sz: 1.65 })),
}
const pearls: Place[] = ALIEN_EDGES.map((p) => ({ ...p, y: p.sy * 0.92, sx: 0.38, sy: 0.38, sz: 0.38 }))
const distant: Place[] = Array.from({ length: 28 }, (_, i) => {
  const a = (i * Math.PI * 2) / 28
  return {
    x: Math.sin(a) * 74,
    y: -3,
    z: 18 + Math.cos(a) * 76,
    sx: 10 + (i % 4) * 3,
    sy: 8 + (i % 5) * 2.5,
    sz: 10 + (i % 3) * 3,
    yaw: a,
  }
})
const islets: Place[] = Array.from({ length: 14 }, (_, i) => {
  const a = (i * Math.PI * 2) / 14
  return {
    x: Math.sin(a) * 56,
    y: -0.25,
    z: 18 + Math.cos(a) * 58,
    sx: 3.4 + (i % 3) * 1.4,
    sy: 0.48,
    sz: 2.8 + (i % 2) * 1.2,
    yaw: a,
  }
})

function Sky({ variant }: { variant: WorldVariant }) {
  const geometry = useMemo(() => {
    const sphere = new SphereGeometry(118, 32, 16)
    const pos = sphere.getAttribute('position')
    const colors = new Float32Array(pos.count * 3)
    const horizon = new Color(variant === 'vesper' ? '#e3a4b8' : '#bce8e6')
    const top = new Color(variant === 'vesper' ? '#523c87' : '#237ba5')
    const c = new Color()
    for (let i = 0; i < pos.count; i++) {
      c.copy(horizon).lerp(top, Math.max(0, Math.min(1, pos.getY(i) / 70)))
      c.toArray(colors, i * 3)
    }
    sphere.setAttribute('color', new BufferAttribute(colors, 3))
    return sphere
  }, [variant])
  useEffect(() => () => geometry.dispose(), [geometry])
  return (
    <mesh geometry={geometry} position={[0, 0, 18]} renderOrder={-9}>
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
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.06, 18]}>
        <planeGeometry args={[240, 240]} />
        <meshStandardMaterial color={variant === 'vesper' ? '#83536b' : '#3299a4'} roughness={0.3} metalness={0.2} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 18]}>
        <planeGeometry args={[92, 96]} />
        <meshStandardMaterial map={ground} roughness={0.9} />
      </mesh>
      <Instances places={distant} shape="stone" color={variant === 'vesper' ? '#69517d' : '#547f87'} />
      {variant === 'nacre' && <Instances places={islets} shape="stone" color="#c5b68c" />}
      <Instances
        places={formations[variant]}
        shape={variant === 'vesper' ? 'crystal' : 'stone'}
        color={variant === 'vesper' ? '#ad73db' : '#83b5b7'}
      />
      {variant === 'nacre' && <Instances places={pearls} shape="pearl" color="#d0f2e9" />}
      <group position={[0, 0, 52]} name="arche-naturelle">
        <mesh>
          <torusGeometry args={[6.2, 0.85, 6, 24, Math.PI]} />
          <meshStandardMaterial color={variant === 'vesper' ? '#a16bc2' : '#81afb1'} flatShading roughness={0.7} />
        </mesh>
      </group>
    </group>
  )
}
