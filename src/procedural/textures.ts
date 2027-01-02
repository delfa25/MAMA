import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from 'three'

export interface PBRTextureSet {
  map: CanvasTexture
  roughnessMap: CanvasTexture
  bumpMap: CanvasTexture
}

export type ProceduralTextureKey =
  | 'marble'
  | 'parquet'
  | 'plaster'
  | 'fabric'
  | 'brushedMetal'
  | 'darkPolish'

const cache = new Map<string, PBRTextureSet>()
const BASE_SIZES: Record<ProceduralTextureKey, number> = {
  marble: 512,
  parquet: 512,
  plaster: 256,
  fabric: 256,
  brushedMetal: 256,
  darkPolish: 512,
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function makeCanvas(size: number): [HTMLCanvasElement, CanvasRenderingContext2D | null] {
  const c = document.createElement('canvas')
  c.width = size
  c.height = size
  return [c, c.getContext('2d')]
}

function finalizeSet(
  colorCanvas: HTMLCanvasElement,
  roughCanvas: HTMLCanvasElement,
  bumpCanvas: HTMLCanvasElement,
  repeatX = 1,
  repeatY = 1,
): PBRTextureSet {
  const map = new CanvasTexture(colorCanvas)
  const roughnessMap = new CanvasTexture(roughCanvas)
  const bumpMap = new CanvasTexture(bumpCanvas)

  map.colorSpace = SRGBColorSpace
  const all = [map, roughnessMap, bumpMap]
  for (const tex of all) {
    tex.wrapS = RepeatWrapping
    tex.wrapT = RepeatWrapping
    tex.repeat.set(repeatX, repeatY)
    tex.anisotropy = 4
    tex.needsUpdate = true
  }
  return { map, roughnessMap, bumpMap }
}

function buildMarble(size: number): PBRTextureSet {
  const [cc, cx] = makeCanvas(size)
  const [rc, rx] = makeCanvas(size)
  const [bc, bx] = makeCanvas(size)
  const rand = mulberry32(4242)

  if (cx && rx && bx) {
    cx.fillStyle = '#1b2230'
    cx.fillRect(0, 0, size, size)
    rx.fillStyle = '#484848' // satin ~0.28
    rx.fillRect(0, 0, size, size)
    bx.fillStyle = '#b4b4b4'
    bx.fillRect(0, 0, size, size)

    const grid = 2
    const tile = size / grid
    for (let gy = 0; gy < grid; gy++) {
      for (let gx = 0; gx < grid; gx++) {
        const x = gx * tile
        const y = gy * tile
        const base = 28 + Math.floor(rand() * 14)
        cx.fillStyle = `rgb(${base}, ${base + 7}, ${base + 18})`
        cx.fillRect(x + 3, y + 3, tile - 6, tile - 6)

        const rVal = 62 + Math.floor(rand() * 34)
        rx.fillStyle = `rgb(${rVal}, ${rVal}, ${rVal})`
        rx.fillRect(x + 3, y + 3, tile - 6, tile - 6)

        // Veines minérales douces
        for (let v = 0; v < 5; v++) {
          const sx = x + rand() * tile
          const sy = y + rand() * tile
          const ex = x + rand() * tile
          const ey = y + rand() * tile
          cx.strokeStyle = v % 2 === 0 ? 'rgba(205, 224, 255, 0.08)' : 'rgba(10, 14, 22, 0.25)'
          cx.lineWidth = 1 + rand() * 2.2
          cx.beginPath()
          cx.moveTo(sx, sy)
          cx.bezierCurveTo(
            x + rand() * tile,
            y + rand() * tile,
            x + rand() * tile,
            y + rand() * tile,
            ex,
            ey,
          )
          cx.stroke()

          bx.strokeStyle = 'rgba(155, 155, 155, 0.3)'
          bx.lineWidth = 1.5
          bx.beginPath()
          bx.moveTo(sx, sy)
          bx.lineTo(ex, ey)
          bx.stroke()
        }

        // Joints fins mats et creusés
        cx.strokeStyle = '#090d14'
        cx.lineWidth = 4
        cx.strokeRect(x, y, tile, tile)
        rx.strokeStyle = '#dcdcdc'
        rx.lineWidth = 5
        rx.strokeRect(x, y, tile, tile)
        bx.strokeStyle = '#242424'
        bx.lineWidth = 5
        bx.strokeRect(x, y, tile, tile)
      }
    }
  }

  return finalizeSet(cc, rc, bc, 4, 3)
}

function buildParquet(size: number): PBRTextureSet {
  const [cc, cx] = makeCanvas(size)
  const [rc, rx] = makeCanvas(size)
  const [bc, bx] = makeCanvas(size)
  const rand = mulberry32(9001)

  if (cx && rx && bx) {
    const scale = size / 512
    cx.fillStyle = '#382518'
    cx.fillRect(0, 0, size, size)
    rx.fillStyle = '#9e9e9e' // ~0.62
    rx.fillRect(0, 0, size, size)
    bx.fillStyle = '#a0a0a0'
    bx.fillRect(0, 0, size, size)

    const rows = 8
    const rowH = size / rows
    for (let r = 0; r < rows; r++) {
      const y = r * rowH
      const offset = (r % 2) * 128 * scale
      for (let col = -1; col < 3; col++) {
        const x = col * 256 * scale + offset
        const warm = Math.floor(rand() * 28)
        cx.fillStyle = `rgb(${84 + warm}, ${55 + Math.floor(warm * 0.68)}, ${34 + Math.floor(warm * 0.44)})`
        cx.fillRect(x + 2 * scale, y + 2 * scale, 252 * scale, rowH - 4 * scale)

        const rough = 128 + Math.floor(rand() * 44)
        rx.fillStyle = `rgb(${rough}, ${rough}, ${rough})`
        rx.fillRect(x + 2 * scale, y + 2 * scale, 252 * scale, rowH - 4 * scale)

        // Grain de bois fin
        for (let g = 0; g < 10; g++) {
          const gy = y + (4 + rand() * (rowH - 8)) * scale
          cx.fillStyle = g % 2 === 0 ? 'rgba(24, 13, 6, 0.16)' : 'rgba(255, 210, 160, 0.04)'
          cx.fillRect(x + 3 * scale, gy, 250 * scale, (1.2 + rand()) * scale)
          bx.fillStyle = 'rgba(130, 130, 130, 0.35)'
          bx.fillRect(x + 3 * scale, gy, 250 * scale, 1.2 * scale)
        }

        // Chanfrein entre lames
        cx.strokeStyle = '#1f130b'
        cx.lineWidth = 2.5 * scale
        cx.strokeRect(x + scale, y + scale, 254 * scale, rowH - 2 * scale)
        bx.strokeStyle = '#383838'
        bx.lineWidth = 3 * scale
        bx.strokeRect(x + scale, y + scale, 254 * scale, rowH - 2 * scale)
        rx.strokeStyle = '#dcdcdc'
        rx.lineWidth = 3 * scale
        rx.strokeRect(x + scale, y + scale, 254 * scale, rowH - 2 * scale)
      }
    }
  }

  return finalizeSet(cc, rc, bc, 2, 2)
}

function buildPlaster(size: number): PBRTextureSet {
  const [cc, cx] = makeCanvas(size)
  const [rc, rx] = makeCanvas(size)
  const [bc, bx] = makeCanvas(size)
  const rand = mulberry32(1013)

  if (cx && rx && bx) {
    cx.fillStyle = '#252c38'
    cx.fillRect(0, 0, size, size)
    rx.fillStyle = '#d4d4d4' // ~0.83 mat
    rx.fillRect(0, 0, size, size)
    bx.fillStyle = '#808080'
    bx.fillRect(0, 0, size, size)

    for (let i = 0; i < 1800; i++) {
      const px = rand() * size
      const py = rand() * size
      const s = 1 + rand() * 3.5
      const light = rand() > 0.5
      cx.fillStyle = light ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.06)'
      cx.fillRect(px, py, s, s)

      const rv = 188 + Math.floor(rand() * 52)
      rx.fillStyle = `rgba(${rv},${rv},${rv},0.4)`
      rx.fillRect(px, py, s, s)

      const bv = 95 + Math.floor(rand() * 75)
      bx.fillStyle = `rgba(${bv},${bv},${bv},0.35)`
      bx.fillRect(px, py, s, s)
    }
  }

  return finalizeSet(cc, rc, bc, 2, 1)
}

