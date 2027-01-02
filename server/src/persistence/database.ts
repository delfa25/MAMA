import { createHash, randomBytes, randomUUID } from 'node:crypto'
import { Pool, type PoolClient } from 'pg'

export type ScoreGame = 'collecte' | 'tir'
export interface StoredScore {
  nickname: string
  value: number
  updatedAt: number
}
export type StoredLeaderboards = Record<ScoreGame, StoredScore[]>

export interface PlayerProfile {
  id: string
  nickname: string
  avatarId: string
  equipment: Record<string, string>
  delix: number
  inventory: { itemId: string; quantity: number }[]
  bestScores: Partial<Record<ScoreGame, number>>
}

export interface AccountProfile extends PlayerProfile {
  email: string
}

export interface StoredAccountWithHash extends AccountProfile {
  passwordHash: string
}

export interface SessionRecord {
  token: string
  expiresAt: string
}

const SESSION_DURATION_MS = 30 * 24 * 60 * 60 * 1000 // 30 jours
const DEFAULT_OWNED_ITEMS = ['skin_elf_male', 'skin_mama_self'] as const

let pool: Pool | null = null

const INITIAL_SCHEMA = `
  CREATE TABLE IF NOT EXISTS players (
    id uuid PRIMARY KEY,
    nickname text NOT NULL,
    avatar_id text NOT NULL DEFAULT 'elf_male',
    equipment jsonb NOT NULL DEFAULT '{}',
    delix_balance integer NOT NULL DEFAULT 0 CHECK (delix_balance >= 0),
    created_at timestamptz NOT NULL DEFAULT now(),
    last_seen_at timestamptz NOT NULL DEFAULT now()
  );
  ALTER TABLE players ADD COLUMN IF NOT EXISTS email text;
  ALTER TABLE players ADD COLUMN IF NOT EXISTS password_hash text;
  CREATE UNIQUE INDEX IF NOT EXISTS players_email_unique_idx
    ON players (lower(email)) WHERE email IS NOT NULL;
  CREATE TABLE IF NOT EXISTS auth_sessions (
    token_hash text PRIMARY KEY,
    player_id uuid NOT NULL REFERENCES players(id) ON DELETE CASCADE,
    created_at timestamptz NOT NULL DEFAULT now(),
    expires_at timestamptz NOT NULL
  );
  CREATE INDEX IF NOT EXISTS auth_sessions_player_idx ON auth_sessions (player_id);
  CREATE TABLE IF NOT EXISTS inventory_items (
    player_id uuid NOT NULL REFERENCES players(id) ON DELETE CASCADE,
    catalog_item_id text NOT NULL,
    quantity integer NOT NULL CHECK (quantity > 0),
    acquired_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (player_id, catalog_item_id)
  );
  CREATE TABLE IF NOT EXISTS wallet_ledger (
    id uuid PRIMARY KEY,
    player_id uuid NOT NULL REFERENCES players(id),
    amount integer NOT NULL,
    reason text NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now()
  );
  CREATE TABLE IF NOT EXISTS scores (
    id uuid PRIMARY KEY,
    player_id uuid REFERENCES players(id),
    game_id text NOT NULL,
    value double precision NOT NULL,
    played_at timestamptz NOT NULL DEFAULT now()
  );
  ALTER TABLE scores ADD COLUMN IF NOT EXISTS nickname text;
  CREATE TABLE IF NOT EXISTS leaderboard_entries (
    game_id text NOT NULL,
    nickname_key text NOT NULL,
    nickname text NOT NULL,
    value double precision NOT NULL,
    updated_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (game_id, nickname_key)
  );
  CREATE TABLE IF NOT EXISTS player_best_scores (
    player_id uuid NOT NULL REFERENCES players(id) ON DELETE CASCADE,
    game_id text NOT NULL CHECK (game_id IN ('collecte', 'tir')),
    value double precision NOT NULL,
    updated_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (player_id, game_id)
  );
`

