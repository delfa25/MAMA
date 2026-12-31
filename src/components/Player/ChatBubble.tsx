import { useEffect, useMemo } from 'react'
import { CanvasTexture, LinearFilter, SRGBColorSpace } from 'three'

export interface ChatBubbleProps {
  text: string | null | undefined
  color?: string
  yOffset: number
}

const FONT = '600 28px system-ui, -apple-system, Segoe UI, sans-serif'
const MAX_TEXT_WIDTH = 440
const PAD_X = 28
const PAD_Y = 18
const LINE_HEIGHT = 36
const TAIL_HEIGHT = 16
const RADIUS = 20
const PX_PER_METER = 210

function wrapLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = text.split(/\s+/).filter(Boolean)
  const lines: string[] = []
  let current = ''

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate
    } else {
      if (current) lines.push(current)
      // Si un seul mot est trop long, le tronquer proprement
      if (ctx.measureText(word).width > maxWidth) {
        let cut = word
        while (cut.length > 1 && ctx.measureText(`${cut}…`).width > maxWidth) {
          cut = cut.slice(0, -1)
        }
        current = `${cut}…`
      } else {
        current = word
      }
    }
    if (lines.length === 2) break
  }

  if (current && lines.length < 2) {
    lines.push(current)
  } else if (current && lines.length === 2) {
    lines[1] = `${lines[1].replace(/…$/, '').slice(0, -1)}…`
  }

  return lines.length > 0 ? lines : [text.slice(0, 40)]
}

function drawRoundedBubble(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  tailW: number,
  tailH: number,
): void {
  const cx = x + w / 2
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.lineTo(x + w - r, y)
  ctx.quadraticCurveTo(x + w, y, x + w, y + r)
  ctx.lineTo(x + w, y + h - r)
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h)
  ctx.lineTo(cx + tailW / 2, y + h)
  ctx.lineTo(cx, y + h + tailH)
  ctx.lineTo(cx - tailW / 2, y + h)
  ctx.lineTo(x + r, y + h)
  ctx.quadraticCurveTo(x, y + h, x, y + h - r)
  ctx.lineTo(x, y + r)
  ctx.quadraticCurveTo(x, y, x + r, y)
  ctx.closePath()
}

function ChatBubbleSprite({
  text,
  color,
  yOffset,
}: {
  text: string
  color: string
  yOffset: number
}) {
  const { texture, widthMeters, heightMeters } = useMemo(() => {
    const clean = text.length > 96 ? `${text.slice(0, 95)}…` : text
    const canvas = document.createElement('canvas')
    const measureCtx = canvas.getContext('2d')

    let lines: string[] = [clean]
    let textWidth = 180
    if (measureCtx) {
      measureCtx.font = FONT
      lines = wrapLines(measureCtx, clean, MAX_TEXT_WIDTH)
      textWidth = Math.max(...lines.map((line) => measureCtx.measureText(line).width))
    }

    const boxW = Math.min(504, Math.max(120, Math.ceil(textWidth + PAD_X * 2)))
    const boxH = Math.ceil(lines.length * LINE_HEIGHT + PAD_Y * 2)
    const borderPad = 6

    // Respecte la limite <= 512 px
    canvas.width = Math.min(512, boxW + borderPad * 2)
    canvas.height = Math.min(256, boxH + TAIL_HEIGHT + borderPad * 2)

    const ctx = canvas.getContext('2d')
    if (ctx) {
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      const x = borderPad
      const y = borderPad
      const w = canvas.width - borderPad * 2

      drawRoundedBubble(ctx, x, y, w, boxH, RADIUS, 20, TAIL_HEIGHT)
      ctx.fillStyle = 'rgba(11, 14, 20, 0.92)'
      ctx.fill()
      ctx.lineWidth = 3.5
      ctx.strokeStyle = color
      ctx.stroke()

      ctx.font = FONT
      ctx.fillStyle = '#f8fafc'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'

      lines.forEach((line, idx) => {
        const ly = y + PAD_Y + LINE_HEIGHT * idx + LINE_HEIGHT / 2
        ctx.fillText(line, canvas.width / 2, ly)
      })
    }

    const tex = new CanvasTexture(canvas)
    tex.colorSpace = SRGBColorSpace
    tex.minFilter = LinearFilter
    tex.magFilter = LinearFilter
    tex.needsUpdate = true

    return {
      texture: tex,
      widthMeters: canvas.width / PX_PER_METER,
      heightMeters: canvas.height / PX_PER_METER,
    }
  }, [color, text])

  useEffect(() => {
    return () => {
      texture.dispose()
    }
  }, [texture])

  return (
    <sprite
      position={[0, yOffset, 0]}
      scale={[widthMeters, heightMeters, 1]}
      center={[0.5, 0]}
      renderOrder={15}
      name="chat-bubble"
    >
      <spriteMaterial map={texture} transparent toneMapped={false} depthWrite={false} depthTest={false} />
    </sprite>
  )
}

// Bulle de chat éphémère instantanée (CanvasTexture + Sprite natif, compatible PC/Mobile/WebXR)
export function ChatBubble({ text, color = '#00f0ff', yOffset }: ChatBubbleProps) {
  if (!text) return null
  return <ChatBubbleSprite text={text} color={color} yOffset={yOffset} />
}