function buildFabric(size: number): PBRTextureSet {
  const [cc, cx] = makeCanvas(size)
  const [rc, rx] = makeCanvas(size)
  const [bc, bx] = makeCanvas(size)
  const rand = mulberry32(31415)

  if (cx && rx && bx) {
    cx.fillStyle = '#c8ced8'
    cx.fillRect(0, 0, size, size)
    rx.fillStyle = '#e8e8e8' // ~0.91 très mat
    rx.fillRect(0, 0, size, size)
    bx.fillStyle = '#7a7a7a'
    bx.fillRect(0, 0, size, size)

    // Micro-trame tissée horizontale & verticale
    const step = 4
    for (let y = 0; y < size; y += step) {
      for (let x = 0; x < size; x += step) {
        const alt = ((x / step + y / step) % 2) === 0
        const jitter = Math.floor((rand() - 0.5) * 14)
        const cVal = (alt ? 212 : 184) + jitter
        cx.fillStyle = `rgb(${cVal},${cVal},${cVal})`
        cx.fillRect(x, y, step - 1, step - 1)

        const bVal = alt ? 185 : 95
        bx.fillStyle = `rgb(${bVal},${bVal},${bVal})`
        bx.fillRect(x, y, step - 1, step - 1)
      }
    }
  }

  return finalizeSet(cc, rc, bc, 3, 3)
}

