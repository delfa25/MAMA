import { useEffect, useMemo } from 'react'
import { CanvasTexture, DoubleSide, SRGBColorSpace } from 'three'
import type { LeaderboardState } from '../../services/leaderboard'
import { getProceduralTextureSet } from '../../procedural/textures'

export interface LeaderboardBoardProps {
  position: [number, number, number]
  leaderboards: LeaderboardState
}

const BOARD_W = 512
const BOARD_H = 320

function drawBoard(canvas: HTMLCanvasElement, data: LeaderboardState): void {
  const ctx = canvas.getContext('2d')
  if (!ctx) return

  ctx.fillStyle = '#0d1320'
  ctx.fillRect(0, 0, BOARD_W, BOARD_H)

  ctx.strokeStyle = '#00f0ff'
  ctx.lineWidth = 4
  ctx.strokeRect(4, 4, BOARD_W - 8, BOARD_H - 8)

  ctx.fillStyle = '#f8fafc'
  ctx.font = 'bold 24px system-ui, sans-serif'
  ctx.textAlign = 'center'
  ctx.fillText('CLASSEMENT MAMA', BOARD_W / 2, 42)

  ctx.strokeStyle = 'rgba(0, 240, 255, 0.35)'
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.moveTo(24, 58)
  ctx.lineTo(BOARD_W - 24, 58)
  ctx.stroke()

  ctx.beginPath()
  ctx.moveTo(BOARD_W / 2, 74)
  ctx.lineTo(BOARD_W / 2, BOARD_H - 22)
  ctx.stroke()

  // Colonne Collecte d'Orbes (temps)
  ctx.textAlign = 'left'
  ctx.fillStyle = '#00f0ff'
  ctx.font = 'bold 17px system-ui, sans-serif'
  ctx.fillText("Collecte d'Orbes", 24, 88)

  ctx.font = '15px system-ui, sans-serif'
  if (data.collecte.length === 0) {
    ctx.fillStyle = '#64748b'
    ctx.fillText('Aucun score encore', 24, 126)
  } else {
    data.collecte.slice(0, 5).forEach((entry, i) => {
      const y = 122 + i * 34
      ctx.fillStyle = i === 0 ? '#fbbf24' : '#e2e8f0'
      ctx.textAlign = 'left'
      ctx.fillText(`${i + 1}. ${entry.nickname.slice(0, 12)}`, 24, y)
      ctx.textAlign = 'right'
      ctx.fillText(`${entry.value.toFixed(1)} s`, BOARD_W / 2 - 18, y)
    })
  }

  // Colonne Stand de Tir (score)
  const rightX = BOARD_W / 2 + 20
  ctx.textAlign = 'left'
  ctx.fillStyle = '#c084fc'
  ctx.font = 'bold 17px system-ui, sans-serif'
  ctx.fillText('Stand de Tir', rightX, 88)

  ctx.font = '15px system-ui, sans-serif'
  if (data.tir.length === 0) {
    ctx.fillStyle = '#64748b'
    ctx.fillText('Aucun score encore', rightX, 126)
  } else {
    data.tir.slice(0, 5).forEach((entry, i) => {
      const y = 122 + i * 34
      ctx.fillStyle = i === 0 ? '#fbbf24' : '#e2e8f0'
      ctx.textAlign = 'left'
      ctx.fillText(`${i + 1}. ${entry.nickname.slice(0, 12)}`, rightX, y)
      ctx.textAlign = 'right'
      ctx.fillText(`${entry.value} pts`, BOARD_W - 22, y)
    })
  }
}

// Borne centrale double-face de classement (redessinée uniquement quand les scores changent)
export function LeaderboardBoard({ position, leaderboards }: LeaderboardBoardProps) {
  const metalTex = useMemo(() => getProceduralTextureSet('brushedMetal'), [])

  const texture = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = BOARD_W
    c.height = BOARD_H
    drawBoard(c, leaderboards)
    const t = new CanvasTexture(c)
    t.colorSpace = SRGBColorSpace
    t.needsUpdate = true
    return t
  }, [leaderboards])

  useEffect(() => {
    return () => {
      texture.dispose()
    }
  }, [texture])

  return (
    <group position={position} name="hub-leaderboard-board">
      {/* Écran avant (face à l'accueil / spawn joueur) */}
      <mesh position={[0, 0, 0.045]}>
        <planeGeometry args={[3.2, 2.0]} />
        <meshBasicMaterial map={texture} toneMapped={false} />
      </mesh>
      {/* Écran arrière (lisible depuis la zone portails) */}
      <mesh position={[0, 0, -0.045]} rotation={[0, Math.PI, 0]}>
        <planeGeometry args={[3.2, 2.0]} />
        <meshBasicMaterial map={texture} toneMapped={false} />
      </mesh>
      {/* Châssis central en métal brossé */}
      <mesh>
        <boxGeometry args={[3.32, 2.12, 0.08]} />
        <meshStandardMaterial
          color="#1e293b"
          map={metalTex.map}
          roughnessMap={metalTex.roughnessMap}
          roughness={1}
          metalness={0.84}
        />
      </mesh>
      {/* Double montant */}
      <mesh position={[-1.1, -1.55, 0]}>
        <boxGeometry args={[0.14, 1.15, 0.14]} />
        <meshStandardMaterial
          color="#334155"
          map={metalTex.map}
          roughnessMap={metalTex.roughnessMap}
          roughness={1}
          metalness={0.84}
        />
      </mesh>
      <mesh position={[1.1, -1.55, 0]}>
        <boxGeometry args={[0.14, 1.15, 0.14]} />
        <meshStandardMaterial
          color="#334155"
          map={metalTex.map}
          roughnessMap={metalTex.roughnessMap}
          roughness={1}
          metalness={0.84}
        />
      </mesh>
      {/* Socle au sol + bandeau lumineux cyan */}
      <mesh position={[0, -2.06, 0]}>
        <boxGeometry args={[2.7, 0.18, 0.62]} />
        <meshStandardMaterial
          color="#1e293b"
          map={metalTex.map}
          roughnessMap={metalTex.roughnessMap}
          roughness={1}
          metalness={0.82}
        />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -2.14, 0]}>
        <ringGeometry args={[1.62, 1.72, 36]} />
        <meshStandardMaterial
          color="#00f0ff"
          emissive="#00f0ff"
          emissiveIntensity={1.1}
          side={DoubleSide}
        />
      </mesh>
    </group>
  )
}
