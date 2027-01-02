import {
  createHash,
  randomBytes,
  randomUUID,
  scryptSync,
  timingSafeEqual,
} from 'node:crypto'
import express, { type Request, type Response, type Router } from 'express'
import {
  changeWallet,
  createSessionRecord,
  findAccountByEmail,
  findAccountBySessionToken,
  isPersistenceActive,
  addPlayerItem,
  loadAccountById,
  purchaseItem,
  registerAccountRecord,
  removePlayerItem,
  resetVesperAccount,
  revokeSessionRecord,
  savePlayerBestScore,
  savePlayerAppearance,
  savePlayerNickname,
  settlePlayerTrade,
  type ScoreGame,
  type AccountProfile,
  type SessionRecord,
} from '../persistence/database.js'

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/
const PASSWORD_MIN_LEN = 8
const PASSWORD_MAX_LEN = 128
const INITIAL_DELIX = 100
const SESSION_DURATION_MS = 30 * 24 * 60 * 60 * 1000
const DEFAULT_OWNED_ITEMS = ['skin_elf_male', 'skin_mama_self'] as const

const RATE_WINDOW_MS = 5 * 60 * 1000
const RATE_MAX_ATTEMPTS = 20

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

// Stockage mémoire de secours (utilisé uniquement quand DATABASE_URL n'est pas configuré)
interface MemoryAccount extends AccountProfile {
  passwordHash: string
}
interface MemorySession {
  playerId: string
  expiresAtMs: number
}

const memoryAccountsByEmail = new Map<string, MemoryAccount>()
const memoryAccountsById = new Map<string, MemoryAccount>()
const memorySessionsByHash = new Map<string, MemorySession>()
const rateBuckets = new Map<string, { count: number; resetAt: number }>()

function hashSessionToken(rawToken: string): string {
  return createHash('sha256').update(rawToken).digest('hex')
}

export function normalizeEmail(raw: unknown): string | null {
  if (typeof raw !== 'string') return null
  const clean = raw.trim().toLowerCase()
  if (clean.length < 5 || clean.length > 120) return null
  return EMAIL_RE.test(clean) ? clean : null
}

export function validatePassword(raw: unknown): string | null {
  if (typeof raw !== 'string') return null
  if (raw.length < PASSWORD_MIN_LEN || raw.length > PASSWORD_MAX_LEN) return null
  return raw
}

function sanitizeNickname(raw: unknown, email: string): string {
  if (typeof raw === 'string') {
    const clean = raw.trim().slice(0, 20)
    if (clean.length >= 2) return clean
  }
  const localPart = email.split('@')[0] ?? 'Voyageur'
  const clean = localPart.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 20)
  return clean.length >= 2 ? clean : 'Voyageur'
}

function sanitizeAvatarId(raw: unknown): string {
  if (typeof raw === 'string' && ALLOWED_AVATARS.has(raw)) return raw
  return 'elf_male'
}

export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString('hex')
  const derived = scryptSync(password, salt, 64).toString('hex')
  return `scrypt$${salt}$${derived}`
}

export function verifyPassword(password: string, stored: string): boolean {
  const parts = stored.split('$')
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false
  const [, salt, hashHex] = parts
  if (!salt || !hashHex) return false
  try {
    const expected = Buffer.from(hashHex, 'hex')
    const actual = scryptSync(password, salt, expected.length)
    if (expected.length !== actual.length) return false
    return timingSafeEqual(expected, actual)
  } catch {
    return false
  }
}

function extractBearerToken(req: Request): string | null {
  const header = req.headers.authorization
  if (typeof header !== 'string') return null
  const match = /^Bearer\s+(.+)$/i.exec(header.trim())
  if (!match || !match[1]) return null
  return match[1].trim()
}

function checkRateLimit(key: string): boolean {
  const now = Date.now()
  const entry = rateBuckets.get(key)
  if (!entry || now >= entry.resetAt) {
    rateBuckets.set(key, { count: 1, resetAt: now + RATE_WINDOW_MS })
    return true
  }
  if (entry.count >= RATE_MAX_ATTEMPTS) return false
  entry.count += 1
  return true
}

