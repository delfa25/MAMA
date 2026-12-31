import { CanvasTexture, LinearFilter, SRGBColorSpace } from 'three'
import type { PlanetId } from '../worlds/planets'

export type PortalDestination = 'collecte' | 'tir' | 'shop' | PlanetId

const previews = new Map<PortalDestination, CanvasTexture>()

// Illustrations abstraites fixes, partagées entre les portails du Hub.
export function getPortalPreview(destination: PortalDestination): CanvasTexture {
  const cached = previews.get(destination)
  if (cached) return cached

  const canvas = document.createElement('canvas')
  canvas.width = 256
  canvas.height = 256
  const ctx = canvas.getContext('2d')
  if (ctx) {
    const palettes = {
      collecte: ['#082332', '#087e91', '#65f5ef'],
      tir: ['#211332', '#643aa0', '#d4a0ff'],
      shop: ['#30200e', '#98621c', '#ffe49a'],
      terre: ['#16352e', '#43885c', '#c6f5ad'],
      vesper: ['#25133e', '#8759b4', '#e0baff'],
      nacre: ['#103448', '#288fa8', '#a5f3fc'],
    }
    const [dark, mid, light] = palettes[destination]
    const sky = ctx.createLinearGradient(0, 0, 0, 256)
    sky.addColorStop(0, dark)
    sky.addColorStop(0.55, mid)
    sky.addColorStop(1, dark)
    ctx.fillStyle = sky
    ctx.fillRect(0, 0, 256, 256)

    let seed = 41
    const random = () => {
      seed = (seed * 16807) % 2147483647
      return (seed - 1) / 2147483646
    }
    ctx.fillStyle = light
    for (let i = 0; i < 46; i++) {
      ctx.globalAlpha = 0.25 + random() * 0.55
      ctx.fillRect(random() * 256, random() * 140, 1.5, 1.5)
    }
    ctx.globalAlpha = 1
    ctx.strokeStyle = light
    ctx.lineWidth = 2
    if (destination === 'collecte') {
      for (const [x, y, r] of [[128, 85, 25], [68, 119, 12], [188, 111, 15]]) {
        ctx.beginPath()
        ctx.arc(x, y, r, 0, Math.PI * 2)
        ctx.stroke()
        ctx.globalAlpha = 0.35
        ctx.beginPath()
        ctx.arc(x, y, r * 0.55, 0, Math.PI * 2)
        ctx.stroke()
        ctx.globalAlpha = 1
      }
    } else if (destination === 'tir') {
      for (let i = 0; i < 4; i++) {
        const r = 15 + i * 13
        ctx.beginPath()
        ctx.moveTo(128, 91 - r)
        ctx.lineTo(128 + r, 91)
        ctx.lineTo(128, 91 + r)
        ctx.lineTo(128 - r, 91)
        ctx.closePath()
        ctx.stroke()
      }
    } else if (destination === 'terre') {
      ctx.fillStyle = '#f8e9a6'
      ctx.beginPath()
      ctx.arc(165, 71, 22, 0, Math.PI * 2)
      ctx.fill()
      for (const [x, y, size] of [[54, 120, 34], [99, 132, 24], [210, 125, 30]]) {
        ctx.fillStyle = '#174a35'
        ctx.beginPath()
        ctx.moveTo(x, y - size)
        ctx.lineTo(x - size * 0.65, y + size * 0.55)
        ctx.lineTo(x + size * 0.65, y + size * 0.55)
        ctx.closePath()
        ctx.fill()
      }
    } else if (destination === 'vesper') {
      for (const [x, y, h] of [[74, 138, 47], [130, 142, 78], [184, 137, 52]]) {
        ctx.beginPath()
        ctx.moveTo(x, y - h)
        ctx.lineTo(x + h * 0.27, y - h * 0.65)
        ctx.lineTo(x + h * 0.18, y)
        ctx.lineTo(x - h * 0.22, y)
        ctx.lineTo(x - h * 0.27, y - h * 0.62)
        ctx.closePath()
        ctx.stroke()
      }
    } else if (destination === 'nacre') {
      ctx.beginPath()
      ctx.arc(159, 70, 21, 0, Math.PI * 2)
      ctx.stroke()
      for (let y = 120; y < 165; y += 12) {
        ctx.beginPath()
        ctx.moveTo(25, y)
        ctx.bezierCurveTo(85, y - 8, 160, y + 8, 231, y)
        ctx.stroke()
      }
    } else {
      for (let i = -1; i <= 1; i++) {
        const x = 128 + i * 43
        const y = 83 + Math.abs(i) * 20
        ctx.beginPath()
        ctx.moveTo(x - 16, y + 44)
        ctx.lineTo(x - 16, y)
        ctx.lineTo(x, y - 18)
        ctx.lineTo(x + 16, y)
        ctx.lineTo(x + 16, y + 44)
        ctx.stroke()
      }
    }
    ctx.fillStyle = dark
    ctx.beginPath()
    ctx.moveTo(0, 167)
    for (let x = 0; x <= 256; x += 16) ctx.lineTo(x, 150 + random() * 22)
    ctx.lineTo(256, 256)
    ctx.lineTo(0, 256)
    ctx.fill()
    if (destination !== 'terre') {
      ctx.strokeStyle = light
      ctx.globalAlpha = 0.42
      ctx.lineWidth = 1
      for (let x = -128; x <= 384; x += 32) {
        ctx.beginPath()
        ctx.moveTo(128 + (x - 128) * 0.12, 164)
        ctx.lineTo(x, 256)
        ctx.stroke()
      }
      for (const y of [173, 184, 199, 218, 244]) {
        ctx.beginPath()
        ctx.moveTo(0, y)
        ctx.lineTo(256, y)
        ctx.stroke()
      }
    }
    ctx.globalAlpha = 1
  }
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  texture.minFilter = LinearFilter
  texture.magFilter = LinearFilter
  previews.set(destination, texture)
  return texture
}