function hashSessionToken(rawToken: string): string {
  return createHash('sha256').update(rawToken).digest('hex')
}

export function isPersistenceActive(): boolean {
  return pool !== null
}

export async function initializePersistence(): Promise<boolean> {
  const connectionString = process.env.DATABASE_URL?.trim()
  if (!connectionString) return false
  const candidate = new Pool({ connectionString })
  try {
    await candidate.query(INITIAL_SCHEMA)
    pool = candidate
    return true
  } catch (error) {
    await candidate.end()
    throw error
  }
}

export async function closePersistence(): Promise<void> {
  const current = pool
  pool = null
  if (current) await current.end()
}

export async function loadLeaderboards(): Promise<StoredLeaderboards> {
  const result: StoredLeaderboards = { collecte: [], tir: [] }
  if (!pool) return result
  for (const game of ['collecte', 'tir'] as const) {
    const direction = game === 'collecte' ? 'ASC' : 'DESC'
    const rows = await pool.query<{ nickname: string; value: number; updated_at: Date }>(
      `SELECT nickname, value, updated_at FROM leaderboard_entries
       WHERE game_id = $1 ORDER BY value ${direction}, updated_at ASC LIMIT 5`,
      [game],
    )
    result[game] = rows.rows.map((row) => ({
      nickname: row.nickname, value: row.value, updatedAt: row.updated_at.getTime(),
    }))
  }
  return result
}

export async function saveBestScore(game: ScoreGame, nickname: string, value: number): Promise<void> {
  if (!pool) return
  await transaction(async (client) => {
    const result = await client.query(
      `INSERT INTO leaderboard_entries (game_id, nickname_key, nickname, value)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (game_id, nickname_key) DO UPDATE SET
         nickname = EXCLUDED.nickname,
         value = EXCLUDED.value,
         updated_at = now()
       WHERE (EXCLUDED.game_id = 'collecte' AND EXCLUDED.value < leaderboard_entries.value)
          OR (EXCLUDED.game_id = 'tir' AND EXCLUDED.value > leaderboard_entries.value)`,
      [game, nickname.toLowerCase(), nickname, value],
    )
    if (result.rowCount) {
      await client.query(
        'INSERT INTO scores (id, game_id, value, nickname) VALUES ($1, $2, $3, $4)',
        [randomUUID(), game, value, nickname],
      )
    }
  })
}

async function transaction<T>(work: (client: PoolClient) => Promise<T>): Promise<T> {
  if (!pool) throw new Error('PostgreSQL non configuré')
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    const result = await work(client)
    await client.query('COMMIT')
    return result
  } catch (error) {
    await client.query('ROLLBACK')
    throw error
  } finally {
    client.release()
  }
}

export async function createPlayerProfile(nickname: string, avatarId: string): Promise<string> {
  if (!pool) throw new Error('PostgreSQL non configuré')
  const id = randomUUID()
  await pool.query('INSERT INTO players (id, nickname, avatar_id) VALUES ($1, $2, $3)', [id, nickname, avatarId])
  return id
}

export async function loadPlayerProfile(id: string): Promise<PlayerProfile | null> {
  if (!pool) return null
  const player = await pool.query<{
    id: string; nickname: string; avatar_id: string; equipment: Record<string, string>; delix_balance: number
  }>('SELECT id, nickname, avatar_id, equipment, delix_balance FROM players WHERE id = $1', [id])
  const row = player.rows[0]
  if (!row) return null
  const items = await pool.query<{ catalog_item_id: string; quantity: number }>(
    'SELECT catalog_item_id, quantity FROM inventory_items WHERE player_id = $1 ORDER BY catalog_item_id', [id],
  )
  const bestScores = await loadPlayerBestScores(id)
  return {
    id: row.id, nickname: row.nickname, avatarId: row.avatar_id, equipment: row.equipment,
    delix: row.delix_balance,
    inventory: items.rows.map((item) => ({ itemId: item.catalog_item_id, quantity: item.quantity })),
    bestScores,
  }
}