function toPublicAccount(account: MemoryAccount | AccountProfile): AccountProfile {
  return {
    id: account.id,
    email: account.email,
    nickname: account.nickname,
    avatarId: account.avatarId,
    equipment: { ...account.equipment },
    delix: account.delix,
    inventory: account.inventory.map((i) => ({ ...i })),
    bestScores: { ...account.bestScores },
  }
}

function createMemorySession(playerId: string): SessionRecord {
  const token = randomBytes(32).toString('base64url')
  const expiresAtMs = Date.now() + SESSION_DURATION_MS
  memorySessionsByHash.set(hashSessionToken(token), { playerId, expiresAtMs })
  return { token, expiresAt: new Date(expiresAtMs).toISOString() }
}

export function resetMemoryAuthForTests(): void {
  memoryAccountsByEmail.clear()
  memoryAccountsById.clear()
  memorySessionsByHash.clear()
  rateBuckets.clear()
}

export async function registerAccount(input: {
  email: unknown
  password: unknown
  nickname?: unknown
  avatarId?: unknown
}): Promise<
  | { ok: true; token: string; expiresAt: string; account: AccountProfile; persistent: boolean }
  | { ok: false; status: number; code: string; message: string }
> {
  const email = normalizeEmail(input.email)
  if (!email) {
    return { ok: false, status: 400, code: 'INVALID_EMAIL', message: 'Adresse e-mail invalide.' }
  }
  const password = validatePassword(input.password)
  if (!password) {
    return {
      ok: false,
      status: 400,
      code: 'INVALID_PASSWORD',
      message: 'Le mot de passe doit contenir entre 8 et 128 caractères.',
    }
  }
  const nickname = sanitizeNickname(input.nickname, email)
  const avatarId = sanitizeAvatarId(input.avatarId)
  const passwordHash = hashPassword(password)

  if (isPersistenceActive()) {
    try {
      const { account, session } = await registerAccountRecord(
        email,
        passwordHash,
        nickname,
        avatarId,
        INITIAL_DELIX,
      )
      return {
        ok: true,
        token: session.token,
        expiresAt: session.expiresAt,
        account,
        persistent: true,
      }
    } catch (error) {
      if (error instanceof Error && error.message === 'EMAIL_TAKEN') {
        return {
          ok: false,
          status: 409,
          code: 'EMAIL_TAKEN',
          message: 'Un compte utilise déjà cette adresse e-mail.',
        }
      }
      throw error
    }
  }

  // Fallback mémoire (dev local sans DATABASE_URL)
  if (memoryAccountsByEmail.has(email)) {
    return {
      ok: false,
      status: 409,
      code: 'EMAIL_TAKEN',
      message: 'Un compte utilise déjà cette adresse e-mail.',
    }
  }
  const id = randomUUID()
  const mem: MemoryAccount = {
    id,
    email,
    passwordHash,
    nickname,
    avatarId,
    equipment: {},
    delix: INITIAL_DELIX,
    inventory: DEFAULT_OWNED_ITEMS.map((itemId) => ({ itemId, quantity: 1 })),
    bestScores: {},
  }
  memoryAccountsByEmail.set(email, mem)
  memoryAccountsById.set(id, mem)
  const session = createMemorySession(id)
  return {
    ok: true,
    token: session.token,
    expiresAt: session.expiresAt,
    account: toPublicAccount(mem),
    persistent: false,
  }
}

export async function loginAccount(input: {
  email: unknown
  password: unknown
}): Promise<
  | { ok: true; token: string; expiresAt: string; account: AccountProfile; persistent: boolean }
  | { ok: false; status: number; code: string; message: string }
