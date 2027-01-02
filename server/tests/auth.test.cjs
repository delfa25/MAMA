const test = require('node:test')
const assert = require('node:assert/strict')
const auth = require('../dist/auth/emailAuth.js')

test('normalisation e-mail et hachage scrypt sécurisé', () => {
  assert.equal(auth.normalizeEmail('  Test@Mama.Game  '), 'test@mama.game')
  assert.equal(auth.normalizeEmail('pas-un-email'), null)
  assert.equal(auth.validatePassword('court'), null)
  assert.equal(auth.validatePassword('motdepasse123'), 'motdepasse123')

  const hash = auth.hashPassword('motdepasse123')
  assert.ok(hash.startsWith('scrypt$'))
  assert.equal(auth.verifyPassword('motdepasse123', hash), true)
  assert.equal(auth.verifyPassword('mauvaismotdepasse', hash), false)
})

test('cycle inscription -> connexion -> session -> déconnexion (mode mémoire)', async () => {
  auth.resetMemoryAuthForTests()

  const reg = await auth.registerAccount({
    email: 'Alice@Example.com',
    password: 'SecretPassword99',
    nickname: 'Alice',
    avatarId: 'mama_self',
  })
  assert.equal(reg.ok, true)
  assert.equal(reg.account.email, 'alice@example.com')
  assert.equal(reg.account.delix, 100)
  assert.equal(reg.account.avatarId, 'mama_self')
  assert.equal(reg.persistent, false)

  // Doublon d'e-mail refusé
  const dup = await auth.registerAccount({
    email: 'alice@example.com',
    password: 'OtherPassword99',
  })
  assert.equal(dup.ok, false)
  assert.equal(dup.status, 409)

  // Mauvais mot de passe refusé
  const badLogin = await auth.loginAccount({
    email: 'alice@example.com',
    password: 'WrongPassword11',
  })
  assert.equal(badLogin.ok, false)
  assert.equal(badLogin.status, 401)

  // Connexion valide + session
  const login = await auth.loginAccount({
    email: 'ALICE@example.com',
    password: 'SecretPassword99',
  })
  assert.equal(login.ok, true)
  const resolved = await auth.resolveSessionFromToken(login.token)
  assert.equal(resolved.id, reg.account.id)
  assert.equal('passwordHash' in resolved, false)

  const updatedBalance = await auth.grantAccountDelix(reg.account.id, 75, 'minigame_reward')
  assert.equal(updatedBalance, 175)
  assert.equal((await auth.resolveSessionFromToken(login.token)).delix, 175)
  await assert.rejects(() => auth.grantAccountDelix(reg.account.id, 0, 'minigame_reward'))

  const resetBalance = await auth.resetAccountAfterVesperWipe(reg.account.id, 50)
  const wiped = await auth.resolveSessionFromToken(login.token)
  assert.deepEqual(resetBalance, { newBalance: 50, droppedBalance: 175 })
  assert.equal(wiped.delix, 50)
  assert.ok(wiped.inventory.every((item) => item.itemId.startsWith('skin_')))
  assert.deepEqual(wiped.equipment, {})

  // Révocation au logout
  await auth.revokeSession(login.token)
  assert.equal(await auth.resolveSessionFromToken(login.token), null)
})

test('achats, transferts, échanges et records personnels sont sauvegardés', async () => {
  auth.resetMemoryAuthForTests()
  const alice = await auth.registerAccount({
    email: 'alice-economy@example.com',
    password: 'SecretPassword99',
    nickname: 'Alice',
  })
  const bob = await auth.registerAccount({
    email: 'bob-economy@example.com',
    password: 'SecretPassword99',
    nickname: 'Bob',
  })
  assert.equal(alice.ok, true)
  assert.equal(bob.ok, true)
  if (!alice.ok || !bob.ok) return

  assert.equal(await auth.purchaseAccountItem(alice.account.id, 'outfit_cyan_pulse', 60), 40)
  assert.equal(await auth.purchaseAccountItem(alice.account.id, 'outfit_cyan_pulse', 60), 40)
  await assert.rejects(() => auth.purchaseAccountItem(alice.account.id, 'weapon_precision_crossbow', 1000))

  const balances = await auth.settleAccountTrade(
    alice.account.id,
    bob.account.id,
    ['outfit_cyan_pulse'],
    10,
    [],
    15,
  )
  assert.deepEqual(balances, { balanceA: 45, balanceB: 95 })
  assert.equal(await auth.removeAccountItem(bob.account.id, 'outfit_cyan_pulse'), true)
  assert.equal(await auth.addAccountItem(alice.account.id, 'outfit_cyan_pulse'), true)

  await auth.persistAccountBestScore(alice.account.id, 'collecte', 12)
  await auth.persistAccountBestScore(alice.account.id, 'collecte', 10)
  await auth.persistAccountBestScore(alice.account.id, 'collecte', 14)
  const saved = await auth.loadAccountSnapshot(alice.account.id)
  assert.equal(saved.delix, 45)
  assert.deepEqual(saved.bestScores, { collecte: 10 })
  assert.ok(saved.inventory.some((entry) => entry.itemId === 'outfit_cyan_pulse'))
})