async function loadPlayerBestScores(playerId: string): Promise<Partial<Record<ScoreGame, number>>> {
  if (!pool) return {}
  const result = await pool.query<{ game_id: ScoreGame; value: number }>(
    'SELECT game_id, value FROM player_best_scores WHERE player_id = $1',
    [playerId],
  )
  const scores: Partial<Record<ScoreGame, number>> = {}
  for (const row of result.rows) scores[row.game_id] = row.value
  return scores
}

export async function loadAccountById(id: string): Promise<AccountProfile | null> {
  if (!pool) return null
  const result = await pool.query<{
    id: string
    email: string
    nickname: string
    avatar_id: string
    equipment: Record<string, string>
    delix_balance: number
  }>(
    `SELECT id, email, nickname, avatar_id, equipment, delix_balance
     FROM players WHERE id = $1 AND email IS NOT NULL`,
    [id],
  )
  const row = result.rows[0]
  if (!row) return null
  const [items, bestScores] = await Promise.all([
    pool.query<{ catalog_item_id: string; quantity: number }>(
      'SELECT catalog_item_id, quantity FROM inventory_items WHERE player_id = $1 ORDER BY catalog_item_id',
      [id],
    ),
    loadPlayerBestScores(id),
  ])
  return {
    id: row.id,
    email: row.email,
    nickname: row.nickname,
    avatarId: row.avatar_id,
    equipment: row.equipment ?? {},
    delix: row.delix_balance,
    inventory: items.rows.map((item) => ({ itemId: item.catalog_item_id, quantity: item.quantity })),
    bestScores,
  }
}

