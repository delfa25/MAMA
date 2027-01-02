import { Room, type Client } from '@colyseus/core'
import { DroppedCoinState, DroppedItemState, MamaState, PlayerState } from '../schema/MamaState.js'
import {
  loadLeaderboards,
  saveBestScore,
  type AccountProfile,
  type ScoreGame,
} from '../persistence/database.js'
import {
  addAccountItem,
  grantAccountDelix,
  loadAccountSnapshot,
  persistAccountBestScore,
  persistAccountAppearance,
  persistAccountNickname,
  purchaseAccountItem,
  removeAccountItem,
  resetAccountAfterVesperWipe,
  resolveSessionFromToken,
  settleAccountTrade,
} from '../auth/emailAuth.js'

interface JoinOptions {
  authToken?: unknown
  nickname?: unknown
  color?: unknown
  avatarId?: unknown
  outfitId?: unknown
  weaponId?: unknown
  accessoryId?: unknown
  x?: unknown
  z?: unknown
  rotY?: unknown
  anim?: unknown
}

interface MovePayload {
  x?: unknown
  jumpY?: unknown
  z?: unknown
  rotY?: unknown
  anim?: unknown
  seatId?: unknown
}

interface ProfilePayload {
  nickname?: unknown
  color?: unknown
  avatarId?: unknown
  outfitId?: unknown
  weaponId?: unknown
  accessoryId?: unknown
}

interface ScorePayload {
  game?: unknown
  value?: unknown
  nickname?: unknown
}

interface ChatPayload {
  text?: unknown
}

interface DropItemPayload {
  itemId?: unknown
  x?: unknown
  z?: unknown
}

interface PickupItemPayload {
  id?: unknown
}

interface PickupCoinPayload {
  id?: unknown
}

interface WalletRewardPayload {
  amount?: unknown
}

interface ShopBuyPayload {
  itemId?: unknown
}

interface PvpAttackPayload {
  targetSessionId?: unknown
  weaponId?: unknown
  attackType?: unknown
  aimYaw?: unknown
}

interface PvpGuardPayload {
  guarding?: unknown
  aimYaw?: unknown
}

interface TradeTargetPayload {
  targetSessionId?: unknown
}

interface TradeIdPayload {
  tradeId?: unknown
}

interface TradeUpdatePayload {
  tradeId?: unknown
  items?: unknown
  delix?: unknown
}

interface ChatMessage {
  sessionId: string
  nickname: string
  color: string
  text: string
  ts: number
}

interface TradeOffer {
  items: string[]
  delix: number
  confirmed: boolean
}

interface TradeSession {
  id: string
  aId: string
  bId: string
  accepted: boolean
  offers: Record<string, TradeOffer>
}

type GameId = 'collecte' | 'tir'

interface LeaderboardEntry {
  nickname: string
  value: number
  updatedAt: number
}

interface LeaderboardState {
  collecte: LeaderboardEntry[]
  tir: LeaderboardEntry[]
}

const WORLD_BOUNDS = 120
const LEADERBOARD_LIMIT = 5
const SCORE_COOLDOWN_MS = 2500
const MINIGAME_REWARD_COOLDOWN_MS = 5000
const MAX_MINIGAME_REWARD = 250
const CHAT_MAX_LENGTH = 140
const CHAT_HISTORY_LIMIT = 20
const CHAT_COOLDOWN_MS = 600
const MAX_DROPPED_ITEMS = 30
const MAX_DROPPED_COINS = 48
const MAX_TRADE_ITEMS = 12
const MAX_TRADE_DELIX = 100000
const VESPER_WIPE_DELIX = 50
const PVP_SHIELD_MS = 3000
const VESPER_MAX_DEATHS = 3

const VESPER_RESPAWN_POINTS: ReadonlyArray<readonly [number, number]> = [
  [-68, -64],
  [68, -62],
  [-82, 8],
  [82, 10],
  [-64, 72],
  [66, 70],
  [0, 84],
  [-18, -38],
]

const PVP_WEAPON_STATS: Record<string, { damage: number; range: number; cooldownMs: number }> = {
  pistol_standard: { damage: 22, range: 64, cooldownMs: 260 },
  weapon_tactical_pistol: { damage: 30, range: 74, cooldownMs: 180 },
  weapon_precision_crossbow: { damage: 52, range: 98, cooldownMs: 360 },
  knife_standard: { damage: 40, range: 4.5, cooldownMs: 340 },
  weapon_combat_knife: { damage: 48, range: 4.8, cooldownMs: 260 },
  fists: { damage: 16, range: 2.7, cooldownMs: 420 },
}

