import { Client, getStateCallbacks, type Room } from 'colyseus.js'
import type { SceneId } from '../components/UI/HUD'
import type { AvatarAnim } from '../components/Player/AvatarModel'
import { normalizeAvatarId, type AvatarId } from '../constants/avatars'
import {
  normalizeLeaderboardPayload,
  type GameId,
  type LeaderboardState,
} from '../services/leaderboard'

export type ConnectionStatus = 'connecting' | 'connected' | 'offline'

export interface RemotePlayerData {
  sessionId: string
  x: number
  z: number
  rotY: number
  nickname: string
  color: string
  anim: AvatarAnim
  seatId: string
  avatarId: AvatarId
  outfitId: string
  weaponId: string
  accessoryId: string
}

export interface RemotePlayerSummary {
  sessionId: string
  nickname: string
  color: string
  anim: AvatarAnim
  seatId: string
  avatarId: AvatarId
  outfitId: string
  weaponId: string
  accessoryId: string
}

export interface DroppedItemData {
  id: string
  itemId: string
  x: number
  z: number
  droppedBy: string
  ts: number
}

export interface PlayerProfile {
  nickname: string
  color: string
  avatarId: AvatarId
  outfitId: string
  weaponId: string
  accessoryId: string
}

export interface NetworkSnapshot {
  status: ConnectionStatus
  roomName: SceneId | null
  sessionId: string | null
  playerCount: number
  roster: RemotePlayerSummary[]
  droppedItems: DroppedItemData[]
}

export interface ChatMessage {
  sessionId: string
  nickname: string
  color: string
  text: string
  ts: number
}

export interface TradeOfferData {
  items: string[]
  delix: number
  confirmed: boolean
}

export interface TradeInviteEvent {
  tradeId: string
  fromSessionId: string
  fromNickname: string
}

export interface TradeWaitingEvent {
  tradeId: string
  partnerSessionId: string
  partnerNickname: string
}

export interface TradeStateEvent {
  tradeId: string
  partnerSessionId: string
  partnerNickname: string
  myOffer: TradeOfferData
  partnerOffer: TradeOfferData
}

export interface TradeCompleteEvent {
  tradeId: string
  giveItems: string[]
  giveDelix: number
  receiveItems: string[]
  receiveDelix: number
}

export interface NetworkEventCallbacks {
  onLeaderboard?: (leaderboards: LeaderboardState) => void
  onChatMessage?: (message: ChatMessage) => void
  onChatHistory?: (messages: ChatMessage[]) => void
  onDropAccepted?: (data: { id: string; itemId: string }) => void
  onDropRejected?: (data: { itemId: string; reason: string }) => void
  onPickupAccepted?: (data: { id: string; itemId: string }) => void
  onWalletUpdate?: (delix: number) => void
  onAccountProfile?: (profile: {
    id: string
    email: string
    nickname: string
    avatarId: string
    equipment: Record<string, string>
    delix: number
    inventory: { itemId: string; quantity: number }[]
  }) => void
  onSessionReplaced?: () => void
  onTradeInvite?: (data: TradeInviteEvent) => void
  onTradeWaiting?: (data: TradeWaitingEvent) => void
  onTradeState?: (data: TradeStateEvent) => void
  onTradeComplete?: (data: TradeCompleteEvent) => void
  onTradeCancelled?: (data: { tradeId: string; reason: string }) => void
  onTradeError?: (data: { reason: string }) => void
}

const CHAT_MAX_LENGTH = 140
const CHAT_HISTORY_LIMIT = 20

function parseChatMessage(raw: unknown): ChatMessage | null {
  if (!raw || typeof raw !== 'object') return null
  const obj = raw as Record<string, unknown>
  if (typeof obj.text !== 'string' || typeof obj.nickname !== 'string') return null
  const text = obj.text.trim().slice(0, CHAT_MAX_LENGTH)
  if (!text) return null
  return {
    sessionId: typeof obj.sessionId === 'string' ? obj.sessionId : '',
    nickname: obj.nickname.trim().slice(0, 20) || 'Voyageur',
    color: typeof obj.color === 'string' && /^#[0-9a-fA-F]{6}$/.test(obj.color) ? obj.color : '#38bdf8',
    text,
    ts: typeof obj.ts === 'number' && Number.isFinite(obj.ts) ? obj.ts : Date.now(),
  }
}

