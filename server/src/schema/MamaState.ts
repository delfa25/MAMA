import { MapSchema, Schema, defineTypes } from '@colyseus/schema'

// Solde Delix volontairement ABSENT de PlayerState : il reste strictement privé côté client
export class PlayerState extends Schema {
  x = 0
  jumpY = 0
  z = 2
  rotY = Math.PI
  nickname = 'Voyageur'
  color = '#38bdf8'
  anim = 'idle'
  seatId = ''
  avatarId = 'elf_male'
  outfitId = ''
  weaponId = ''
  accessoryId = ''
  // État PvP (actif sur Vesper)
  hp = 100
  deaths = 0
  kills = 0
  alive = true
}

defineTypes(PlayerState, {
  x: 'float32',
  jumpY: 'float32',
  z: 'float32',
  rotY: 'float32',
  nickname: 'string',
  color: 'string',
  anim: 'string',
  seatId: 'string',
  avatarId: 'string',
  outfitId: 'string',
  weaponId: 'string',
  accessoryId: 'string',
  hp: 'uint8',
  deaths: 'uint8',
  kills: 'uint16',
  alive: 'boolean',
})

export class DroppedItemState extends Schema {
  id = ''
  itemId = ''
  x = 0
  z = 0
  droppedBy = ''
  ts = 0
}

defineTypes(DroppedItemState, {
  id: 'string',
  itemId: 'string',
  x: 'float32',
  z: 'float32',
  droppedBy: 'string',
  ts: 'float64',
})

// Pièces de Delix tombées au sol lors de la 3e mort d'un joueur sur Vesper
export class DroppedCoinState extends Schema {
  id = ''
  amount = 0
  x = 0
  y = 0
  z = 0
  ts = 0
}

defineTypes(DroppedCoinState, {
  id: 'string',
  amount: 'uint32',
  x: 'float32',
  y: 'float32',
  z: 'float32',
  ts: 'float64',
})

export class MamaState extends Schema {
  players = new MapSchema<PlayerState>()
  droppedItems = new MapSchema<DroppedItemState>()
  droppedCoins = new MapSchema<DroppedCoinState>()
}

defineTypes(MamaState, {
  players: { map: PlayerState },
  droppedItems: { map: DroppedItemState },
  droppedCoins: { map: DroppedCoinState },
})
