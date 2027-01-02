import { useRef, type RefObject } from 'react'
import { useFrame, type ThreeEvent } from '@react-three/fiber'
import { Text } from '@react-three/drei'
import type { Group } from 'three'
import type { RemotePlayerData, RemotePlayerSummary } from '../../network/colyseusClient'
import { getAvatarDef, type AvatarId } from '../../constants/avatars'
import { AvatarModel, type AvatarAnim } from './AvatarModel'
import { ChatBubble } from './ChatBubble'

export interface RemotePlayersProps {
  remotePlayersRef: RefObject<Map<string, RemotePlayerData>>
  roster: RemotePlayerSummary[]
  chatBubbles?: Record<string, string>
  getGroundY?: (x: number, z: number) => number
  showCombatHud?: boolean
  onPlayerClick?: (sessionId: string) => void
}

interface RemoteAvatarProps {
  sessionId: string
  nickname: string
  color: string
  anim: AvatarAnim
  avatarId: AvatarId
  outfitId: string
  weaponId: string
  accessoryId: string
  hp: number
  alive: boolean
  chatBubble?: string
  getGroundY?: (x: number, z: number) => number
  showCombatHud?: boolean
  onPlayerClick?: (sessionId: string) => void
  remotePlayersRef: RefObject<Map<string, RemotePlayerData>>
}

const LERP_SPEED = 10

function RemoteAvatar({
  sessionId,
  nickname,
  color,
  anim,
  avatarId,
  outfitId,
  weaponId,
  accessoryId,
  hp,
  alive,
  chatBubble,
  getGroundY,
  showCombatHud = false,
  onPlayerClick,
  remotePlayersRef,
}: RemoteAvatarProps) {
  const rootRef = useRef<Group | null>(null)
  const bodyRef = useRef<Group | null>(null)
  const labelRef = useRef<Group | null>(null)
  const initializedRef = useRef(false)

  useFrame((state, delta) => {
    const data = remotePlayersRef.current.get(sessionId)
    const root = rootRef.current
    const body = bodyRef.current
    if (!data || !root || !body) return

    const dt = Math.min(delta, 0.05)
    const alpha = 1 - Math.exp(-LERP_SPEED * dt)
    const groundY = getGroundY ? getGroundY(data.x, data.z) : 0
    const targetY = groundY + data.jumpY

    if (!initializedRef.current) {
      initializedRef.current = true
      root.position.set(data.x, targetY, data.z)
      body.rotation.y = data.rotY
    } else {
      const dx = data.x - root.position.x
      const dz = data.z - root.position.z
      if (dx * dx + dz * dz > 25) {
        // Grand saut : recadrage direct
        root.position.x = data.x
        root.position.z = data.z
        root.position.y = targetY
        body.rotation.y = data.rotY
      } else {
        root.position.x += dx * alpha
        root.position.z += dz * alpha
        root.position.y += (targetY - root.position.y) * alpha

        let angleDiff = data.rotY - body.rotation.y
        while (angleDiff > Math.PI) angleDiff -= Math.PI * 2
        while (angleDiff < -Math.PI) angleDiff += Math.PI * 2
        body.rotation.y += angleDiff * alpha
      }
    }

    // Oriente le pseudo vers la caméra (zéro allocation d'objet)
    const label = labelRef.current
    if (label) {
      const camPos = state.camera.position
      label.rotation.y = Math.atan2(camPos.x - root.position.x, camPos.z - root.position.z)
    }
  })

  if (!alive) return null

  const baseLabelHeight = getAvatarDef(avatarId).labelHeight
  const labelHeight = anim === 'sit' ? baseLabelHeight - 0.34 : baseLabelHeight
  const hpRatio = Math.max(0, Math.min(1, hp / 100))
  const hpColor = hpRatio > 0.55 ? '#22c55e' : hpRatio > 0.25 ? '#f59e0b' : '#ef4444'

  const handleClick = (event: ThreeEvent<MouseEvent>) => {
    if (!onPlayerClick) return
    event.stopPropagation()
    onPlayerClick(sessionId)
  }

  return (
    <group ref={rootRef} name={`remote-player-${sessionId}`}>
      <group ref={bodyRef}>
        <AvatarModel
          anim={anim}
          avatarId={avatarId}
          outfitId={outfitId}
          weaponId={weaponId}
          accessoryId={accessoryId}
          color={color}
        />
      </group>

      {/* Hitbox invisible cliquable uniquement en combat PvP sur Vesper */}
      {onPlayerClick && (
        <mesh position={[0, 1.0, 0]} onClick={handleClick}>
          <cylinderGeometry args={[0.55, 0.55, 2.0, 8]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        </mesh>
      )}

      <group ref={labelRef} position={[0, labelHeight, 0]}>
        <Text
          fontSize={0.22}
          color="#f8fafc"
          outlineWidth={0.015}
          outlineColor="#0b0e14"
          anchorX="center"
          anchorY="bottom"
        >
          {nickname}
        </Text>
        {showCombatHud && (
          <group position={[0, -0.09, 0]}>
            <mesh>
              <planeGeometry args={[0.92, 0.1]} />
              <meshBasicMaterial color="#090c12" />
            </mesh>
            <mesh position={[(hpRatio - 1) * 0.43, 0, 0.005]}>
              <planeGeometry args={[Math.max(0.02, 0.86 * hpRatio), 0.068]} />
              <meshBasicMaterial color={hpColor} toneMapped={false} />
            </mesh>
          </group>
        )}
      </group>

      <ChatBubble text={chatBubble} color={color} yOffset={labelHeight + 0.48} />
    </group>
  )
}

// Rendu interpolé des autres joueurs connectés dans la même room
export function RemotePlayers({
  remotePlayersRef,
  roster,
  chatBubbles,
  getGroundY,
  showCombatHud = false,
  onPlayerClick,
}: RemotePlayersProps) {
  return (
    <group name="remote-players">
      {roster.map((player) => (
        <RemoteAvatar
          key={player.sessionId}
          sessionId={player.sessionId}
          nickname={player.nickname}
          color={player.color}
          anim={player.anim}
          avatarId={player.avatarId}
          outfitId={player.outfitId}
          weaponId={player.weaponId}
          accessoryId={player.accessoryId}
          hp={player.hp}
          alive={player.alive}
          chatBubble={chatBubbles?.[player.sessionId]}
          getGroundY={getGroundY}
          showCombatHud={showCombatHud}
          onPlayerClick={onPlayerClick}
          remotePlayersRef={remotePlayersRef}
        />
      ))}
    </group>
  )
}