const DEFAULT_ENDPOINT = 'ws://localhost:2567'
const NICKNAME_STORAGE_KEY = 'mama_player_nickname'
const LEGACY_NICKNAME_STORAGE_KEY = 'oasis_player_nickname'
const COLOR_STORAGE_KEY = 'mama_player_color'
const LEGACY_COLOR_STORAGE_KEY = 'oasis_player_color'

const SEND_INTERVAL_MS = 66 // ~15 Hz
const POS_EPSILON = 0.008
const ROT_EPSILON = 0.015
const RETRY_DELAY_MS = 5000

const PLAYER_COLORS = [
  '#38bdf8',
  '#a78bfa',
  '#f472b6',
  '#34d399',
  '#fbbf24',
  '#fb7185',
  '#22d3ee',
  '#c084fc',
]

const ALLOWED_ANIMS = new Set<AvatarAnim>(['idle', 'walk', 'run', 'sit', 'wave', 'dance', 'cheer'])

function normalizeAnim(value: unknown): AvatarAnim {
  if (typeof value === 'string' && ALLOWED_ANIMS.has(value as AvatarAnim)) {
    return value as AvatarAnim
  }
  return 'idle'
}

export function getColyseusUrl(): string {
  const configured = import.meta.env.VITE_COLYSEUS_URL
  if (typeof configured === 'string' && configured.trim().length > 0) {
    return configured.trim()
  }
  if (typeof window !== 'undefined' && window.location.hostname) {
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:'
    return `${protocol}//${window.location.hostname}:2567`
  }
  return DEFAULT_ENDPOINT
}

export function loadNickname(): string {
  try {
    const raw =
      window.localStorage.getItem(NICKNAME_STORAGE_KEY) ??
      window.localStorage.getItem(LEGACY_NICKNAME_STORAGE_KEY)
    if (raw && raw.trim().length > 0) {
      return raw.trim().slice(0, 20)
    }
  } catch {
    // Stockage indisponible
  }
  const suffix = Math.floor(10 + Math.random() * 89)
  const fallback = `Joueur-${suffix}`
  saveNickname(fallback)
  return fallback
}

export function saveNickname(nickname: string): string {
  const clean = nickname.trim().slice(0, 20) || 'Voyageur'
  try {
    window.localStorage.setItem(NICKNAME_STORAGE_KEY, clean)
  } catch {
    // Stockage indisponible
  }
  return clean
}

export function loadPlayerColor(): string {
  try {
    const raw =
      window.localStorage.getItem(COLOR_STORAGE_KEY) ??
      window.localStorage.getItem(LEGACY_COLOR_STORAGE_KEY)
    if (raw && /^#[0-9a-fA-F]{6}$/.test(raw)) {
      return raw
    }
  } catch {
    // Stockage indisponible
  }
  const color = PLAYER_COLORS[Math.floor(Math.random() * PLAYER_COLORS.length)]
  try {
    window.localStorage.setItem(COLOR_STORAGE_KEY, color)
  } catch {
    // Stockage indisponible
  }
  return color
}

export function savePlayerColor(color: string): string {
  const clean = /^#[0-9a-fA-F]{6}$/.test(color) ? color.toLowerCase() : '#38bdf8'
  try {
    window.localStorage.setItem(COLOR_STORAGE_KEY, clean)
  } catch {
    // Stockage indisponible
  }
  return clean
}

interface RawRemotePlayer {
  x: number
  z: number
  rotY: number
  nickname: string
  color: string
  anim?: string
  seatId?: string
  avatarId?: string
  outfitId?: string
  weaponId?: string
  accessoryId?: string
}

interface RawDroppedItem {
  id: string
  itemId: string
  x: number
  z: number
  droppedBy: string
  ts: number
}

interface RawMamaState {
  players: {
    get: (key: string) => RawRemotePlayer | undefined
    size: number
  }
  droppedItems: {
    get: (key: string) => RawDroppedItem | undefined
    size: number
  }
}

