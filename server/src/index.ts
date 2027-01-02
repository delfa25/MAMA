import http from 'node:http'
import express from 'express'
import cors from 'cors'
import { Server } from '@colyseus/core'
import { WebSocketTransport } from '@colyseus/ws-transport'
import { MamaRoom, restoreLeaderboards } from './rooms/MamaRoom.js'
import { closePersistence, initializePersistence } from './persistence/database.js'
import { createAuthRouter } from './auth/emailAuth.js'

const PORT = Number(process.env.PORT ?? 2567)

const app = express()
app.use(cors())
app.use(express.json())

let persistenceEnabled = false

app.get('/health', (_req, res) => {
  res.json({
    ok: true,
    persistent: persistenceEnabled,
    rooms: ['hub', 'collecte', 'tir', 'shop', 'terre', 'vesper', 'nacre'],
  })
})

app.use('/auth', createAuthRouter())

const httpServer = http.createServer(app)

const gameServer = new Server({
  transport: new WebSocketTransport({
    server: httpServer,
  }),
})
gameServer.onShutdown(closePersistence)

// Une room isolée par scène pour ne pas mélanger le Hub, la Boutique et les salles de jeux
gameServer.define('hub', MamaRoom)
gameServer.define('collecte', MamaRoom)
gameServer.define('tir', MamaRoom)
gameServer.define('shop', MamaRoom)
gameServer.define('terre', MamaRoom)
gameServer.define('vesper', MamaRoom)
gameServer.define('nacre', MamaRoom)

async function start() {
  persistenceEnabled = await initializePersistence()
  await restoreLeaderboards()
  console.log(persistenceEnabled ? '[mama-server] PostgreSQL actif (auth persistante)' : '[mama-server] Mode mémoire (auth temporaire en RAM)')
  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`[mama-server] Colyseus actif sur ws://0.0.0.0:${PORT}`)
  })
}

void start().catch(async (error: unknown) => {
  console.error('[mama-server] Démarrage impossible', error)
  await closePersistence()
  process.exitCode = 1
})