> {
  const email = normalizeEmail(input.email)
  const password = typeof input.password === 'string' ? input.password : null
  if (!email || !password) {
    return {
      ok: false,
      status: 401,
      code: 'INVALID_CREDENTIALS',
      message: 'E-mail ou mot de passe incorrect.',
    }
  }

  if (isPersistenceActive()) {
    const found = await findAccountByEmail(email)
    if (!found || !verifyPassword(password, found.passwordHash)) {
      return {
        ok: false,
        status: 401,
        code: 'INVALID_CREDENTIALS',
        message: 'E-mail ou mot de passe incorrect.',
      }
    }
    const session = await createSessionRecord(found.id)
    return {
      ok: true,
      token: session.token,
      expiresAt: session.expiresAt,
      account: toPublicAccount(found),
      persistent: true,
    }
  }

  const mem = memoryAccountsByEmail.get(email)
  if (!mem || !verifyPassword(password, mem.passwordHash)) {
    return {
      ok: false,
      status: 401,
      code: 'INVALID_CREDENTIALS',
      message: 'E-mail ou mot de passe incorrect.',
    }
  }
  const session = createMemorySession(mem.id)
  return {
    ok: true,
    token: session.token,
    expiresAt: session.expiresAt,
    account: toPublicAccount(mem),
    persistent: false,
  }
}

export async function resolveSessionFromToken(token: unknown): Promise<AccountProfile | null> {
  if (typeof token !== 'string' || token.length < 16 || token.length > 256) return null
  if (isPersistenceActive()) {
    return findAccountBySessionToken(token)
  }
  const hash = hashSessionToken(token)
  const sess = memorySessionsByHash.get(hash)
  if (!sess) return null
  if (Date.now() >= sess.expiresAtMs) {
    memorySessionsByHash.delete(hash)
    return null
  }
  const mem = memoryAccountsById.get(sess.playerId)
  return mem ? toPublicAccount(mem) : null
}

export async function revokeSession(token: string): Promise<void> {
  if (!token) return
  if (isPersistenceActive()) {
    await revokeSessionRecord(token)
    return
  }
  memorySessionsByHash.delete(hashSessionToken(token))
}

export async function persistAccountAppearance(
  playerId: string,
  avatarId: string,
  equipment: Record<string, string>,
): Promise<void> {
  if (isPersistenceActive()) {
    await savePlayerAppearance(playerId, avatarId, equipment)
    return
  }
  const mem = memoryAccountsById.get(playerId)
  if (mem) {
    const skinId = avatarId === 'mama_self' ? 'skin_mama_self' : `skin_${avatarId}`
    const equippedIds = [skinId, ...Object.values(equipment).filter(Boolean)]
    if (equippedIds.some((itemId) => !mem.inventory.some((entry) => entry.itemId === itemId))) {
      throw new Error('Article équipé non possédé')
    }
    mem.avatarId = avatarId
    mem.equipment = { ...equipment }
  }
}

export async function persistAccountNickname(playerId: string, nickname: string): Promise<void> {
  if (isPersistenceActive()) {
    await savePlayerNickname(playerId, nickname)
    return
  }
  const mem = memoryAccountsById.get(playerId)
  if (mem) {
    mem.nickname = nickname
  }
}

export async function grantAccountDelix(playerId: string, amount: number, reason: string): Promise<number> {
  if (!Number.isSafeInteger(amount) || amount <= 0) {
    throw new Error('Montant de Delix invalide')
  }
  if (isPersistenceActive()) {
    return changeWallet(playerId, amount, reason)
  }
  const account = memoryAccountsById.get(playerId)
  if (!account) throw new Error('Profil absent')
  account.delix += amount
  return account.delix
}

export async function resetAccountAfterVesperWipe(
  playerId: string,
  starterDelix: number,
): Promise<{ newBalance: number; droppedBalance: number }> {
  if (!Number.isSafeInteger(starterDelix) || starterDelix < 0) {
    throw new Error('Montant de Delix invalide')
  }
  if (isPersistenceActive()) {
    return resetVesperAccount(playerId, starterDelix)
  }
  const account = memoryAccountsById.get(playerId)
  if (!account) throw new Error('Profil absent')
  const droppedBalance = account.delix
  account.delix = starterDelix
  account.inventory = account.inventory.filter((item) => item.itemId.startsWith('skin_'))
  account.equipment = {}
  return { newBalance: account.delix, droppedBalance }
}

