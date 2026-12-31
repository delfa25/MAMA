import http from 'node:http'
import express from 'express'
import cors from 'cors'
import { Server } from '@colyseus/core'
import { WebSocketTransport } from '@colyseus/ws-transport'
import { MamaRoom } from './rooms/MamaRoom.js'

const PORT = Number(process.env.PORT ?? 2567)

const app = express()
app.use(cors())
app.use(express.json())

app.get('/health', (_req, res) => {
  res.json({ ok: true, rooms: ['hub', 'collecte', 'tir', 'shop', 'terre', 'vesper', 'nacre'] })
})

const httpServer = http.createServer(app)

const gameServer = new Server({
  transport: new WebSocketTransport({
    server: httpServer,
  }),
})

// Une room isolée par scène pour ne pas mélanger le Hub, la Boutique et les salles de jeux
gameServer.define('hub', MamaRoom)
gameServer.define('collecte', MamaRoom)
gameServer.define('tir', MamaRoom)
gameServer.define('shop', MamaRoom)
gameServer.define('terre', MamaRoom)
gameServer.define('vesper', MamaRoom)
gameServer.define('nacre', MamaRoom)

httpServer.listen(PORT, '0.0.0.0', () => {
  console.log(`[mama-server] Colyseus actif sur ws://0.0.0.0:${PORT}`)
})