export class MamaNetworkClient {
  readonly remotePlayers = new Map<string, RemotePlayerData>()
  readonly droppedItems = new Map<string, DroppedItemData>()

  private client: Client
  private room: Room<RawMamaState> | null = null
  private currentScene: SceneId | null = null
  private currentProfile: PlayerProfile
  private authToken: string | null = null
  private status: ConnectionStatus = 'offline'
  private generation = 0
  private retryTimer: number | null = null
  private disposed = false

  private lastSentAt = 0
  private lastSentX = Number.NaN
  private lastSentZ = Number.NaN
  private lastSentRotY = Number.NaN
  private lastSentAnim: AvatarAnim | null = null
  private lastSentSeatId = ''

  private latestX = 0
  private latestZ = 2
  private latestRotY = Math.PI

  private onSnapshot: (snapshot: NetworkSnapshot) => void
  private events: NetworkEventCallbacks

  constructor(
    initialProfile: PlayerProfile,
    onSnapshot: (snapshot: NetworkSnapshot) => void,
    events: NetworkEventCallbacks = {},
  ) {
    this.client = new Client(getColyseusUrl())
    this.currentProfile = initialProfile
    this.onSnapshot = onSnapshot
    this.events = events
  }

  private clearRetryTimer(): void {
    if (this.retryTimer !== null) {
      window.clearTimeout(this.retryTimer)
      this.retryTimer = null
    }
  }

  private emitSnapshot(): void {
    const roster: RemotePlayerSummary[] = []
    this.remotePlayers.forEach((p) => {
      roster.push({
        sessionId: p.sessionId,
        nickname: p.nickname,
        color: p.color,
        anim: p.anim,
        seatId: p.seatId,
        avatarId: p.avatarId,
        outfitId: p.outfitId,
        weaponId: p.weaponId,
        accessoryId: p.accessoryId,
      })
    })

    const droppedList: DroppedItemData[] = []
    this.droppedItems.forEach((d) => {
      droppedList.push({ ...d })
    })

    const playerCount = this.status === 'connected' ? roster.length + 1 : 1
    this.onSnapshot({
      status: this.status,
      roomName: this.currentScene,
      sessionId: this.status === 'connected' ? (this.room?.sessionId ?? null) : null,
      playerCount,
      roster,
      droppedItems: droppedList,
    })
  }

  private scheduleRetry(): void {
    if (this.disposed || !this.currentScene) return
    this.clearRetryTimer()
    const targetScene = this.currentScene
    this.retryTimer = window.setTimeout(() => {
      this.retryTimer = null
      if (!this.disposed && this.currentScene === targetScene && this.status === 'offline') {
        void this.switchRoom(targetScene, this.latestX, this.latestZ, this.latestRotY)
      }
    }, RETRY_DELAY_MS)
  }

  private resetSendCache(): void {
    this.lastSentAt = 0
    this.lastSentX = Number.NaN
    this.lastSentZ = Number.NaN
    this.lastSentRotY = Number.NaN
    this.lastSentAnim = null
    this.lastSentSeatId = ''
  }

  async switchRoom(scene: SceneId, x: number, z: number, rotY: number): Promise<void> {
    this.disposed = false
    this.clearRetryTimer()
    this.currentScene = scene
    this.latestX = x
    this.latestZ = z
    this.latestRotY = rotY
    this.resetSendCache()

    const gen = ++this.generation
    this.status = 'connecting'
    this.remotePlayers.clear()
    this.droppedItems.clear()
    this.events.onChatHistory?.([])
    this.events.onTradeCancelled?.({ tradeId: '', reason: 'scene_changed' })
    this.emitSnapshot()

    // Quitte proprement la room précédente avant de rejoindre la nouvelle (anti-fantôme)
    if (this.room) {
      const prevRoom = this.room
      this.room = null
      try {
        await prevRoom.leave(true)
      } catch {
        // Ignorer si déjà fermée
      }
    }

    if (gen !== this.generation || this.disposed) return

    try {
      const joined = await this.client.joinOrCreate<RawMamaState>(scene, {
        authToken: this.authToken ?? undefined,
        nickname: this.currentProfile.nickname,
        color: this.currentProfile.color,
        avatarId: this.currentProfile.avatarId,
        outfitId: this.currentProfile.outfitId,
        weaponId: this.currentProfile.weaponId,
        accessoryId: this.currentProfile.accessoryId,
        x,
        z,
        rotY,
        anim: 'idle',
      })

      if (gen !== this.generation || this.disposed) {
        await joined.leave(true).catch(() => undefined)
        return
      }

      this.room = joined
      this.status = 'connected'
      this.bindRoom(joined, gen)
      this.emitSnapshot()
    } catch {
      if (gen !== this.generation || this.disposed) return
      this.room = null
      this.status = 'offline'
      this.remotePlayers.clear()
      this.droppedItems.clear()
      this.emitSnapshot()
      this.scheduleRetry()
    }
  }