export async function purchaseAccountItem(
  playerId: string,
  itemId: string,
  price: number,
): Promise<number> {
  if (!Number.isSafeInteger(price) || price < 0) throw new Error('Prix invalide')
  if (isPersistenceActive()) return purchaseItem(playerId, itemId, price)
  const account = memoryAccountsById.get(playerId)
  if (!account) throw new Error('Profil absent')
  if (account.inventory.some((item) => item.itemId === itemId)) return account.delix
  if (account.delix < price) throw new Error('Solde insuffisant')
  account.delix -= price
  account.inventory.push({ itemId, quantity: 1 })
  return account.delix
}

export async function removeAccountItem(playerId: string, itemId: string): Promise<boolean> {
  if (isPersistenceActive()) return removePlayerItem(playerId, itemId)
  const account = memoryAccountsById.get(playerId)
  if (!account) throw new Error('Profil absent')
  const index = account.inventory.findIndex((item) => item.itemId === itemId && item.quantity > 0)
  if (index < 0) return false
  const entry = account.inventory[index]
  if (!entry) return false
  if (entry.quantity > 1) entry.quantity -= 1
  else {
    account.inventory.splice(index, 1)
    if (itemId.startsWith('skin_') && account.avatarId === itemId.slice('skin_'.length)) {
      account.avatarId = 'elf_male'
    }
    for (const [slot, equippedId] of Object.entries(account.equipment)) {
      if (equippedId === itemId) account.equipment[slot] = ''
    }
  }
  return true
}

export async function addAccountItem(playerId: string, itemId: string): Promise<boolean> {
  if (isPersistenceActive()) return addPlayerItem(playerId, itemId)
  const account = memoryAccountsById.get(playerId)
  if (!account) throw new Error('Profil absent')
  const existing = account.inventory.find((item) => item.itemId === itemId)
  if (existing) existing.quantity += 1
  else account.inventory.push({ itemId, quantity: 1 })
  return true
}

export async function settleAccountTrade(
  playerAId: string,
  playerBId: string,
  itemsA: string[],
  delixA: number,
  itemsB: string[],
  delixB: number,
): Promise<{ balanceA: number; balanceB: number }> {
  if (isPersistenceActive()) {
    return settlePlayerTrade(playerAId, playerBId, itemsA, delixA, itemsB, delixB)
  }
  const accountA = memoryAccountsById.get(playerAId)
  const accountB = memoryAccountsById.get(playerBId)
  if (!accountA || !accountB || playerAId === playerBId) throw new Error('Profil absent')
  if (accountA.delix < delixA || accountB.delix < delixB) throw new Error('Solde insuffisant')
  for (const [account, items] of [[accountA, itemsA], [accountB, itemsB]] as const) {
    const unique = new Set(items)
    if (unique.size !== items.length || items.some((id) => !account.inventory.some((item) => item.itemId === id))) {
      throw new Error('Article non possédé')
    }
  }
  const transferItem = (from: MemoryAccount, to: MemoryAccount, itemId: string): void => {
    const index = from.inventory.findIndex((item) => item.itemId === itemId)
    const entry = from.inventory[index]
    if (!entry) throw new Error('Article non possédé')
    if (entry.quantity > 1) entry.quantity -= 1
    else {
      from.inventory.splice(index, 1)
      if (itemId.startsWith('skin_') && from.avatarId === itemId.slice('skin_'.length)) {
        from.avatarId = 'elf_male'
      }
      for (const [slot, equippedId] of Object.entries(from.equipment)) {
        if (equippedId === itemId) from.equipment[slot] = ''
      }
    }
    const received = to.inventory.find((item) => item.itemId === itemId)
    if (received) received.quantity += 1
    else to.inventory.push({ itemId, quantity: 1 })
  }
  for (const itemId of itemsA.filter((itemId) => !itemsB.includes(itemId))) {
    transferItem(accountA, accountB, itemId)
  }
  for (const itemId of itemsB.filter((itemId) => !itemsA.includes(itemId))) {
    transferItem(accountB, accountA, itemId)
  }
  accountA.delix = accountA.delix - delixA + delixB
  accountB.delix = accountB.delix - delixB + delixA
  return { balanceA: accountA.delix, balanceB: accountB.delix }
}

