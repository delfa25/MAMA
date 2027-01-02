const test = require('node:test')
const assert = require('node:assert/strict')
const { randomUUID } = require('node:crypto')
const db = require('../dist/persistence/database.js')

test('mode mémoire sans PostgreSQL', async () => {
  const previous = process.env.DATABASE_URL
  delete process.env.DATABASE_URL
  try {
    assert.equal(await db.initializePersistence(), false)
    assert.deepEqual(await db.loadLeaderboards(), { collecte: [], tir: [] })
  } finally {
    if (previous !== undefined) process.env.DATABASE_URL = previous
  }
})

test('profils, achats et classements PostgreSQL', {
  skip: !process.env.TEST_DATABASE_URL && 'Définir TEST_DATABASE_URL vers une base de test dédiée',
}, async () => {
  const { Pool } = require('pg')
  process.env.DATABASE_URL = process.env.TEST_DATABASE_URL
  const cleanup = new Pool({ connectionString: process.env.TEST_DATABASE_URL })
  const name = 'test-' + randomUUID().slice(0, 8)
  let id
  try {
    await db.initializePersistence()
    id = await db.createPlayerProfile(name, 'elf_male')
    assert.equal(await db.changeWallet(id, 100, 'test_reward'), 100)
    assert.equal(await db.purchaseItem(id, 'test_item', 30), 70)
    await assert.rejects(db.purchaseItem(id, 'test_item', 1000))
    const profile = await db.loadPlayerProfile(id)
    assert.equal(profile.delix, 70)
    assert.deepEqual(profile.inventory, [{ itemId: 'test_item', quantity: 1 }])
    await db.saveBestScore('collecte', name, 12)
    await db.saveBestScore('collecte', name, 10)
    await db.saveBestScore('collecte', name, 20)
    const score = await cleanup.query(
      'SELECT value FROM leaderboard_entries WHERE game_id = $1 AND nickname_key = $2', ['collecte', name],
    )
    assert.equal(score.rows[0].value, 10)
  } finally {
    if (id) {
      await cleanup.query('DELETE FROM wallet_ledger WHERE player_id = $1', [id])
      await cleanup.query('DELETE FROM inventory_items WHERE player_id = $1', [id])
      await cleanup.query('DELETE FROM players WHERE id = $1', [id])
    }
    await cleanup.query('DELETE FROM scores WHERE nickname = $1', [name])
    await cleanup.query('DELETE FROM leaderboard_entries WHERE nickname_key = $1', [name])
    await db.closePersistence()
    await cleanup.end()
    delete process.env.DATABASE_URL
  }
})
