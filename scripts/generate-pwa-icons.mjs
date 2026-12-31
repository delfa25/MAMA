import { deflateSync } from 'node:zlib'
import { mkdirSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const output = fileURLToPath(new URL('../public/icons/', import.meta.url))
mkdirSync(output, { recursive: true })

function crc32(bytes) {
  let crc = 0xffffffff
  for (const byte of bytes) {
    crc ^= byte
    for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1))
  }
  return (crc ^ 0xffffffff) >>> 0
}

function chunk(type, data) {
  const name = Buffer.from(type)
  const length = Buffer.alloc(4)
  length.writeUInt32BE(data.length)
  const checksum = Buffer.alloc(4)
  checksum.writeUInt32BE(crc32(Buffer.concat([name, data])))
  return Buffer.concat([length, name, data, checksum])
}

const strokes = [[-0.42, 0.32, -0.42, -0.32], [-0.42, -0.32, 0, 0.06],
  [0, 0.06, 0.42, -0.32], [0.42, -0.32, 0.42, 0.32]]

function distanceToSegment(x, y, [ax, ay, bx, by]) {
  const dx = bx - ax, dy = by - ay
  const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)))
  return Math.hypot(x - ax - t * dx, y - ay - t * dy)
}

function render(size, filename, scale = 1) {
  const raw = Buffer.alloc((size * 4 + 1) * size)
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const nx = (x / size * 2 - 1) / scale
      const ny = (y / size * 2 - 1) / scale
      const radius = Math.hypot(nx, ny)
      const angle = Math.atan2(ny, nx)
      const hex = radius * Math.cos(((angle + Math.PI * 4) % (Math.PI / 3)) - Math.PI / 6)
      const ring = Math.abs(hex - 0.65) < 0.018
      const mark = strokes.some((line) => distanceToSegment(nx, ny, line) < 0.045)
      const glow = Math.max(0, 1 - radius) * 16
      const i = y * (size * 4 + 1) + 1 + x * 4
      raw[i] = mark ? 165 : ring ? 56 : 11 + glow * 0.3
      raw[i + 1] = mark ? 245 : ring ? 189 : 14 + glow * 0.8
      raw[i + 2] = mark ? 252 : ring ? 248 : 20 + glow
      raw[i + 3] = 255
    }
  }
  const header = Buffer.alloc(13)
  header.writeUInt32BE(size, 0)
  header.writeUInt32BE(size, 4)
  header[8] = 8
  header[9] = 6
  writeFileSync(output + filename, Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', header),
    chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0)),
  ]))
}

render(192, 'mama-192.png')
render(512, 'mama-512.png')
render(512, 'mama-maskable-512.png', 0.78)
render(180, 'apple-touch-icon.png')