export async function persistAccountBestScore(
  playerId: string,
  game: ScoreGame,
  value: number,
): Promise<void> {
  if (isPersistenceActive()) {
    await savePlayerBestScore(playerId, game, value)
    return
  }
  const account = memoryAccountsById.get(playerId)
  if (!account) throw new Error('Profil absent')
  const previous = account.bestScores[game]
  if (previous === undefined || (game === 'collecte' ? value < previous : value > previous)) {
    account.bestScores[game] = value
  }
}

export async function loadAccountSnapshot(playerId: string): Promise<AccountProfile | null> {
  if (isPersistenceActive()) return loadAccountById(playerId)
  const account = memoryAccountsById.get(playerId)
  return account ? toPublicAccount(account) : null
}

export function createAuthRouter(): Router {
  const router = express.Router()

  router.post('/register', async (req: Request, res: Response) => {
    const ip = req.ip ?? 'unknown'
    if (!checkRateLimit(`reg:${ip}`)) {
      res.status(429).json({ code: 'RATE_LIMITED', message: 'Trop de tentatives. Réessaie dans quelques minutes.' })
      return
    }
    try {
      const body = (req.body ?? {}) as Record<string, unknown>
      const result = await registerAccount({
        email: body.email,
        password: body.password,
        nickname: body.nickname,
        avatarId: body.avatarId,
      })
      if (!result.ok) {
        res.status(result.status).json({ code: result.code, message: result.message })
        return
      }
      res.status(201).json({
        token: result.token,
        expiresAt: result.expiresAt,
        account: result.account,
        persistent: result.persistent,
      })
    } catch (error) {
      console.error('[auth] Erreur register', error)
      res.status(500).json({ code: 'SERVER_ERROR', message: 'Erreur serveur lors de la création du compte.' })
    }
  })

  router.post('/login', async (req: Request, res: Response) => {
    const ip = req.ip ?? 'unknown'
    if (!checkRateLimit(`login:${ip}`)) {
      res.status(429).json({ code: 'RATE_LIMITED', message: 'Trop de tentatives. Réessaie dans quelques minutes.' })
      return
    }
    try {
      const body = (req.body ?? {}) as Record<string, unknown>
      const result = await loginAccount({ email: body.email, password: body.password })
      if (!result.ok) {
        res.status(result.status).json({ code: result.code, message: result.message })
        return
      }
      res.json({
        token: result.token,
        expiresAt: result.expiresAt,
        account: result.account,
        persistent: result.persistent,
      })
    } catch (error) {
      console.error('[auth] Erreur login', error)
      res.status(500).json({ code: 'SERVER_ERROR', message: 'Erreur serveur lors de la connexion.' })
    }
  })

  router.get('/me', async (req: Request, res: Response) => {
    const token = extractBearerToken(req)
    if (!token) {
      res.status(401).json({ code: 'UNAUTHORIZED', message: 'Session manquante.' })
      return
    }
    try {
      const account = await resolveSessionFromToken(token)
      if (!account) {
        res.status(401).json({ code: 'UNAUTHORIZED', message: 'Session expirée ou invalide.' })
        return
      }
      res.json({ account, persistent: isPersistenceActive() })
    } catch (error) {
      console.error('[auth] Erreur /me', error)
      res.status(500).json({ code: 'SERVER_ERROR', message: 'Erreur serveur.' })
    }
  })

  router.post('/logout', async (req: Request, res: Response) => {
    const token = extractBearerToken(req)
    if (token) {
      try {
        await revokeSession(token)
      } catch (error) {
        console.error('[auth] Erreur logout', error)
      }
    }
    res.json({ ok: true })
  })

  return router
}