function buildBrushedMetal(size: number): PBRTextureSet {
  const [cc, cx] = makeCanvas(size)
  const [rc, rx] = makeCanvas(size)
  const [bc, bx] = makeCanvas(size)
  const rand = mulberry32(8088)

  if (cx && rx && bx) {
    cx.fillStyle = '#9aa6b5'
    cx.fillRect(0, 0, size, size)
    rx.fillStyle = '#525252' // ~0.32 métal brossé
    rx.fillRect(0, 0, size, size)
    bx.fillStyle = '#808080'
    bx.fillRect(0, 0, size, size)

    for (let y = 0; y < size; y++) {
      const bright = rand() > 0.5
      const alpha = 0.04 + rand() * 0.08
      cx.fillStyle = bright ? `rgba(255,255,255,${alpha})` : `rgba(20,30,45,${alpha})`
      cx.fillRect(0, y, size, 1)

      const rv = 60 + Math.floor(rand() * 55)
      rx.fillStyle = `rgba(${rv},${rv},${rv},0.55)`
      rx.fillRect(0, y, size, 1)

      const bv = 100 + Math.floor(rand() * 60)
      bx.fillStyle = `rgba(${bv},${bv},${bv},0.5)`
      bx.fillRect(0, y, size, 1)
    }
  }

  return finalizeSet(cc, rc, bc, 1, 1)
}

function buildDarkPolish(size: number): PBRTextureSet {
  const [cc, cx] = makeCanvas(size)
  const [rc, rx] = makeCanvas(size)
  const [bc, bx] = makeCanvas(size)
  const rand = mulberry32(5512)

  if (cx && rx && bx) {
    cx.fillStyle = '#0e131d'
    cx.fillRect(0, 0, size, size)
    rx.fillStyle = '#2e2e2e' // très poli ~0.18
    rx.fillRect(0, 0, size, size)
    bx.fillStyle = '#a8a8a8'
    bx.fillRect(0, 0, size, size)

    const grid = 4
    const tile = size / grid
    for (let gy = 0; gy < grid; gy++) {
      for (let gx = 0; gx < grid; gx++) {
        const x = gx * tile
        const y = gy * tile
        const v = 13 + Math.floor(rand() * 8)
        cx.fillStyle = `rgb(${v}, ${v + 5}, ${v + 12})`
        cx.fillRect(x + 2, y + 2, tile - 4, tile - 4)

        const rVal = 36 + Math.floor(rand() * 26)
        rx.fillStyle = `rgb(${rVal}, ${rVal}, ${rVal})`
        rx.fillRect(x + 2, y + 2, tile - 4, tile - 4)

        cx.strokeStyle = '#05080f'
        cx.lineWidth = 3
        cx.strokeRect(x, y, tile, tile)
        bx.strokeStyle = '#383838'
        bx.lineWidth = 3
        bx.strokeRect(x, y, tile, tile)
        rx.strokeStyle = '#c8c8c8'
        rx.lineWidth = 3
        rx.strokeRect(x, y, tile, tile)
      }
    }
  }

  return finalizeSet(cc, rc, bc, 6, 6)
}

// Singleton mis en cache : chaque jeu de textures PBR est généré une seule fois pour toute la session
export function getProceduralTextureSet(
  key: ProceduralTextureKey,
  quality: 'low' | 'high' = 'low',
): PBRTextureSet {
  const size = quality === 'high' ? 1024 : BASE_SIZES[key]
  const cacheKey = `${key}:${size}`
  const existing = cache.get(cacheKey)
  if (existing) return existing

  let created: PBRTextureSet
  switch (key) {
    case 'marble':
      created = buildMarble(size)
      break
    case 'parquet':
      created = buildParquet(size)
      break
    case 'plaster':
      created = buildPlaster(size)
      break
    case 'fabric':
      created = buildFabric(size)
      break
    case 'brushedMetal':
      created = buildBrushedMetal(size)
      break
    case 'darkPolish':
      created = buildDarkPolish(size)
      break
  }

  cache.set(cacheKey, created)
  return created
}