  private bindRoom(room: Room<RawMamaState>, gen: number): void {
    const $ = getStateCallbacks(room)

    // @ts-expect-error -- colyseus.js 0.16 CallbackProxy infère les types depuis Schema; type léger côté client
    $(room.state).players.onAdd((player: RawRemotePlayer, sessionId: string) => {
      if (sessionId === room.sessionId) return

      this.remotePlayers.set(sessionId, {
        sessionId,
        x: player.x,
        z: player.z,
        rotY: player.rotY,
        nickname: player.nickname,
        color: player.color,
        anim: normalizeAnim(player.anim),
        seatId: typeof player.seatId === 'string' ? player.seatId : '',
        avatarId: normalizeAvatarId(player.avatarId),
        outfitId: typeof player.outfitId === 'string' ? player.outfitId : '',
        weaponId: typeof player.weaponId === 'string' ? player.weaponId : '',
        accessoryId: typeof player.accessoryId === 'string' ? player.accessoryId : '',
      })
      this.emitSnapshot()

      $(player).onChange(() => {
        const entry = this.remotePlayers.get(sessionId)
        if (!entry) return

        const nextAnim = normalizeAnim(player.anim)
        const nextSeatId = typeof player.seatId === 'string' ? player.seatId : ''
        const nextAvatarId = normalizeAvatarId(player.avatarId)
        const nextOutfitId = typeof player.outfitId === 'string' ? player.outfitId : ''
        const nextWeaponId = typeof player.weaponId === 'string' ? player.weaponId : ''
        const nextAccessoryId = typeof player.accessoryId === 'string' ? player.accessoryId : ''
        const metaChanged =
          entry.nickname !== player.nickname ||
          entry.color !== player.color ||
          entry.anim !== nextAnim ||
          entry.seatId !== nextSeatId ||
          entry.avatarId !== nextAvatarId ||
          entry.outfitId !== nextOutfitId ||
          entry.weaponId !== nextWeaponId ||
          entry.accessoryId !== nextAccessoryId

        entry.x = player.x
        entry.z = player.z
        entry.rotY = player.rotY
        entry.nickname = player.nickname
        entry.color = player.color
        entry.anim = nextAnim
        entry.seatId = nextSeatId
        entry.avatarId = nextAvatarId
        entry.outfitId = nextOutfitId
        entry.weaponId = nextWeaponId
        entry.accessoryId = nextAccessoryId

        if (metaChanged) {
          this.emitSnapshot()
        }
      })
    })

    // @ts-expect-error -- voir commentaire ci-dessus
    $(room.state).players.onRemove((_player: RawRemotePlayer, sessionId: string) => {
      if (this.remotePlayers.delete(sessionId)) {
        this.emitSnapshot()
      }
    })

    // Objets déposés au sol dans la salle active
    // @ts-expect-error -- voir commentaire ci-dessus
    $(room.state).droppedItems.onAdd((drop: RawDroppedItem, id: string) => {
      this.droppedItems.set(id, {
        id: drop.id || id,
        itemId: drop.itemId,
        x: drop.x,
        z: drop.z,
        droppedBy: drop.droppedBy,
        ts: drop.ts,
      })
      this.emitSnapshot()
    })

    // @ts-expect-error -- voir commentaire ci-dessus
    $(room.state).droppedItems.onRemove((_drop: RawDroppedItem, id: string) => {
      if (this.droppedItems.delete(id)) {
        this.emitSnapshot()
      }
    })

    room.onMessage('leaderboard', (payload: unknown) => {
      if (gen !== this.generation || this.disposed) return
      this.events.onLeaderboard?.(normalizeLeaderboardPayload(payload))
    })

    room.onMessage('chatHistory', (payload: unknown) => {
      if (gen !== this.generation || this.disposed || !this.events.onChatHistory) return
      if (!Array.isArray(payload)) return
      const parsed: ChatMessage[] = []
      for (const item of payload) {
        const msg = parseChatMessage(item)
        if (msg) parsed.push(msg)
      }
      this.events.onChatHistory(parsed.slice(-CHAT_HISTORY_LIMIT))
    })

    room.onMessage('chat', (payload: unknown) => {
      if (gen !== this.generation || this.disposed) return
      const msg = parseChatMessage(payload)
      if (msg) this.events.onChatMessage?.(msg)
    })

    room.onMessage('wallet_update', (payload: unknown) => {
      if (gen !== this.generation || this.disposed) return
      if (payload && typeof payload === 'object' && 'delix' in payload) {
        const val = (payload as { delix?: unknown }).delix
        if (typeof val === 'number' && Number.isFinite(val) && val >= 0) {
          this.events.onWalletUpdate?.(Math.floor(val))
        }
      }
    })

    room.onMessage('account_profile', (payload: unknown) => {
      if (gen !== this.generation || this.disposed || !payload || typeof payload !== 'object') return
      const p = payload as {
        id?: unknown
        email?: unknown
        nickname?: unknown
        avatarId?: unknown
        equipment?: unknown
        delix?: unknown
        inventory?: unknown
      }
      if (typeof p.id !== 'string' || typeof p.email !== 'string') return
      this.events.onAccountProfile?.({
        id: p.id,
        email: p.email,
        nickname: typeof p.nickname === 'string' ? p.nickname : this.currentProfile.nickname,
        avatarId: typeof p.avatarId === 'string' ? p.avatarId : this.currentProfile.avatarId,
        equipment: p.equipment && typeof p.equipment === 'object' ? (p.equipment as Record<string, string>) : {},
        delix: typeof p.delix === 'number' && Number.isFinite(p.delix) ? Math.floor(p.delix) : 0,
        inventory: Array.isArray(p.inventory) ? (p.inventory as { itemId: string; quantity: number }[]) : [],
      })
    })

    room.onMessage('session_replaced', () => {
      if (gen !== this.generation || this.disposed) return
      this.events.onSessionReplaced?.()
    })

    room.onMessage('drop_accepted', (payload: { id: string; itemId: string }) => {
      if (gen !== this.generation || this.disposed) return
      this.events.onDropAccepted?.(payload)
    })

    room.onMessage('drop_rejected', (payload: { itemId: string; reason: string }) => {
      if (gen !== this.generation || this.disposed) return
      this.events.onDropRejected?.(payload)
    })

    room.onMessage('pickup_accepted', (payload: { id: string; itemId: string }) => {
      if (gen !== this.generation || this.disposed) return
      this.events.onPickupAccepted?.(payload)
    })

    room.onMessage('trade_invite', (payload: TradeInviteEvent) => {
      if (gen !== this.generation || this.disposed) return
      this.events.onTradeInvite?.(payload)
    })

    room.onMessage('trade_waiting', (payload: TradeWaitingEvent) => {
      if (gen !== this.generation || this.disposed) return
      this.events.onTradeWaiting?.(payload)
    })

    room.onMessage('trade_state', (payload: TradeStateEvent) => {
      if (gen !== this.generation || this.disposed) return
      this.events.onTradeState?.(payload)
    })

    room.onMessage('trade_complete', (payload: TradeCompleteEvent) => {
      if (gen !== this.generation || this.disposed) return
      this.events.onTradeComplete?.(payload)
    })

    room.onMessage('trade_cancelled', (payload: { tradeId: string; reason: string }) => {
      if (gen !== this.generation || this.disposed) return
      this.events.onTradeCancelled?.(payload)
    })

    room.onMessage('trade_error', (payload: { reason: string }) => {
      if (gen !== this.generation || this.disposed) return
      this.events.onTradeError?.(payload)
    })

    room.onLeave(() => {
      if (gen !== this.generation || this.disposed) return
      this.room = null
      this.status = 'offline'
      this.remotePlayers.clear()
      this.droppedItems.clear()
      this.emitSnapshot()
      this.scheduleRetry()
    })

    room.onError(() => {
      if (gen !== this.generation || this.disposed) return
      // Garde le mode solo fonctionnel sans bloquer la scène
    })
  }

