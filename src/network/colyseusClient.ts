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
  jumpY: number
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
  hp: number
  deaths: number
  kills: number
  alive: boolean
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
  hp: number
  deaths: number
  kills: number
  alive: boolean
}

export interface DroppedItemData {
  id: string
  itemId: string
  x: number
  z: number
  droppedBy: string
  ts: number
}

export interface DroppedCoinData {
  id: string
  amount: number
  x: number
  y: number
  z: number
  ts: number
}

export interface PvpDamagedEvent {
  hp: number
  damage: number
  attackerNickname: string
}

export interface PvpBlockedEvent {
  parried: boolean
}

export interface PvpKillEvent {
  killerId: string
  killerNickname: string
  victimId: string
  victimNickname: string
  victimDeaths: number
  eliminated: boolean
  weaponId: string
}

export interface PvpRespawnEvent {
  x: number
  z: number
  deaths: number
  killerNickname: string
}

export interface PvpEliminatedEvent {
  sessionId: string
  nickname: string
  killerNickname: string
  x: number
  z: number
  coinCount: number
  totalBounty: number
}

export interface PvpWipeEvent {
  newDelix: number
  killerNickname: string
}

export interface CoinPickedEvent {
  id: string
  amount: number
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
  accountSynced: boolean
  roomName: SceneId | null
  sessionId: string | null
  playerCount: number
  roster: RemotePlayerSummary[]
  droppedItems: DroppedItemData[]
  droppedCoins: DroppedCoinData[]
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
  onWalletReward?: (amount: number) => void
  onWalletRewardFailed?: () => void
  onShopPurchaseResult?: (data: { ok: boolean; itemId: string; reason?: string }) => void
  onAccountSaved?: (ok: boolean, reason?: string) => void
  onProfileUpdateFailed?: () => void
  onAccountSyncFailed?: () => void
  onAccountProfile?: (profile: {
    id: string
    email: string
    nickname: string
    avatarId: string
    equipment: Record<string, string>
    delix: number
    inventory: { itemId: string; quantity: number }[]
    bestScores: Partial<Record<GameId, number>>
  }) => void
  onSessionReplaced?: () => void
  onTradeInvite?: (data: TradeInviteEvent) => void
  onTradeWaiting?: (data: TradeWaitingEvent) => void
  onTradeState?: (data: TradeStateEvent) => void
  onTradeComplete?: (data: TradeCompleteEvent) => void
  onTradeCancelled?: (data: { tradeId: string; reason: string }) => void
  onTradeError?: (data: { reason: string }) => void
  onPvpDamaged?: (data: PvpDamagedEvent) => void
  onPvpBlocked?: (data: PvpBlockedEvent) => void
  onPvpCombo?: (count: number) => void
  onPvpKill?: (data: PvpKillEvent) => void
  onPvpRespawn?: (data: PvpRespawnEvent) => void
  onPvpEliminated?: (data: PvpEliminatedEvent) => void
  onPvpWipe?: (data: PvpWipeEvent) => void
  onPvpWipeFailed?: () => void
  onCoinPicked?: (data: CoinPickedEvent) => void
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

const ALLOWED_ANIMS = new Set<AvatarAnim>([
  'idle',
  'walk',
  'run',
  'sit',
  'crouch',
  'crouch_walk',
  'crawl',
  'crawl_move',
  'jump',
  'wave',
  'dance',
  'cheer',
])

function normalizeAnim(value: unknown): AvatarAnim {
  if (typeof value === 'string' && ALLOWED_ANIMS.has(value as AvatarAnim)) {
    return value as AvatarAnim
  }
  return 'idle'
}

export function getColyseusUrl(): string {
  const configured = import.meta.env.VITE_COLYSEUS_URL
  if (typeof configured === 'string' && configured.trim().length > 0) {
    const endpoint = configured.trim().replace(/\/+$/, '')
    if (endpoint.startsWith('https://')) return `wss://${endpoint.slice(8)}`
    if (endpoint.startsWith('http://')) return `ws://${endpoint.slice(7)}`
    return endpoint
  }
  if (typeof window !== 'undefined' && window.location.hostname) {
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:'
    return window.location.protocol === 'https:'
      ? `${protocol}//${window.location.hostname}`
      : `${protocol}//${window.location.hostname}:2567`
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
  jumpY?: number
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
  hp?: number
  deaths?: number
  kills?: number
  alive?: boolean
}

interface RawDroppedItem {
  id: string
  itemId: string
  x: number
  z: number
  droppedBy: string
  ts: number
}

interface RawDroppedCoin {
  id: string
  amount: number
  x: number
  y: number
  z: number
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
  droppedCoins: {
    get: (key: string) => RawDroppedCoin | undefined
    size: number
  }
}

export class MamaNetworkClient {
  readonly remotePlayers = new Map<string, RemotePlayerData>()
  readonly droppedItems = new Map<string, DroppedItemData>()
  readonly droppedCoins = new Map<string, DroppedCoinData>()

  private client: Client
  private room: Room<RawMamaState> | null = null
  private currentScene: SceneId | null = null
  private currentProfile: PlayerProfile
  private authToken: string | null = null
  private status: ConnectionStatus = 'offline'
  private accountSynced = false
  private generation = 0
  private retryTimer: number | null = null
  private disposed = false

  private lastSentAt = 0
  private lastSentX = Number.NaN
  private lastSentJumpY = Number.NaN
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
        hp: p.hp,
        deaths: p.deaths,
        kills: p.kills,
        alive: p.alive,
      })
    })

    const droppedList: DroppedItemData[] = []
    this.droppedItems.forEach((d) => {
      droppedList.push({ ...d })
    })

    const coinList: DroppedCoinData[] = []
    this.droppedCoins.forEach((c) => {
      coinList.push({ ...c })
    })

    const playerCount = this.status === 'connected' ? roster.length + 1 : 1
    this.onSnapshot({
      status: this.status,
      accountSynced: this.accountSynced,
      roomName: this.currentScene,
      sessionId: this.status === 'connected' ? (this.room?.sessionId ?? null) : null,
      playerCount,
      roster,
      droppedItems: droppedList,
      droppedCoins: coinList,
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
    this.lastSentJumpY = Number.NaN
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
    this.accountSynced = false
    this.remotePlayers.clear()
    this.droppedItems.clear()
    this.droppedCoins.clear()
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
      joined.send('account_sync')
      this.emitSnapshot()
    } catch (error) {
      if (gen !== this.generation || this.disposed) return
      this.room = null
      this.status = 'offline'
      this.accountSynced = false
      this.remotePlayers.clear()
      this.droppedItems.clear()
      this.emitSnapshot()
      console.warn('[MAMA] Connexion Colyseus impossible:', {
        endpoint: getColyseusUrl(),
        scene,
        error: error instanceof Error ? error.message : String(error),
      })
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
        jumpY: typeof player.jumpY === 'number' ? player.jumpY : 0,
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
        hp: typeof player.hp === 'number' ? player.hp : 100,
        deaths: typeof player.deaths === 'number' ? player.deaths : 0,
        kills: typeof player.kills === 'number' ? player.kills : 0,
        alive: player.alive !== false,
      })
      this.emitSnapshot()

      $(player).onChange(() => {
        const entry = this.remotePlayers.get(sessionId)
        if (!entry) return

        const nextAnim = normalizeAnim(player.anim)
        const nextJumpY = typeof player.jumpY === 'number' ? player.jumpY : entry.jumpY
        const nextSeatId = typeof player.seatId === 'string' ? player.seatId : ''
        const nextAvatarId = normalizeAvatarId(player.avatarId)
        const nextOutfitId = typeof player.outfitId === 'string' ? player.outfitId : ''
        const nextWeaponId = typeof player.weaponId === 'string' ? player.weaponId : ''
        const nextAccessoryId = typeof player.accessoryId === 'string' ? player.accessoryId : ''
        const nextHp = typeof player.hp === 'number' ? player.hp : entry.hp
        const nextDeaths = typeof player.deaths === 'number' ? player.deaths : entry.deaths
        const nextKills = typeof player.kills === 'number' ? player.kills : entry.kills
        const nextAlive = player.alive !== false
        const metaChanged =
          entry.nickname !== player.nickname ||
          entry.color !== player.color ||
          entry.anim !== nextAnim ||
          entry.seatId !== nextSeatId ||
          entry.avatarId !== nextAvatarId ||
          entry.outfitId !== nextOutfitId ||
          entry.weaponId !== nextWeaponId ||
          entry.accessoryId !== nextAccessoryId ||
          entry.hp !== nextHp ||
          entry.deaths !== nextDeaths ||
          entry.kills !== nextKills ||
          entry.alive !== nextAlive

        entry.x = player.x
        entry.jumpY = nextJumpY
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
        entry.hp = nextHp
        entry.deaths = nextDeaths
        entry.kills = nextKills
        entry.alive = nextAlive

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

    // Pièces de Delix tombées au sol sur Vesper
    // @ts-expect-error -- voir commentaire ci-dessus
    $(room.state).droppedCoins.onAdd((coin: RawDroppedCoin, id: string) => {
      this.droppedCoins.set(id, {
        id: coin.id || id,
        amount: coin.amount,
        x: coin.x,
        y: coin.y,
        z: coin.z,
        ts: coin.ts,
      })
      this.emitSnapshot()
    })

    // @ts-expect-error -- voir commentaire ci-dessus
    $(room.state).droppedCoins.onRemove((_coin: RawDroppedCoin, id: string) => {
      if (this.droppedCoins.delete(id)) {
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

    room.onMessage('wallet_rewarded', (payload: unknown) => {
      if (gen !== this.generation || this.disposed || !payload || typeof payload !== 'object') return
      const amount = (payload as { amount?: unknown }).amount
      if (typeof amount === 'number' && Number.isSafeInteger(amount) && amount > 0) {
        this.events.onWalletReward?.(amount)
      }
    })

    room.onMessage('wallet_reward_failed', () => {
      if (gen !== this.generation || this.disposed) return
      this.events.onWalletRewardFailed?.()
    })

    room.onMessage('shop_purchase_result', (payload: unknown) => {
      if (gen !== this.generation || this.disposed || !payload || typeof payload !== 'object') return
      const result = payload as { ok?: unknown; itemId?: unknown; reason?: unknown }
      if (typeof result.ok !== 'boolean' || typeof result.itemId !== 'string') return
      this.events.onShopPurchaseResult?.({
        ok: result.ok,
        itemId: result.itemId,
        reason: typeof result.reason === 'string' ? result.reason : undefined,
      })
    })

    room.onMessage('account_saved', (payload: unknown) => {
      if (gen !== this.generation || this.disposed || !payload || typeof payload !== 'object') return
      const result = payload as { ok?: unknown; reason?: unknown }
      if (typeof result.ok !== 'boolean') return
      this.events.onAccountSaved?.(result.ok, typeof result.reason === 'string' ? result.reason : undefined)
    })

    room.onMessage('profile_update_failed', () => {
      if (gen !== this.generation || this.disposed) return
      this.events.onProfileUpdateFailed?.()
    })

    room.onMessage('account_sync_failed', () => {
      if (gen !== this.generation || this.disposed) return
      this.accountSynced = false
      this.emitSnapshot()
      this.events.onAccountSyncFailed?.()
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
        bestScores?: unknown
      }
      if (typeof p.id !== 'string' || typeof p.email !== 'string') return
      const rawScores = p.bestScores && typeof p.bestScores === 'object'
        ? p.bestScores as Record<string, unknown>
        : {}
      const bestScores: Partial<Record<GameId, number>> = {}
      for (const game of ['collecte', 'tir'] as const) {
        const score = rawScores[game]
        if (typeof score === 'number' && Number.isFinite(score) && score > 0) bestScores[game] = score
      }
      this.events.onAccountProfile?.({
        id: p.id,
        email: p.email,
        nickname: typeof p.nickname === 'string' ? p.nickname : this.currentProfile.nickname,
        avatarId: typeof p.avatarId === 'string' ? p.avatarId : this.currentProfile.avatarId,
        equipment: p.equipment && typeof p.equipment === 'object' ? (p.equipment as Record<string, string>) : {},
        delix: typeof p.delix === 'number' && Number.isFinite(p.delix) ? Math.floor(p.delix) : 0,
        inventory: Array.isArray(p.inventory) ? (p.inventory as { itemId: string; quantity: number }[]) : [],
        bestScores,
      })
      this.accountSynced = true
      this.emitSnapshot()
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

    room.onMessage('pvp_damaged', (payload: PvpDamagedEvent) => {
      if (gen !== this.generation || this.disposed) return
      this.events.onPvpDamaged?.(payload)
    })

    room.onMessage('pvp_blocked', (payload: PvpBlockedEvent) => {
      if (gen !== this.generation || this.disposed) return
      this.events.onPvpBlocked?.(payload)
    })

    room.onMessage('pvp_combo', (payload: { count?: unknown }) => {
      if (gen !== this.generation || this.disposed) return
      if (typeof payload?.count === 'number' && Number.isSafeInteger(payload.count)) {
        this.events.onPvpCombo?.(payload.count)
      }
    })

    room.onMessage('pvp_kill', (payload: PvpKillEvent) => {
      if (gen !== this.generation || this.disposed) return
      this.events.onPvpKill?.(payload)
    })

    room.onMessage('pvp_respawn', (payload: PvpRespawnEvent) => {
      if (gen !== this.generation || this.disposed) return
      this.events.onPvpRespawn?.(payload)
    })

    room.onMessage('pvp_eliminated', (payload: PvpEliminatedEvent) => {
      if (gen !== this.generation || this.disposed) return
      this.events.onPvpEliminated?.(payload)
    })

    room.onMessage('pvp_wipe', (payload: PvpWipeEvent) => {
      if (gen !== this.generation || this.disposed) return
      this.events.onPvpWipe?.(payload)
    })

    room.onMessage('pvp_wipe_failed', () => {
      if (gen !== this.generation || this.disposed) return
      this.events.onPvpWipeFailed?.()
    })

    room.onMessage('coin_picked', (payload: CoinPickedEvent) => {
      if (gen !== this.generation || this.disposed) return
      this.events.onCoinPicked?.(payload)
    })

    room.onLeave(() => {
      if (gen !== this.generation || this.disposed) return
      this.room = null
      this.status = 'offline'
      this.accountSynced = false
      this.remotePlayers.clear()
      this.droppedItems.clear()
      this.droppedCoins.clear()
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
    if (this.room && this.status === 'connected' && this.accountSynced) {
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
    if (!this.room || this.status !== 'connected' || !this.accountSynced) return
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
    if (!this.room || this.status !== 'connected' || !this.accountSynced) return false
    this.room.send('drop_item', { itemId, x, z })
    return true
  }

  pickupItem(id: string): boolean {
    if (!this.room || this.status !== 'connected' || !this.accountSynced) return false
    this.room.send('pickup_item', { id })
    return true
  }

  requestTrade(targetSessionId: string): boolean {
    if (!this.room || this.status !== 'connected' || !this.accountSynced) return false
    this.room.send('trade_request', { targetSessionId })
    return true
  }

  acceptTrade(tradeId: string): void {
    if (this.accountSynced) this.room?.send('trade_accept', { tradeId })
  }

  declineTrade(tradeId: string): void {
    if (this.accountSynced) this.room?.send('trade_decline', { tradeId })
  }

  updateTradeOffer(tradeId: string, items: string[], delix: number): void {
    if (this.accountSynced) this.room?.send('trade_update', { tradeId, items, delix })
  }

  confirmTrade(tradeId: string): void {
    if (this.accountSynced) this.room?.send('trade_confirm', { tradeId })
  }

  cancelTrade(tradeId: string): void {
    if (this.accountSynced) this.room?.send('trade_cancel', { tradeId })
  }

  buyShopItem(itemId: string): boolean {
    if (!this.room || this.status !== 'connected' || !this.accountSynced || this.currentScene !== 'shop') return false
    this.room.send('shop_buy', { itemId })
    return true
  }

  saveAccount(): boolean {
    if (!this.room || this.status !== 'connected' || !this.accountSynced) return false
    this.room.send('save_account')
    return true
  }

  sendPvpAttack(
    targetSessionId: string,
    weaponId: string,
    attackType: 'light' | 'heavy',
    aimYaw: number,
  ): boolean {
    if (!this.room || this.status !== 'connected') return false
    this.room.send('pvp_attack', { targetSessionId, weaponId, attackType, aimYaw })
    return true
  }

  setPvpGuard(guarding: boolean, aimYaw: number): void {
    if (!this.room || this.status !== 'connected') return
    this.room.send('pvp_guard', { guarding, aimYaw })
  }

  sendPvpDodge(): void {
    if (!this.room || this.status !== 'connected') return
    this.room.send('pvp_dodge')
  }

  pickupCoin(coinId: string): boolean {
    if (!this.room || this.status !== 'connected' || !this.accountSynced) return false
    this.room.send('pickup_coin', { id: coinId })
    return true
  }

  awardDelix(amount: number): boolean {
    if (
      !this.room ||
      this.status !== 'connected' ||
      !this.accountSynced ||
      !['terre', 'collecte', 'tir'].includes(this.currentScene ?? '')
    ) return false
    this.room.send('wallet_reward', { amount: Math.round(amount) })
    return true
  }

  // Envoi throttlé (~15 Hz) pour position/rotation, et immédiat dès que anim ou seatId change
  sendMove(x: number, z: number, rotY: number, anim: AvatarAnim, seatId = '', jumpY = 0): void {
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
      Math.abs(jumpY - this.lastSentJumpY) > POS_EPSILON ||
      Math.abs(z - this.lastSentZ) > POS_EPSILON ||
      Math.abs(rotY - this.lastSentRotY) > ROT_EPSILON

    if (!animChanged && !seatChanged && !moved) return

    this.lastSentAt = now
    this.lastSentX = x
    this.lastSentJumpY = jumpY
    this.lastSentZ = z
    this.lastSentRotY = rotY
    this.lastSentAnim = anim
    this.lastSentSeatId = seatId
    room.send('move', { x, jumpY, z, rotY, anim, seatId })
  }

  dispose(): void {
    this.disposed = true
    this.generation += 1
    this.clearRetryTimer()
    this.remotePlayers.clear()
    this.droppedItems.clear()
    this.droppedCoins.clear()
    if (this.room) {
      const prevRoom = this.room
      this.room = null
      void prevRoom.leave(true).catch(() => undefined)
    }
  }
}
