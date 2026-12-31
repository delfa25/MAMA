import { CanvasTexture, LinearFilter, SRGBColorSpace } from 'three'
import type { PortalDestination } from './portalPreviews'

const art = new Map<PortalDestination, CanvasTexture>()

const themes = {
  collecte: { title: 'JARDIN DES ORBES', accent: '#65f5ef', base: '#092936', subtitle: '01 · COLLECTION' },
  tir: { title: 'ARÈNE PRISMATIQUE', accent: '#d4a0ff', base: '#26163b', subtitle: '02 · DÉFIS' },
  shop: { title: 'GALERIE DES ÉCLATS', accent: '#ffe49a', base: '#332610', subtitle: '03 · BOUTIQUE' },
  terre: { title: 'TERRE', accent: '#c6f5ad', base: '#16352e', subtitle: '04 · NATURE' },
  vesper: { title: 'VESPER', accent: '#e0baff', base: '#25133e', subtitle: '05 · DÉSERT DE VERRE' },
  nacre: { title: 'NACRE', accent: '#a5f3fc', base: '#103448', subtitle: '06 · ARCHIPEL AZUR' },
} satisfies Record<PortalDestination, { title: string; accent: string; base: string; subtitle: string }>

export function getDestinationAccent(destination: PortalDestination): string {
  return themes[destination].accent
}

// Fresques fixes générées une seule fois par destination.
export function getDestinationArt(destination: PortalDestination): CanvasTexture {
  const cached = art.get(destination)
  if (cached) return cached
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 128
  const ctx = canvas.getContext('2d')
  const theme = themes[destination]
  if (ctx) {
    ctx.fillStyle = theme.base
    ctx.fillRect(0, 0, 512, 128)
    ctx.strokeStyle = theme.accent
    ctx.lineWidth = 2
    ctx.strokeRect(4, 4, 504, 120)
    ctx.globalAlpha = 0.45
    for (let i = 0; i < 4; i++) {
      const r = 9 + i * 10
      ctx.beginPath()
      if (destination === 'collecte') {
        ctx.arc(55, 64, r, 0, Math.PI * 2)
      } else if (destination === 'tir') {
        ctx.moveTo(55, 64 - r)
        ctx.lineTo(55 + r, 64)
        ctx.lineTo(55, 64 + r)
        ctx.lineTo(55 - r, 64)
        ctx.closePath()
      } else {
        ctx.moveTo(55 - r * 0.65, 88)
        ctx.lineTo(55 - r * 0.65, 56)
        ctx.lineTo(55, 56 - r * 0.65)
        ctx.lineTo(55 + r * 0.65, 56)
        ctx.lineTo(55 + r * 0.65, 88)
      }
      ctx.stroke()
    }
    ctx.globalAlpha = 1
    ctx.fillStyle = theme.accent
    ctx.textAlign = 'left'
    ctx.font = 'bold 28px system-ui, sans-serif'
    ctx.fillText(theme.title, 116, 60)
    ctx.font = '16px system-ui, sans-serif'
    ctx.fillText('MAMA  /  ' + theme.subtitle, 117, 91)
  }
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  texture.minFilter = LinearFilter
  texture.magFilter = LinearFilter
  art.set(destination, texture)
  return texture
}