  setAuthToken(token: string | null): void {
    this.authToken = token
  }

  updateProfile(profile: PlayerProfile): void {
    this.currentProfile = profile
    if (this.room && this.status === 'connected') {
      this.room.send('profile', {
        nickname: profile.nickname,
        color: profile.color,
        avatarId: profile.avatarId,
        outfitId: profile.outfitId,
        weaponId: profile.weaponId,
        accessoryId: profile.accessoryId,
      })
    }
  }

  submitScore(game: GameId, value: number, nickname: string): void {
    if (!this.room || this.status !== 'connected') return
    if (!Number.isFinite(value) || value <= 0) return
    this.room.send('score', { game, value, nickname })
  }

  sendChatMessage(text: string): boolean {
    if (!this.room || this.status !== 'connected') return false
    const clean = text.replace(/[\r\n\t]+/g, ' ').trim().slice(0, CHAT_MAX_LENGTH)
    if (!clean) return false
    this.room.send('chat', { text: clean })
    return true
  }

  dropItem(itemId: string, x: number, z: number): boolean {
    if (!this.room || this.status !== 'connected') return false
    this.room.send('drop_item', { itemId, x, z })
    return true
  }

  pickupItem(id: string): boolean {
    if (!this.room || this.status !== 'connected') return false
    this.room.send('pickup_item', { id })
    return true
  }