export async function registerAccountRecord(
  email: string,
  passwordHash: string,
  nickname: string,
  avatarId: string,
  initialDelix = 100,
): Promise<{ account: AccountProfile; session: SessionRecord }> {
  const safeDelix = Math.max(0, Math.floor(initialDelix))
  return transaction(async (client) => {
    const existing = await client.query<{ id: string }>(
      'SELECT id FROM players WHERE lower(email) = lower($1) LIMIT 1',
      [email],
    )
    if (existing.rows[0]) {
      const err = new Error('EMAIL_TAKEN')
      throw err
    }

    const id = randomUUID()
    await client.query(
      `INSERT INTO players (id, email, password_hash, nickname, avatar_id, delix_balance)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [id, email, passwordHash, nickname, avatarId, safeDelix],
    )

    for (const itemId of DEFAULT_OWNED_ITEMS) {
      await client.query(
        'INSERT INTO inventory_items (player_id, catalog_item_id, quantity) VALUES ($1, $2, 1)',
        [id, itemId],
      )
    }

    if (safeDelix > 0) {
      await client.query(
        'INSERT INTO wallet_ledger (id, player_id, amount, reason) VALUES ($1, $2, $3, $4)',
        [randomUUID(), id, safeDelix, 'welcome_bonus'],
      )
    }

    const token = randomBytes(32).toString('base64url')
    const expiresAt = new Date(Date.now() + SESSION_DURATION_MS)
    await client.query(
      'INSERT INTO auth_sessions (token_hash, player_id, expires_at) VALUES ($1, $2, $3)',
      [hashSessionToken(token), id, expiresAt.toISOString()],
    )

    return {
      account: {
        id,
        email,
        nickname,
        avatarId,
        equipment: {},
        delix: safeDelix,
        inventory: DEFAULT_OWNED_ITEMS.map((itemId) => ({ itemId, quantity: 1 })),
        bestScores: {},
      },
      session: { token, expiresAt: expiresAt.toISOString() },
    }
  })
}

export async function findAccountByEmail(email: string): Promise<StoredAccountWithHash | null> {
  if (!pool) return null
  const player = await pool.query<{
    id: string
    email: string
    password_hash: string
    nickname: string
    avatar_id: string
    equipment: Record<string, string>
    delix_balance: number
  }>(
    `SELECT id, email, password_hash, nickname, avatar_id, equipment, delix_balance
     FROM players WHERE lower(email) = lower($1) AND password_hash IS NOT NULL LIMIT 1`,
    [email],
  )
  const row = player.rows[0]
  if (!row) return null
  const items = await pool.query<{ catalog_item_id: string; quantity: number }>(
    'SELECT catalog_item_id, quantity FROM inventory_items WHERE player_id = $1 ORDER BY catalog_item_id',
    [row.id],
  )
  return {
    id: row.id,
    email: row.email,
    passwordHash: row.password_hash,
    nickname: row.nickname,
    avatarId: row.avatar_id,
    equipment: row.equipment ?? {},
    delix: row.delix_balance,
    inventory: items.rows.map((item) => ({ itemId: item.catalog_item_id, quantity: item.quantity })),
    bestScores: await loadPlayerBestScores(row.id),
  }
}

export async function createSessionRecord(playerId: string): Promise<SessionRecord> {
  if (!pool) throw new Error('PostgreSQL non configuré')
  const token = randomBytes(32).toString('base64url')
  const expiresAt = new Date(Date.now() + SESSION_DURATION_MS)
  await pool.query(
    'INSERT INTO auth_sessions (token_hash, player_id, expires_at) VALUES ($1, $2, $3)',
    [hashSessionToken(token), playerId, expiresAt.toISOString()],
  )
  return { token, expiresAt: expiresAt.toISOString() }
}

export async function findAccountBySessionToken(token: string): Promise<AccountProfile | null> {
  if (!pool || !token) return null
  const result = await pool.query<{
    id: string
    email: string
    nickname: string
    avatar_id: string
    equipment: Record<string, string>
    delix_balance: number
  }>(
    `SELECT p.id, p.email, p.nickname, p.avatar_id, p.equipment, p.delix_balance
     FROM auth_sessions s
     INNER JOIN players p ON p.id = s.player_id
     WHERE s.token_hash = $1 AND s.expires_at > now() AND p.email IS NOT NULL
     LIMIT 1`,
    [hashSessionToken(token)],
  )
  const row = result.rows[0]
  if (!row) return null
  const [items, bestScores] = await Promise.all([
    pool.query<{ catalog_item_id: string; quantity: number }>(
      'SELECT catalog_item_id, quantity FROM inventory_items WHERE player_id = $1 ORDER BY catalog_item_id',
      [row.id],
    ),
    loadPlayerBestScores(row.id),
  ])
  return {
    id: row.id,
    email: row.email,
    nickname: row.nickname,
    avatarId: row.avatar_id,
    equipment: row.equipment ?? {},
    delix: row.delix_balance,
    inventory: items.rows.map((item) => ({ itemId: item.catalog_item_id, quantity: item.quantity })),
    bestScores,
  }
}

export async function revokeSessionRecord(token: string): Promise<void> {
  if (!pool || !token) return
  await pool.query('DELETE FROM auth_sessions WHERE token_hash = $1', [hashSessionToken(token)])
}

export async function savePlayerAppearance(
  playerId: string, avatarId: string, equipment: Record<string, string>,
): Promise<void> {
  if (!pool) throw new Error('PostgreSQL non configuré')
  const skinId = avatarId === 'mama_self' ? 'skin_mama_self' : `skin_${avatarId}`
  const equippedIds = [skinId, ...Object.values(equipment).filter(Boolean)]
  await transaction(async (client) => {
    const owned = await client.query<{ catalog_item_id: string }>(
      `SELECT catalog_item_id FROM inventory_items
       WHERE player_id = $1 AND catalog_item_id = ANY($2::text[]) FOR UPDATE`,
      [playerId, equippedIds],
    )
    if (owned.rowCount !== new Set(equippedIds).size) throw new Error('Article équipé non possédé')
    const result = await client.query(
      'UPDATE players SET avatar_id = $2, equipment = $3::jsonb, last_seen_at = now() WHERE id = $1',
      [playerId, avatarId, JSON.stringify(equipment)],
    )
    if (!result.rowCount) throw new Error('Profil absent')
  })
}

export async function savePlayerNickname(playerId: string, nickname: string): Promise<void> {
  if (!pool) return
  await pool.query(
    'UPDATE players SET nickname = $2, last_seen_at = now() WHERE id = $1',
    [playerId, nickname],
  )
}

export async function changeWallet(playerId: string, amount: number, reason: string): Promise<number> {
  if (!Number.isSafeInteger(amount) || amount === 0) throw new Error('Montant invalide')
  return transaction(async (client) => {
    const result = await client.query<{ delix_balance: number }>(
      `UPDATE players SET delix_balance = delix_balance + $2
       WHERE id = $1 AND delix_balance + $2 >= 0 RETURNING delix_balance`, [playerId, amount],
    )
    if (!result.rows[0]) throw new Error('Profil absent ou solde insuffisant')
    await client.query('INSERT INTO wallet_ledger (id, player_id, amount, reason) VALUES ($1, $2, $3, $4)',
      [randomUUID(), playerId, amount, reason])
    return result.rows[0].delix_balance
  })
}

export async function savePlayerBestScore(
  playerId: string,
  game: ScoreGame,
  value: number,
): Promise<void> {
  if (!pool) throw new Error('PostgreSQL non configuré')
  if (!Number.isFinite(value) || value <= 0) throw new Error('Score invalide')
  await pool.query(
    `INSERT INTO player_best_scores (player_id, game_id, value)
     VALUES ($1, $2, $3)
     ON CONFLICT (player_id, game_id) DO UPDATE SET
       value = EXCLUDED.value, updated_at = now()
     WHERE ($2 = 'collecte' AND EXCLUDED.value < player_best_scores.value)
        OR ($2 = 'tir' AND EXCLUDED.value > player_best_scores.value)`,
    [playerId, game, value],
  )
}

export async function resetVesperAccount(
  playerId: string,
  starterDelix: number,
): Promise<{ newBalance: number; droppedBalance: number }> {
  if (!Number.isSafeInteger(starterDelix) || starterDelix < 0) throw new Error('Montant invalide')
  return transaction(async (client) => {
    const current = await client.query<{ delix_balance: number }>(
      'SELECT delix_balance FROM players WHERE id = $1 FOR UPDATE',
      [playerId],
    )
    if (!current.rows[0]) throw new Error('Profil absent')

    await client.query(
      "DELETE FROM inventory_items WHERE player_id = $1 AND left(catalog_item_id, 5) <> 'skin_'",
      [playerId],
    )
    await client.query(
      "UPDATE players SET delix_balance = $2, equipment = '{}'::jsonb WHERE id = $1",
      [playerId, starterDelix],
    )
    const delta = starterDelix - current.rows[0].delix_balance
    if (delta !== 0) {
      await client.query(
        'INSERT INTO wallet_ledger (id, player_id, amount, reason) VALUES ($1, $2, $3, $4)',
        [randomUUID(), playerId, delta, 'vesper_wipe'],
      )
    }
    return { newBalance: starterDelix, droppedBalance: current.rows[0].delix_balance }
  })
}

export async function purchaseItem(playerId: string, itemId: string, price: number): Promise<number> {
  if (!Number.isSafeInteger(price) || price < 0) throw new Error('Prix invalide')
  return transaction(async (client) => {
    const player = await client.query<{ delix_balance: number }>(
      'SELECT delix_balance FROM players WHERE id = $1 FOR UPDATE',
      [playerId],
    )
    if (!player.rows[0]) throw new Error('Profil absent')
    const existing = await client.query(
      'SELECT 1 FROM inventory_items WHERE player_id = $1 AND catalog_item_id = $2',
      [playerId, itemId],
    )
    if (existing.rowCount) return player.rows[0].delix_balance

    const result = await client.query<{ delix_balance: number }>(
      `UPDATE players SET delix_balance = delix_balance - $2
       WHERE id = $1 AND delix_balance >= $2 RETURNING delix_balance`, [playerId, price],
    )
    if (!result.rows[0]) throw new Error('Profil absent ou solde insuffisant')
    await client.query(
      `INSERT INTO inventory_items (player_id, catalog_item_id, quantity) VALUES ($1, $2, 1)
       ON CONFLICT (player_id, catalog_item_id) DO NOTHING`,
      [playerId, itemId],
    )
    if (price > 0) {
      await client.query('INSERT INTO wallet_ledger (id, player_id, amount, reason) VALUES ($1, $2, $3, $4)',
        [randomUUID(), playerId, -price, 'shop_buy'])
    }
    return result.rows[0].delix_balance
  })
}

export async function removePlayerItem(playerId: string, itemId: string): Promise<boolean> {
  if (!pool) throw new Error('PostgreSQL non configuré')
  return transaction(async (client) => {
    const result = await client.query<{ quantity: number }>(
      'SELECT quantity FROM inventory_items WHERE player_id = $1 AND catalog_item_id = $2 FOR UPDATE',
      [playerId, itemId],
    )
    const quantity = result.rows[0]?.quantity
    if (!quantity) return false
    if (quantity > 1) {
      await client.query(
        'UPDATE inventory_items SET quantity = quantity - 1 WHERE player_id = $1 AND catalog_item_id = $2',
        [playerId, itemId],
      )
    } else {
      await client.query(
        'DELETE FROM inventory_items WHERE player_id = $1 AND catalog_item_id = $2',
        [playerId, itemId],
      )
      await clearEquippedItem(client, playerId, itemId)
    }
    return true
  })
}

async function clearEquippedItem(client: PoolClient, playerId: string, itemId: string): Promise<void> {
  if (itemId.startsWith('skin_')) {
    await client.query(
      `UPDATE players SET avatar_id = CASE WHEN avatar_id = $2 THEN 'elf_male' ELSE avatar_id END
       WHERE id = $1`,
      [playerId, itemId.slice('skin_'.length)],
    )
    return
  }
  await client.query(
    `UPDATE players SET equipment =
       equipment
         - CASE WHEN equipment->>'outfitId' = $2 THEN 'outfitId' ELSE '' END
         - CASE WHEN equipment->>'weaponId' = $2 THEN 'weaponId' ELSE '' END
         - CASE WHEN equipment->>'accessoryId' = $2 THEN 'accessoryId' ELSE '' END
     WHERE id = $1`,
    [playerId, itemId],
  )
}

export async function addPlayerItem(playerId: string, itemId: string): Promise<boolean> {
  if (!pool) throw new Error('PostgreSQL non configuré')
  const result = await pool.query(
    `INSERT INTO inventory_items (player_id, catalog_item_id, quantity)
     SELECT id, $2, 1 FROM players WHERE id = $1
     ON CONFLICT (player_id, catalog_item_id)
     DO UPDATE SET quantity = inventory_items.quantity + 1`,
    [playerId, itemId],
  )
  return Boolean(result.rowCount)
}

export async function settlePlayerTrade(
  playerAId: string,
  playerBId: string,
  itemsA: string[],
  delixA: number,
  itemsB: string[],
  delixB: number,
): Promise<{ balanceA: number; balanceB: number }> {
  if (playerAId === playerBId) throw new Error('Échange invalide')
  for (const value of [delixA, delixB]) {
    if (!Number.isSafeInteger(value) || value < 0) throw new Error('Montant de Delix invalide')
  }
  return transaction(async (client) => {
    const ids = [playerAId, playerBId].sort()
    const players = await client.query<{ id: string; delix_balance: number }>(
      'SELECT id, delix_balance FROM players WHERE id = ANY($1::uuid[]) ORDER BY id FOR UPDATE',
      [ids],
    )
    if (players.rowCount !== 2) throw new Error('Profil absent')
    const balances = new Map(players.rows.map((row) => [row.id, row.delix_balance]))
    if ((balances.get(playerAId) ?? 0) < delixA || (balances.get(playerBId) ?? 0) < delixB) {
      throw new Error('Solde insuffisant')
    }

    for (const [playerId, items] of [[playerAId, itemsA], [playerBId, itemsB]] as const) {
      const uniqueItems = [...new Set(items)]
      if (uniqueItems.length !== items.length) throw new Error('Article proposé plusieurs fois')
      if (uniqueItems.length === 0) continue
      const owned = await client.query<{ catalog_item_id: string; quantity: number }>(
        `SELECT catalog_item_id, quantity FROM inventory_items
         WHERE player_id = $1 AND catalog_item_id = ANY($2::text[]) FOR UPDATE`,
        [playerId, uniqueItems],
      )
      if (owned.rowCount !== uniqueItems.length) throw new Error('Article non possédé')
      if (owned.rows.some((row) => row.quantity < 1)) throw new Error('Article non possédé')
    }

    const effectiveItemsA = itemsA.filter((itemId) => !itemsB.includes(itemId))
    const effectiveItemsB = itemsB.filter((itemId) => !itemsA.includes(itemId))
    const balanceA = (balances.get(playerAId) ?? 0) - delixA + delixB
    const balanceB = (balances.get(playerBId) ?? 0) - delixB + delixA
    await client.query('UPDATE players SET delix_balance = $2 WHERE id = $1', [playerAId, balanceA])
    await client.query('UPDATE players SET delix_balance = $2 WHERE id = $1', [playerBId, balanceB])

    for (const [fromId, toId, items, delix] of [
      [playerAId, playerBId, effectiveItemsA, delixA],
      [playerBId, playerAId, effectiveItemsB, delixB],
    ] as const) {
      for (const itemId of items) {
        const owned = await client.query<{ quantity: number }>(
          'SELECT quantity FROM inventory_items WHERE player_id = $1 AND catalog_item_id = $2 FOR UPDATE',
          [fromId, itemId],
        )
        if (!owned.rows[0]) throw new Error('Article non possédé')
        if (owned.rows[0].quantity > 1) {
          await client.query(
            'UPDATE inventory_items SET quantity = quantity - 1 WHERE player_id = $1 AND catalog_item_id = $2',
            [fromId, itemId],
          )
        } else {
          await client.query(
            'DELETE FROM inventory_items WHERE player_id = $1 AND catalog_item_id = $2',
            [fromId, itemId],
          )
          await clearEquippedItem(client, fromId, itemId)
        }
        await client.query(
          `INSERT INTO inventory_items (player_id, catalog_item_id, quantity) VALUES ($1, $2, 1)
           ON CONFLICT (player_id, catalog_item_id)
           DO UPDATE SET quantity = inventory_items.quantity + 1`,
          [toId, itemId],
        )
      }
      if (delix > 0) {
        await client.query(
          'INSERT INTO wallet_ledger (id, player_id, amount, reason) VALUES ($1, $2, $3, $4)',
          [randomUUID(), fromId, -delix, 'trade'],
        )
      }
    }
    for (const [playerId, amount] of [[playerAId, delixB], [playerBId, delixA]] as const) {
      if (amount > 0) {
        await client.query(
          'INSERT INTO wallet_ledger (id, player_id, amount, reason) VALUES ($1, $2, $3, $4)',
          [randomUUID(), playerId, amount, 'trade'],
        )
      }
    }
    return { balanceA, balanceB }
  })
}