const ALLOWED_AVATARS = new Set([
  'mama_self',
  'mama_anime',
  'mama_body',
  'elf_male',
  'elf_female',
  'orc_male',
  'orc_female',
  'imp',
  'puglin',
])
const ALLOWED_OUTFITS = new Set(['outfit_cyan_pulse', 'outfit_solar_gold', 'outfit_void_violet'])
const ALLOWED_WEAPONS = new Set([
  'weapon_neon_sword',
  'weapon_energy_staff',
  'weapon_cyber_katana',
  'weapon_tactical_pistol',
  'weapon_precision_crossbow',
  'weapon_combat_knife',
  'pistol_standard',
  'crossbow_standard',
  'knife_standard',
])
const ALLOWED_ACCESSORIES = new Set(['acc_cyber_visor', 'acc_golden_crown', 'acc_holo_wings'])
const SHOP_ITEM_PRICES: Readonly<Record<string, number>> = {
  skin_mama_self: 0,
  skin_mama_anime: 180,
  skin_mama_body: 90,
  skin_elf_male: 0,
  skin_elf_female: 80,
  skin_puglin: 120,
  skin_orc_male: 150,
  skin_orc_female: 150,
  skin_imp: 260,
  outfit_cyan_pulse: 60,
  outfit_solar_gold: 110,
  outfit_void_violet: 180,
  weapon_neon_sword: 75,
  weapon_energy_staff: 140,
  weapon_cyber_katana: 220,
  weapon_combat_knife: 25,
  weapon_tactical_pistol: 130,
  weapon_precision_crossbow: 210,
  acc_cyber_visor: 50,
  acc_golden_crown: 160,
  acc_holo_wings: 240,
}
const ALLOWED_ANIMS = new Set([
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

// Articles échangeables / déposables (skin_elf_male et armes standards gratuites exclus)
const TRANSFERABLE_ITEMS = new Set([
  'skin_mama_anime',
  'skin_mama_body',
  'skin_elf_female',
  'skin_puglin',
  'skin_orc_male',
  'skin_orc_female',
  'skin_imp',
  'outfit_cyan_pulse',
  'outfit_solar_gold',
  'outfit_void_violet',
  'weapon_neon_sword',
  'weapon_energy_staff',
  'weapon_cyber_katana',
  'weapon_tactical_pistol',
  'weapon_precision_crossbow',
  'weapon_combat_knife',
  'acc_cyber_visor',
  'acc_golden_crown',
  'acc_holo_wings',
])

const PALETTE = [
  '#38bdf8',
  '#a78bfa',
  '#f472b6',
  '#34d399',
  '#fbbf24',
  '#fb7185',
  '#22d3ee',
  '#c084fc',
]

// Top 5 partagé en mémoire entre toutes les rooms
const sharedLeaderboards: LeaderboardState = {
  collecte: [],
  tir: [],
}

const activeRooms = new Set<MamaRoom>()
// Verrouillage anti-double connexion : un seul socket actif par compte authentifié
const activeAccountSessions = new Map<string, { sessionId: string; client: Client }>()

export async function restoreLeaderboards(): Promise<void> {
  Object.assign(sharedLeaderboards, await loadLeaderboards())
}

function recordSharedScore(game: GameId, nickname: string, value: number): boolean {
  const cleanName = sanitizeNickname(nickname, 'Voyageur')
  const rounded = game === 'collecte' ? Number(value.toFixed(2)) : Math.round(value)
  const minAllowed = game === 'collecte' ? 0.8 : 1
  const maxAllowed = game === 'collecte' ? 35 : 8500
  if (!Number.isFinite(rounded) || rounded < minAllowed || rounded > maxAllowed) {
    return false
  }

  const list = sharedLeaderboards[game]
  const key = cleanName.toLowerCase()
  const existingIdx = list.findIndex((e) => e.nickname.toLowerCase() === key)
  if (existingIdx >= 0) {
    const prev = list[existingIdx]
    const isBetter = game === 'collecte' ? rounded < prev.value : rounded > prev.value
    if (!isBetter) return false
    list[existingIdx] = { nickname: cleanName, value: rounded, updatedAt: Date.now() }
  } else {
    list.push({ nickname: cleanName, value: rounded, updatedAt: Date.now() })
  }

  list.sort((a, b) => (game === 'collecte' ? a.value - b.value : b.value - a.value))
  if (list.length > LEADERBOARD_LIMIT) {
    list.length = LEADERBOARD_LIMIT
  }
  return true
}

function broadcastLeaderboardToAll(): void {
  for (const room of activeRooms) {
    room.broadcast('leaderboard', sharedLeaderboards)
  }
}

function sanitizeNickname(value: unknown, fallback: string): string {
  if (typeof value !== 'string') return fallback
  const trimmed = value.trim().slice(0, 20)
  return trimmed.length > 0 ? trimmed : fallback
}

function sanitizeColor(value: unknown, fallback: string): string {
  if (typeof value === 'string' && /^#[0-9a-fA-F]{6}$/.test(value)) {
    return value
  }
  return fallback
}

function sanitizeAnim(
  value: unknown,
):
  | 'idle'
  | 'walk'
  | 'run'
  | 'sit'
  | 'crouch'
  | 'crouch_walk'
  | 'crawl'
  | 'crawl_move'
  | 'jump'
  | 'wave'
  | 'dance'
  | 'cheer' {
  if (typeof value === 'string' && ALLOWED_ANIMS.has(value)) {
    return value as
      | 'idle'
      | 'walk'
      | 'run'
      | 'sit'
      | 'crouch'
      | 'crouch_walk'
      | 'crawl'
      | 'crawl_move'
      | 'jump'
      | 'wave'
      | 'dance'
      | 'cheer'
  }
  return 'idle'
}

function sanitizeSeatId(value: unknown): string {
  if (typeof value !== 'string') return ''
  const cleaned = value.trim().slice(0, 32)
  return /^[a-zA-Z0-9_-]*$/.test(cleaned) ? cleaned : ''
}

function sanitizeAvatarId(value: unknown): string {
  if (typeof value === 'string' && ALLOWED_AVATARS.has(value)) {
    return value
  }
  return 'elf_male'
}

function sanitizeAllowed(value: unknown, allowed: Set<string>): string {
  if (typeof value === 'string' && allowed.has(value)) {
    return value
  }
  return ''
}

function sanitizeChatText(value: unknown): string | null {
  if (typeof value !== 'string') return null
  const cleaned = value.replace(/[\r\n\t]+/g, ' ').trim().slice(0, CHAT_MAX_LENGTH)
  return cleaned.length > 0 ? cleaned : null
}

function sanitizeTradeItems(value: unknown): string[] {
  if (!Array.isArray(value)) return []
  const unique = new Set<string>()
  for (const id of value) {
    if (typeof id === 'string' && TRANSFERABLE_ITEMS.has(id)) {
      unique.add(id)
      if (unique.size >= MAX_TRADE_ITEMS) break
    }
  }
  return Array.from(unique)
}

function sanitizeTradeDelix(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return 0
  return Math.max(0, Math.min(MAX_TRADE_DELIX, Math.floor(value)))
}

function clampFinite(value: unknown, min: number, max: number, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback
  return Math.max(min, Math.min(max, value))
}

let nextDropSeq = 1
let nextCoinSeq = 1
let nextTradeSeq = 1

function isValidScore(game: ScoreGame, value: number): boolean {
  const minAllowed = game === 'collecte' ? 0.8 : 1
  const maxAllowed = game === 'collecte' ? 35 : 8500
  return Number.isFinite(value) && value >= minAllowed && value <= maxAllowed
}

async function sendAccountSnapshot(client: Client, accountId: string): Promise<boolean> {
  try {
    const profile = await loadAccountSnapshot(accountId)
    if (!profile) return false
    client.send('wallet_update', { delix: profile.delix })
    client.send('account_profile', profile)
    return true
  } catch (error) {
    console.error('[persistence] Chargement du compte impossible', error)
    return false
  }
}

function clearPlayerEquippedItem(player: PlayerState | undefined, itemId: string): void {
  if (!player) return
  if (itemId.startsWith('skin_') && player.avatarId === itemId.slice('skin_'.length)) {
    player.avatarId = 'elf_male'
  }
  if (player.outfitId === itemId) player.outfitId = ''
  if (player.weaponId === itemId) player.weaponId = ''
  if (player.accessoryId === itemId) player.accessoryId = ''
}

export class MamaRoom extends Room<MamaState> {
  maxClients = 32
  private chatHistory: ChatMessage[] = []
  private lastChatAt = new Map<string, number>()
  private lastScoreAt = new Map<string, number>()
  private lastRewardAt = new Map<string, number>()
  private lastAttackAt = new Map<string, number>()
  private lastDodgeAt = new Map<string, number>()
  private lightCombo = new Map<string, { at: number; count: number }>()
  private dodgeUntil = new Map<string, number>()
  private guarding = new Map<string, boolean>()
  private guardStartedAt = new Map<string, number>()
  private guardYaw = new Map<string, number>()
  private spawnShieldUntil = new Map<string, number>()
  private trades = new Map<string, TradeSession>()
  private playerTrade = new Map<string, string>()
  private sessionAccounts = new Map<string, string>()
  private pendingInventoryOps = new Set<string>()
  private pendingCoins = new Set<string>()
  private pendingDropCount = 0

  private findClientBySession(sessionId: string): Client | undefined {
    return this.clients.find((c) => c.sessionId === sessionId)
  }

  private cancelTrade(tradeId: string, reason: string): void {
    const trade = this.trades.get(tradeId)
    if (!trade) return

    this.trades.delete(tradeId)
    this.playerTrade.delete(trade.aId)
    this.playerTrade.delete(trade.bId)

    const aClient = this.findClientBySession(trade.aId)
    const bClient = this.findClientBySession(trade.bId)
    aClient?.send('trade_cancelled', { tradeId, reason })
    bClient?.send('trade_cancelled', { tradeId, reason })
  }

  private emitTradeState(trade: TradeSession): void {
    const aClient = this.findClientBySession(trade.aId)
    const bClient = this.findClientBySession(trade.bId)
    const aState = this.state.players.get(trade.aId)
    const bState = this.state.players.get(trade.bId)
    if (!aClient || !bClient) {
      this.cancelTrade(trade.id, 'disconnected')
      return
    }

    aClient.send('trade_state', {
      tradeId: trade.id,
      partnerSessionId: trade.bId,
      partnerNickname: bState?.nickname ?? 'Voyageur',
      myOffer: trade.offers[trade.aId],
      partnerOffer: trade.offers[trade.bId],
    })
    bClient.send('trade_state', {
      tradeId: trade.id,
      partnerSessionId: trade.aId,
      partnerNickname: aState?.nickname ?? 'Voyageur',
      myOffer: trade.offers[trade.bId],
      partnerOffer: trade.offers[trade.aId],
    })
  }

  onCreate(): void {
    activeRooms.add(this)
    this.setState(new MamaState())
    // Patch ~15 Hz pour rester léger sur ThinkPad T440s et réseau local
    this.setPatchRate(66)

    this.onMessage('move', (client: Client, payload: MovePayload) => {
      const player = this.state.players.get(client.sessionId)
      if (!player || !payload || typeof payload !== 'object') return

      player.x = clampFinite(payload.x, -WORLD_BOUNDS, WORLD_BOUNDS, player.x)
      player.jumpY = clampFinite(payload.jumpY, 0, 1.4, player.jumpY)
      player.z = clampFinite(payload.z, -WORLD_BOUNDS, WORLD_BOUNDS, player.z)
      if (typeof payload.rotY === 'number' && Number.isFinite(payload.rotY)) {
        player.rotY = payload.rotY
      }
      if (payload.anim !== undefined) {
        player.anim = sanitizeAnim(payload.anim)
      }
      if (payload.seatId !== undefined) {
        const nextSeat = sanitizeSeatId(payload.seatId)
        if (!nextSeat) {
          player.seatId = ''
        } else {
          // Évite que deux joueurs s'empilent sur le même siège
          let taken = false
          this.state.players.forEach((other, otherId) => {
            if (otherId !== client.sessionId && other.seatId === nextSeat) {
              taken = true
            }
          })
          if (!taken) {
            player.seatId = nextSeat
          }
        }
      }
    })

    this.onMessage('profile', async (client: Client, payload: ProfilePayload) => {
      const player = this.state.players.get(client.sessionId)
      if (!player || !payload || typeof payload !== 'object') return

      const accountId = this.sessionAccounts.get(client.sessionId)
      if (accountId) {
        const nextAvatarId = payload.avatarId === undefined
          ? player.avatarId
          : sanitizeAvatarId(payload.avatarId)
        const nextEquipment = {
          outfitId: payload.outfitId === undefined
            ? player.outfitId
            : sanitizeAllowed(payload.outfitId, ALLOWED_OUTFITS),
          weaponId: payload.weaponId === undefined
            ? player.weaponId
            : sanitizeAllowed(payload.weaponId, ALLOWED_WEAPONS),
          accessoryId: payload.accessoryId === undefined
            ? player.accessoryId
            : sanitizeAllowed(payload.accessoryId, ALLOWED_ACCESSORIES),
        }
        try {
          await persistAccountAppearance(accountId, nextAvatarId, nextEquipment)
          if (payload.nickname !== undefined) {
            await persistAccountNickname(accountId, sanitizeNickname(payload.nickname, player.nickname))
          }
        } catch (error) {
          console.error('[auth] Sauvegarde du profil impossible', error)
          client.send('profile_update_failed')
          await sendAccountSnapshot(client, accountId)
          return
        }
        player.avatarId = nextAvatarId
        player.outfitId = nextEquipment.outfitId
        player.weaponId = nextEquipment.weaponId
        player.accessoryId = nextEquipment.accessoryId
      }
      if (payload.nickname !== undefined) {
        player.nickname = sanitizeNickname(payload.nickname, player.nickname)
      }
      if (payload.color !== undefined) {
        player.color = sanitizeColor(payload.color, player.color)
      }
      if (!accountId) {
        if (payload.avatarId !== undefined) player.avatarId = sanitizeAvatarId(payload.avatarId)
        if (payload.outfitId !== undefined) player.outfitId = sanitizeAllowed(payload.outfitId, ALLOWED_OUTFITS)
        if (payload.weaponId !== undefined) player.weaponId = sanitizeAllowed(payload.weaponId, ALLOWED_WEAPONS)
        if (payload.accessoryId !== undefined) player.accessoryId = sanitizeAllowed(payload.accessoryId, ALLOWED_ACCESSORIES)
      }
    })

    this.onMessage('score', (client: Client, payload: ScorePayload) => {
      if (!payload || typeof payload !== 'object') return
      if (payload.game !== 'collecte' && payload.game !== 'tir') return
      if (typeof payload.value !== 'number') return
      if (!isValidScore(payload.game, payload.value)) return

      const now = Date.now()
      const lastScore = this.lastScoreAt.get(client.sessionId) ?? 0
      if (now - lastScore < SCORE_COOLDOWN_MS) return
      this.lastScoreAt.set(client.sessionId, now)

      const player = this.state.players.get(client.sessionId)
      const name = sanitizeNickname(payload.nickname, player?.nickname ?? 'Voyageur')
      if (recordSharedScore(payload.game, name, payload.value)) {
        broadcastLeaderboardToAll()
        const value = payload.game === 'collecte' ? Number(payload.value.toFixed(2)) : Math.round(payload.value)
        void saveBestScore(payload.game, name, value).catch((error: unknown) => {
          console.error('[persistence] Écriture du classement impossible', error)
        })
      }
      const accountId = this.sessionAccounts.get(client.sessionId)
      if (accountId) {
        const value = payload.game === 'collecte' ? Number(payload.value.toFixed(2)) : Math.round(payload.value)
        void persistAccountBestScore(accountId, payload.game, value)
          .then(() => sendAccountSnapshot(client, accountId))
          .catch((error: unknown) => {
            console.error('[persistence] Sauvegarde du record personnel impossible', error)
          })
      }
    })

    this.onMessage('chat', (client: Client, payload: ChatPayload) => {
      if (!payload || typeof payload !== 'object') return
      const text = sanitizeChatText(payload.text)
      if (!text) return

      const now = Date.now()
      const last = this.lastChatAt.get(client.sessionId) ?? 0
      if (now - last < CHAT_COOLDOWN_MS) return
      this.lastChatAt.set(client.sessionId, now)

      const player = this.state.players.get(client.sessionId)
      const message: ChatMessage = {
        sessionId: client.sessionId,
        nickname: player?.nickname ?? 'Voyageur',
        color: player?.color ?? '#38bdf8',
        text,
        ts: now,
      }

      this.chatHistory.push(message)
      if (this.chatHistory.length > CHAT_HISTORY_LIMIT) {
        this.chatHistory.shift()
      }
      this.broadcast('chat', message)
    })

    // Dépôt d'un objet au sol (anti-spam + limite de room + confirmation privée)
    this.onMessage('drop_item', async (client: Client, payload: DropItemPayload) => {
      if (!payload || typeof payload !== 'object') return
      if (typeof payload.itemId !== 'string' || !TRANSFERABLE_ITEMS.has(payload.itemId)) return
      if (this.state.droppedItems.size + this.pendingDropCount >= MAX_DROPPED_ITEMS) {
        client.send('drop_rejected', { itemId: payload.itemId, reason: 'room_full' })
        return
      }

      const accountId = this.sessionAccounts.get(client.sessionId)
      const operationKey = `${client.sessionId}:${payload.itemId}`
      if (!accountId || this.pendingInventoryOps.has(operationKey)) return
      this.pendingInventoryOps.add(operationKey)
      this.pendingDropCount += 1
      let removed = false
      try {
        removed = await removeAccountItem(accountId, payload.itemId)
      } catch (error) {
        console.error('[economy] Dépôt d’objet impossible', error)
        client.send('drop_rejected', { itemId: payload.itemId, reason: 'save_failed' })
      } finally {
        this.pendingInventoryOps.delete(operationKey)
        this.pendingDropCount -= 1
      }
      if (!removed) {
        client.send('drop_rejected', { itemId: payload.itemId, reason: 'not_owned' })
        return
      }
      const player = this.state.players.get(client.sessionId)
      clearPlayerEquippedItem(player, payload.itemId)
      const drop = new DroppedItemState()
      drop.id = `d_${Date.now().toString(36)}_${nextDropSeq++}`
      drop.itemId = payload.itemId
      drop.x = clampFinite(payload.x, -WORLD_BOUNDS, WORLD_BOUNDS, player?.x ?? 0)
      drop.z = clampFinite(payload.z, -WORLD_BOUNDS, WORLD_BOUNDS, player?.z ?? 0)
      drop.droppedBy = client.sessionId
      drop.ts = Date.now()

      this.state.droppedItems.set(drop.id, drop)
      client.send('drop_accepted', { id: drop.id, itemId: drop.itemId })
      await sendAccountSnapshot(client, accountId)
    })

    // Ramassage atomique : suppression immédiate côté serveur avant confirmation privée (anti-duplication)
    this.onMessage('pickup_item', async (client: Client, payload: PickupItemPayload) => {
      if (!payload || typeof payload !== 'object' || typeof payload.id !== 'string') return
      const existing = this.state.droppedItems.get(payload.id)
      if (!existing) return
      const accountId = this.sessionAccounts.get(client.sessionId)
      if (!accountId || this.pendingInventoryOps.has(payload.id)) return

      const pickedId = existing.id
      const pickedItemId = existing.itemId
      this.pendingInventoryOps.add(pickedId)
      try {
        await addAccountItem(accountId, pickedItemId)
      } catch (error) {
        console.error('[economy] Ramassage d’objet impossible', error)
        return
      } finally {
        this.pendingInventoryOps.delete(pickedId)
      }
      if (this.state.droppedItems.get(pickedId) !== existing) return
      this.state.droppedItems.delete(pickedId)
      client.send('pickup_accepted', { id: pickedId, itemId: pickedItemId })
      await sendAccountSnapshot(client, accountId)
    })

    this.onMessage('shop_buy', async (client: Client, payload: ShopBuyPayload) => {
      if (this.roomName !== 'shop' || typeof payload?.itemId !== 'string') return
      const price = SHOP_ITEM_PRICES[payload.itemId]
      const accountId = this.sessionAccounts.get(client.sessionId)
      if (price === undefined || !accountId) {
        client.send('shop_purchase_result', { ok: false, itemId: payload.itemId, reason: 'invalid_item' })
        return
      }
      try {
        const delix = await purchaseAccountItem(accountId, payload.itemId, price)
        client.send('wallet_update', { delix })
        client.send('shop_purchase_result', { ok: true, itemId: payload.itemId })
        await sendAccountSnapshot(client, accountId)
      } catch (error) {
        const reason = error instanceof Error && error.message.toLowerCase().includes('solde insuffisant')
          ? 'insufficient_funds'
          : 'purchase_failed'
        if (reason === 'purchase_failed') console.error('[economy] Achat boutique impossible', error)
        client.send('shop_purchase_result', { ok: false, itemId: payload.itemId, reason })
      }
    })

    this.onMessage('save_account', async (client: Client) => {
      const accountId = this.sessionAccounts.get(client.sessionId)
      const player = this.state.players.get(client.sessionId)
      if (!accountId || !player) {
        client.send('account_saved', { ok: false, reason: 'not_connected' })
        return
      }
      try {
        await persistAccountNickname(accountId, player.nickname)
        await persistAccountAppearance(accountId, player.avatarId, {
          outfitId: player.outfitId,
          weaponId: player.weaponId,
          accessoryId: player.accessoryId,
        })
        await sendAccountSnapshot(client, accountId)
        client.send('account_saved', { ok: true })
      } catch (error) {
        console.error('[persistence] Sauvegarde manuelle impossible', error)
        client.send('account_saved', { ok: false, reason: 'save_failed' })
      }
    })

    this.onMessage('account_sync', async (client: Client) => {
      const accountId = this.sessionAccounts.get(client.sessionId)
      if (!accountId || !(await sendAccountSnapshot(client, accountId))) {
        client.send('account_sync_failed')
      }
    })

    this.onMessage('wallet_reward', async (client: Client, payload: WalletRewardPayload) => {
      if (!['terre', 'collecte', 'tir'].includes(this.roomName) || !payload || typeof payload !== 'object') return
      const amount = payload.amount
      if (typeof amount !== 'number' || !Number.isSafeInteger(amount) ||
          amount < 1 || amount > MAX_MINIGAME_REWARD) return

      const accountId = this.sessionAccounts.get(client.sessionId)
      if (!accountId) return
      const now = Date.now()
      const lastReward = this.lastRewardAt.get(client.sessionId) ?? 0
      if (now - lastReward < MINIGAME_REWARD_COOLDOWN_MS) return
      this.lastRewardAt.set(client.sessionId, now)

      try {
        const delix = await grantAccountDelix(accountId, amount, 'minigame_reward')
        if (!this.state.players.has(client.sessionId)) return
        client.send('wallet_update', { delix })
        client.send('wallet_rewarded', { amount })
        await sendAccountSnapshot(client, accountId)
      } catch (error) {
        console.error('[economy] Récompense mini-jeu impossible', error)
        this.lastRewardAt.delete(client.sessionId)
        client.send('wallet_reward_failed', { amount })
      }
    })

    // Combat PvP strictement actif sur la planète de guerre Vesper
    this.onMessage('pvp_guard', (client: Client, payload: PvpGuardPayload) => {
      if (this.roomName !== 'vesper' || typeof payload?.guarding !== 'boolean') return
      if (payload.guarding &&
          (typeof payload.aimYaw !== 'number' || !Number.isFinite(payload.aimYaw))) return
      this.guarding.set(client.sessionId, payload.guarding)
      if (payload.guarding) {
        this.guardStartedAt.set(client.sessionId, Date.now())
        this.guardYaw.set(client.sessionId, payload.aimYaw as number)
      }
    })

    this.onMessage('pvp_dodge', (client: Client) => {
      if (this.roomName !== 'vesper') return
      const now = Date.now()
      const lastDodge = this.lastDodgeAt.get(client.sessionId) ?? 0
      if (now - lastDodge < 1600) return
      this.lastDodgeAt.set(client.sessionId, now)
      this.dodgeUntil.set(client.sessionId, now + 360)
    })

    this.onMessage('pvp_attack', (client: Client, payload: PvpAttackPayload) => {
      if (this.roomName !== 'vesper') return
      if (!payload || typeof payload !== 'object') return
      if (typeof payload.targetSessionId !== 'string' || typeof payload.weaponId !== 'string') return

      const attacker = this.state.players.get(client.sessionId)
      const victim = this.state.players.get(payload.targetSessionId)
      if (!attacker || !victim || payload.targetSessionId === client.sessionId) return
      if (!attacker.alive || !victim.alive) return
      if (Date.now() < (this.dodgeUntil.get(payload.targetSessionId) ?? 0)) return

      const weapon = PVP_WEAPON_STATS[payload.weaponId]
      if (!weapon) return
      if (
        (payload.weaponId === 'weapon_tactical_pistol' ||
          payload.weaponId === 'weapon_precision_crossbow' ||
          payload.weaponId === 'weapon_combat_knife') &&
        attacker.weaponId !== payload.weaponId
      ) return
      if (payload.attackType !== 'light' && payload.attackType !== 'heavy') return

      const now = Date.now()
      const lastAtk = this.lastAttackAt.get(client.sessionId) ?? 0
      const heavy = payload.attackType === 'heavy'
      const cooldown = heavy ? Math.round(weapon.cooldownMs * 1.8) : weapon.cooldownMs
      if (now - lastAtk < cooldown) return
      this.lastAttackAt.set(client.sessionId, now)

      // Bouclier de réapparition de 3 secondes
      const shieldEnd = this.spawnShieldUntil.get(payload.targetSessionId) ?? 0
      if (now < shieldEnd) return

      const dx = victim.x - attacker.x
      const dz = victim.z - attacker.z
      const maxRange = (heavy ? weapon.range * 0.88 : weapon.range) + 2.5
      if (dx * dx + dz * dz > maxRange * maxRange) return
      const isRanged = payload.weaponId === 'pistol_standard' ||
        payload.weaponId === 'weapon_tactical_pistol' ||
        payload.weaponId === 'weapon_precision_crossbow'
      if (isRanged) {
        if (typeof payload.aimYaw !== 'number' || !Number.isFinite(payload.aimYaw)) return
        let aimError = Math.atan2(dx, dz) - payload.aimYaw
        while (aimError > Math.PI) aimError -= Math.PI * 2
        while (aimError < -Math.PI) aimError += Math.PI * 2
        const distance = Math.sqrt(dx * dx + dz * dz)
        const aimTolerance = Math.min(1, Math.atan2(5.8, Math.max(3, distance)) + 0.12)
        if (Math.abs(aimError) > aimTolerance) return
      }

      let comboCount = 0
      if (!heavy) {
        const previousCombo = this.lightCombo.get(client.sessionId)
        comboCount = previousCombo && now - previousCombo.at <= 900 ? previousCombo.count + 1 : 1
        if (comboCount >= 3) {
          comboCount = 0
          client.send('pvp_combo', { count: 3 })
        }
        this.lightCombo.set(client.sessionId, { at: now, count: comboCount })
      } else {
        this.lightCombo.delete(client.sessionId)
      }
      let damage = heavy ? Math.round(weapon.damage * 1.65) : weapon.damage
      if (comboCount === 0 && !heavy) damage = Math.round(damage * 1.35)
      const victimYawToAttacker = Math.atan2(-dx, -dz)
      let guardAngle = victimYawToAttacker - (this.guardYaw.get(payload.targetSessionId) ?? victim.rotY)
      while (guardAngle > Math.PI) guardAngle -= Math.PI * 2
      while (guardAngle < -Math.PI) guardAngle += Math.PI * 2
      if (this.guarding.get(payload.targetSessionId) && Math.abs(guardAngle) < 1.05) {
        const parried = now - (this.guardStartedAt.get(payload.targetSessionId) ?? 0) < 260
        if (parried) {
          this.findClientBySession(payload.targetSessionId)?.send('pvp_blocked', { parried: true })
          client.send('pvp_blocked', { parried: false })
          return
        }
        damage = Math.max(1, Math.ceil(damage * 0.28))
        this.findClientBySession(payload.targetSessionId)?.send('pvp_blocked', { parried: false })
      }

      const nextHp = Math.max(0, victim.hp - damage)
      victim.hp = nextHp

      const victimClient = this.findClientBySession(payload.targetSessionId)

      if (nextHp > 0) {
        victimClient?.send('pvp_damaged', {
          hp: nextHp,
          damage,
          attackerNickname: attacker.nickname,
        })
        return
      }

      // Élimination !
      attacker.kills += 1
      victim.deaths += 1
      victim.alive = false

      if (victim.deaths < VESPER_MAX_DEATHS) {
        const respawn =
          VESPER_RESPAWN_POINTS[Math.floor(Math.random() * VESPER_RESPAWN_POINTS.length)]
        victim.hp = 100
        victim.x = respawn[0]
        victim.z = respawn[1]
        victim.alive = true
        this.spawnShieldUntil.set(payload.targetSessionId, now + PVP_SHIELD_MS)

        this.broadcast('pvp_kill', {
          killerId: client.sessionId,
          killerNickname: attacker.nickname,
          victimId: payload.targetSessionId,
          victimNickname: victim.nickname,
          victimDeaths: victim.deaths,
          eliminated: false,
          weaponId: payload.weaponId,
        })
        victimClient?.send('pvp_respawn', {
          x: respawn[0],
          z: respawn[1],
          deaths: victim.deaths,
          killerNickname: attacker.nickname,
        })
        return
      }

      // 3e mort : les Delix tombent en pièces; les skins restent, l'équipement non cosmétique est perdu.
      const dropX = victim.x
      const dropZ = victim.z
      const accountId = this.sessionAccounts.get(payload.targetSessionId)
      if (!accountId) return
      const victimSessionId = payload.targetSessionId
      const killerNickname = attacker.nickname
      void resetAccountAfterVesperWipe(accountId, VESPER_WIPE_DELIX).then(async (reset) => {
        const newDelix = reset.newBalance
        const totalBounty = reset.droppedBalance
        const coinCount = totalBounty > 0
          ? Math.min(8, totalBounty, Math.max(5, Math.ceil(totalBounty / 35)))
          : 0
        const baseAmount = coinCount > 0 ? Math.floor(totalBounty / coinCount) : 0
        const remainder = coinCount > 0 ? totalBounty - baseAmount * coinCount : 0

        while (this.state.droppedCoins.size + coinCount > MAX_DROPPED_COINS) {
          const oldestKey = this.state.droppedCoins.keys().next().value
          if (typeof oldestKey !== 'string') break
          this.state.droppedCoins.delete(oldestKey)
        }
        for (let i = 0; i < coinCount; i++) {
          const coin = new DroppedCoinState()
          const angle = (i / coinCount) * Math.PI * 2 + Math.random() * 0.45
          const spread = 0.8 + Math.random() * 2.1
          coin.id = `c_${Date.now().toString(36)}_${nextCoinSeq++}`
          coin.amount = baseAmount + (i < remainder ? 1 : 0)
          coin.x = clampFinite(dropX + Math.cos(angle) * spread, -WORLD_BOUNDS + 4, WORLD_BOUNDS - 4, dropX)
          coin.y = 1.6 + Math.random() * 0.6
          coin.z = clampFinite(dropZ + Math.sin(angle) * spread, -WORLD_BOUNDS + 4, WORLD_BOUNDS - 4, dropZ)
          coin.ts = now
          this.state.droppedCoins.set(coin.id, coin)
        }

        if (this.state.players.has(victimSessionId)) {
          victim.hp = 100
          victim.deaths = 0
          victim.kills = 0
          victim.alive = true
          victim.outfitId = ''
          victim.weaponId = ''
          victim.accessoryId = ''
          victimClient?.send('pvp_wipe', { newDelix, killerNickname })
          victimClient?.send('wallet_update', { delix: newDelix })
          if (victimClient) await sendAccountSnapshot(victimClient, accountId)
        }
        this.broadcast('pvp_kill', {
          killerId: client.sessionId,
          killerNickname,
          victimId: victimSessionId,
          victimNickname: victim.nickname,
          victimDeaths: VESPER_MAX_DEATHS,
          eliminated: true,
          weaponId: payload.weaponId,
        })
        this.broadcast('pvp_eliminated', {
          sessionId: victimSessionId,
          nickname: victim.nickname,
          killerNickname,
          x: dropX,
          z: dropZ,
          coinCount,
          totalBounty,
        })
      }).catch((error: unknown) => {
        console.error('[economy] Réinitialisation Vesper impossible', error)
        if (this.state.players.has(victimSessionId)) {
          attacker.kills = Math.max(0, attacker.kills - 1)
          victim.hp = 100
          victim.deaths = VESPER_MAX_DEATHS - 1
          victim.alive = true
          victimClient?.send('pvp_wipe_failed')
        }
      })
    })

    // Ramassage atomique d'une pièce de Delix sur Vesper (anti-duplication)
    this.onMessage('pickup_coin', async (client: Client, payload: PickupCoinPayload) => {
      if (this.roomName !== 'vesper') return
      if (!payload || typeof payload !== 'object' || typeof payload.id !== 'string') return

      const coin = this.state.droppedCoins.get(payload.id)
      const accountId = this.sessionAccounts.get(client.sessionId)
      if (!coin || !accountId || this.pendingCoins.has(payload.id)) return
      const amount = coin.amount
      this.pendingCoins.add(payload.id)
      let nextBalance: number
      try {
        nextBalance = await grantAccountDelix(accountId, amount, 'vesper_coin_pickup')
      } catch (error) {
        console.error('[economy] Ramassage de Delix impossible', error)
        client.send('coin_pickup_failed', { id: payload.id })
        return
      } finally {
        this.pendingCoins.delete(payload.id)
      }
      if (this.state.droppedCoins.get(payload.id) !== coin) return
      this.state.droppedCoins.delete(payload.id)

      client.send('wallet_update', { delix: nextBalance })
      client.send('coin_picked', { id: payload.id, amount })
      await sendAccountSnapshot(client, accountId)
    })

    // Échanges P2P strictement privés (client.send ciblé uniquement entre les 2 joueurs)
    this.onMessage('trade_request', (client: Client, payload: TradeTargetPayload) => {
      if (!payload || typeof payload !== 'object' || typeof payload.targetSessionId !== 'string') {
        return
      }
      const targetId = payload.targetSessionId
      if (targetId === client.sessionId) return
      if (this.playerTrade.has(client.sessionId) || this.playerTrade.has(targetId)) {
        client.send('trade_error', { reason: 'busy' })
        return
      }

      const targetClient = this.findClientBySession(targetId)
      if (!targetClient) {
        client.send('trade_error', { reason: 'not_found' })
        return
      }

      const id = `t_${nextTradeSeq++}`
      const session: TradeSession = {
        id,
        aId: client.sessionId,
        bId: targetId,
        accepted: false,
        offers: {
          [client.sessionId]: { items: [], delix: 0, confirmed: false },
          [targetId]: { items: [], delix: 0, confirmed: false },
        },
      }
      this.trades.set(id, session)
      this.playerTrade.set(client.sessionId, id)
      this.playerTrade.set(targetId, id)

      const fromState = this.state.players.get(client.sessionId)
      const targetState = this.state.players.get(targetId)

      targetClient.send('trade_invite', {
        tradeId: id,
        fromSessionId: client.sessionId,
        fromNickname: fromState?.nickname ?? 'Voyageur',
      })
      client.send('trade_waiting', {
        tradeId: id,
        partnerSessionId: targetId,
        partnerNickname: targetState?.nickname ?? 'Voyageur',
      })
    })

    this.onMessage('trade_accept', (client: Client, payload: TradeIdPayload) => {
      if (!payload || typeof payload !== 'object' || typeof payload.tradeId !== 'string') return
      const trade = this.trades.get(payload.tradeId)
      if (!trade || trade.bId !== client.sessionId || trade.accepted) return

      trade.accepted = true
      this.emitTradeState(trade)
    })

    this.onMessage('trade_decline', (client: Client, payload: TradeIdPayload) => {
      if (!payload || typeof payload !== 'object' || typeof payload.tradeId !== 'string') return
      const trade = this.trades.get(payload.tradeId)
      if (!trade || (trade.aId !== client.sessionId && trade.bId !== client.sessionId)) return
      this.cancelTrade(trade.id, 'declined')
    })

    this.onMessage('trade_update', (client: Client, payload: TradeUpdatePayload) => {
      if (!payload || typeof payload !== 'object' || typeof payload.tradeId !== 'string') return
      const trade = this.trades.get(payload.tradeId)
      if (!trade || !trade.accepted) return
      if (trade.aId !== client.sessionId && trade.bId !== client.sessionId) return

      const offer = trade.offers[client.sessionId]
      offer.items = sanitizeTradeItems(payload.items)
      offer.delix = sanitizeTradeDelix(payload.delix)
      // Toute modification réinitialise les deux confirmations (anti-arnaque)
      trade.offers[trade.aId].confirmed = false
      trade.offers[trade.bId].confirmed = false
      this.emitTradeState(trade)
    })

    this.onMessage('trade_confirm', async (client: Client, payload: TradeIdPayload) => {
      if (!payload || typeof payload !== 'object' || typeof payload.tradeId !== 'string') return
      const trade = this.trades.get(payload.tradeId)
      if (!trade || !trade.accepted) return
      if (trade.aId !== client.sessionId && trade.bId !== client.sessionId) return

      trade.offers[client.sessionId].confirmed = true
      const offerA = trade.offers[trade.aId]
      const offerB = trade.offers[trade.bId]

      if (offerA.confirmed && offerB.confirmed) {
        const aClient = this.findClientBySession(trade.aId)
        const bClient = this.findClientBySession(trade.bId)
        this.trades.delete(trade.id)

        if (!aClient || !bClient) {
          this.playerTrade.delete(trade.aId)
          this.playerTrade.delete(trade.bId)
          aClient?.send('trade_cancelled', { tradeId: trade.id, reason: 'disconnected' })
          bClient?.send('trade_cancelled', { tradeId: trade.id, reason: 'disconnected' })
          return
        }

        const accountAId = this.sessionAccounts.get(trade.aId)
        const accountBId = this.sessionAccounts.get(trade.bId)
        if (!accountAId || !accountBId) {
          this.playerTrade.delete(trade.aId)
          this.playerTrade.delete(trade.bId)
          aClient.send('trade_error', { reason: 'settlement_failed' })
          bClient.send('trade_error', { reason: 'settlement_failed' })
          return
        }

        try {
          await settleAccountTrade(
            accountAId,
            accountBId,
            offerA.items,
            offerA.delix,
            offerB.items,
            offerB.delix,
          )
          this.playerTrade.delete(trade.aId)
          this.playerTrade.delete(trade.bId)
          for (const itemId of offerA.items.filter((itemId) => !offerB.items.includes(itemId))) {
            clearPlayerEquippedItem(this.state.players.get(trade.aId), itemId)
          }
          for (const itemId of offerB.items.filter((itemId) => !offerA.items.includes(itemId))) {
            clearPlayerEquippedItem(this.state.players.get(trade.bId), itemId)
          }
          // Swap atomique confirmé seulement après validation et écriture des deux comptes.
          aClient.send('trade_complete', {
            tradeId: trade.id,
            giveItems: offerA.items,
            giveDelix: offerA.delix,
            receiveItems: offerB.items,
            receiveDelix: offerB.delix,
          })
          bClient.send('trade_complete', {
            tradeId: trade.id,
            giveItems: offerB.items,
            giveDelix: offerB.delix,
            receiveItems: offerA.items,
            receiveDelix: offerA.delix,
          })
          await Promise.all([
            sendAccountSnapshot(aClient, accountAId),
            sendAccountSnapshot(bClient, accountBId),
          ])
        } catch (error) {
          this.playerTrade.delete(trade.aId)
          this.playerTrade.delete(trade.bId)
          console.error('[economy] Échange impossible', error)
          aClient.send('trade_error', { reason: 'settlement_failed' })
          bClient.send('trade_error', { reason: 'settlement_failed' })
        }
        return
      }

      this.emitTradeState(trade)
    })

    this.onMessage('trade_cancel', (client: Client, payload: TradeIdPayload) => {
      if (!payload || typeof payload !== 'object' || typeof payload.tradeId !== 'string') return
      const trade = this.trades.get(payload.tradeId)
      if (!trade || (trade.aId !== client.sessionId && trade.bId !== client.sessionId)) return
      this.cancelTrade(trade.id, 'cancelled')
    })
  }

  async onAuth(_client: Client, options: JoinOptions = {}): Promise<AccountProfile> {
    const account = await resolveSessionFromToken(options.authToken)
    if (!account) {
      throw new Error('AUTH_REQUIRED')
    }
    return account
  }

  onJoin(client: Client, options: JoinOptions = {}, auth?: AccountProfile): void {
    const account = auth
    if (!account) {
      client.leave(4001)
      return
    }

    const player = new PlayerState()
    const defaultColor = PALETTE[this.clients.length % PALETTE.length]
    const defaultName = `Voyageur-${client.sessionId.slice(0, 3)}`

    const prev = activeAccountSessions.get(account.id)
    if (prev && prev.sessionId !== client.sessionId) {
      try {
        prev.client.send('session_replaced', { reason: 'new_login' })
        prev.client.leave(4001)
      } catch {
        // Déjà fermé
      }
    }
    activeAccountSessions.set(account.id, { sessionId: client.sessionId, client })
    this.sessionAccounts.set(client.sessionId, account.id)

    player.nickname = sanitizeNickname(account.nickname ?? options.nickname, defaultName)
    player.color = sanitizeColor(options.color, defaultColor)
    player.avatarId = sanitizeAvatarId(account.avatarId ?? options.avatarId)
    player.outfitId = sanitizeAllowed(account.equipment?.outfitId ?? options.outfitId, ALLOWED_OUTFITS)
    player.weaponId = sanitizeAllowed(account.equipment?.weaponId ?? options.weaponId, ALLOWED_WEAPONS)
    player.accessoryId = sanitizeAllowed(account.equipment?.accessoryId ?? options.accessoryId, ALLOWED_ACCESSORIES)
    player.x = clampFinite(options.x, -WORLD_BOUNDS, WORLD_BOUNDS, 0)
    player.z = clampFinite(options.z, -WORLD_BOUNDS, WORLD_BOUNDS, 2)
    if (typeof options.rotY === 'number' && Number.isFinite(options.rotY)) {
      player.rotY = options.rotY
    }
    player.anim = sanitizeAnim(options.anim)
    player.hp = 100
    player.deaths = 0
    player.kills = 0
    player.alive = true

    if (this.roomName === 'vesper') {
      this.spawnShieldUntil.set(client.sessionId, Date.now() + PVP_SHIELD_MS)
    }

    this.state.players.set(client.sessionId, player)
    // Envoi ponctuel du Top 5, historique chat et solde Delix STRICTEMENT PRIVÉ
    client.send('leaderboard', sharedLeaderboards)
    client.send('chatHistory', this.chatHistory)
    client.send('wallet_update', { delix: account.delix })
    client.send('account_profile', account)
  }

  onLeave(client: Client): void {
    const accountId = this.sessionAccounts.get(client.sessionId)
    if (accountId) {
      this.sessionAccounts.delete(client.sessionId)
      const current = activeAccountSessions.get(accountId)
      if (current && current.sessionId === client.sessionId) {
        activeAccountSessions.delete(accountId)
      }
    }
    this.state.players.delete(client.sessionId)
    this.lastChatAt.delete(client.sessionId)
    this.lastScoreAt.delete(client.sessionId)
    this.lastRewardAt.delete(client.sessionId)
    this.lastAttackAt.delete(client.sessionId)
    this.lastDodgeAt.delete(client.sessionId)
    this.lightCombo.delete(client.sessionId)
    this.dodgeUntil.delete(client.sessionId)
    this.guarding.delete(client.sessionId)
    this.guardStartedAt.delete(client.sessionId)
    this.guardYaw.delete(client.sessionId)
    this.spawnShieldUntil.delete(client.sessionId)
    const activeTradeId = this.playerTrade.get(client.sessionId)
    if (activeTradeId) {
      this.cancelTrade(activeTradeId, 'disconnected')
    }
  }

  onDispose(): void {
    activeRooms.delete(this)
    this.trades.clear()
    this.playerTrade.clear()
  }
}