  requestTrade(targetSessionId: string): boolean {
    if (!this.room || this.status !== 'connected') return false
    this.room.send('trade_request', { targetSessionId })
    return true
  }

  acceptTrade(tradeId: string): void {
    this.room?.send('trade_accept', { tradeId })
  }

  declineTrade(tradeId: string): void {
    this.room?.send('trade_decline', { tradeId })
  }

  updateTradeOffer(tradeId: string, items: string[], delix: number): void {
    this.room?.send('trade_update', { tradeId, items, delix })
  }

  confirmTrade(tradeId: string): void {
    this.room?.send('trade_confirm', { tradeId })
  }

  cancelTrade(tradeId: string): void {
    this.room?.send('trade_cancel', { tradeId })
  }

  // Envoi throttlé (~15 Hz) pour position/rotation, et immédiat dès que anim ou seatId change
  sendMove(x: number, z: number, rotY: number, anim: AvatarAnim, seatId = ''): void {
    this.latestX = x
    this.latestZ = z
    this.latestRotY = rotY

    const room = this.room
    if (!room || this.status !== 'connected') return

    const animChanged = this.lastSentAnim !== anim
    const seatChanged = this.lastSentSeatId !== seatId
    const now = performance.now()
    if (!animChanged && !seatChanged && now - this.lastSentAt < SEND_INTERVAL_MS) return

    const moved =
      Number.isNaN(this.lastSentX) ||
      Math.abs(x - this.lastSentX) > POS_EPSILON ||
      Math.abs(z - this.lastSentZ) > POS_EPSILON ||
      Math.abs(rotY - this.lastSentRotY) > ROT_EPSILON

    if (!animChanged && !seatChanged && !moved) return

    this.lastSentAt = now
    this.lastSentX = x
    this.lastSentZ = z
    this.lastSentRotY = rotY
    this.lastSentAnim = anim
    this.lastSentSeatId = seatId
    room.send('move', { x, z, rotY, anim, seatId })
  }

  dispose(): void {
    this.disposed = true
    this.generation += 1
    this.clearRetryTimer()
    this.remotePlayers.clear()
    this.droppedItems.clear()
    if (this.room) {
      const prevRoom = this.room
      this.room = null
      void prevRoom.leave(true).catch(() => undefined)
    }
  }
}
