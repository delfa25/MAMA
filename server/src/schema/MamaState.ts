import { MapSchema, Schema, defineTypes } from '@colyseus/schema'

// Solde Delix volontairement ABSENT de PlayerState : il reste strictement privé côté client
export class PlayerState extends Schema {
  x = 0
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
}

defineTypes(PlayerState, {
  x: 'float32',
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

export class MamaState extends Schema {
  players = new MapSchema<PlayerState>()
  droppedItems = new MapSchema<DroppedItemState>()
}

defineTypes(MamaState, {
  players: { map: PlayerState },
  droppedItems: { map: DroppedItemState },
})
