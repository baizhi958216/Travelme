import type { AppEnv } from './types.js'
import type { RoomClient } from './ws.js'
import fs from 'node:fs'
import path from 'node:path'
import { serve } from '@hono/node-server'
import { serveStatic } from '@hono/node-server/serve-static'
import { createNodeWebSocket } from '@hono/node-ws'
import { Hono } from 'hono'
import { cors } from 'hono/cors'
import { verifyUserToken } from './auth.js'
import { ensureSchema } from './db/index.js'
import { getTripRole } from './middleware/auth.js'
import { aiPublicRoutes, tripAiRoutes } from './routes/ai.js'
import { authRoutes } from './routes/auth.js'
import { checklistRoutes } from './routes/checklists.js'
import { expenseRoutes } from './routes/expenses.js'
import { itemRoutes } from './routes/items.js'
import { mapRoutes } from './routes/map.js'
import { mediaRoutes } from './routes/media.js'
import { tripPublicRoutes, tripRoutes } from './routes/trips.js'
import { collabHub } from './ws.js'

const app = new Hono<AppEnv>()
const { injectWebSocket, upgradeWebSocket } = createNodeWebSocket({ app })

app.use('*', cors({
  origin: origin => origin || '*',
  allowMethods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
  allowHeaders: ['Content-Type', 'Authorization'],
  credentials: true,
}))

// Health check
app.get('/api/health', c => c.json({ ok: true, time: new Date().toISOString() }))

// Modular REST routes
app.route('/api/auth', authRoutes)
app.route('/api/ai', aiPublicRoutes)
app.route('/api/map', mapRoutes)
app.route('/api/media', mediaRoutes)
app.route('/api/trips', tripPublicRoutes)
app.route('/api/trips', tripRoutes)
app.route('/api/trips/:id/items', itemRoutes)
app.route('/api/trips/:id/expenses', expenseRoutes)
app.route('/api/trips/:id/checklists', checklistRoutes)
app.route('/api/trips/:id/ai', tripAiRoutes)

// WebSocket real-time collaboration endpoint
app.get(
  '/ws/trips/:tripId',
  upgradeWebSocket(async (c) => {
    const tripId = c.req.param('tripId') || ''
    const token = c.req.query('token') || ''
    const user = token ? await verifyUserToken(token) : null
    const role = user ? await getTripRole(tripId, user.id) : null

    let clientRef: RoomClient | null = null

    return {
      onOpen(_event, ws) {
        if (!user || !role) {
          ws.close(1008, 'Unauthorized')
          return
        }
        clientRef = {
          ws,
          userId: user.id,
          name: user.name,
          avatarColor: user.avatarColor,
          avatarUrl: user.avatarUrl || '',
          activeTab: 'itinerary',
        }
        collabHub.join(tripId, clientRef)
      },
      onMessage(event, ws) {
        if (!clientRef)
          return
        try {
          const data = JSON.parse(String(event.data))
          if (data.type === 'ping')
            ws.send(JSON.stringify({ type: 'pong' }))
          else if (data.type === 'tab' && typeof data.tab === 'string')
            collabHub.updateTab(tripId, clientRef, data.tab)
        }
        catch {
          // ignore malformed messages
        }
      },
      onClose() {
        if (clientRef)
          collabHub.leave(tripId, clientRef)
      },
    }
  }),
)

// Static Web SPA serving (for single-container Docker deployment)
const publicDir = process.env.PUBLIC_DIR ? path.resolve(process.env.PUBLIC_DIR) : ''
if (publicDir && fs.existsSync(publicDir)) {
  app.use('/*', serveStatic({ root: publicDir }))
  app.get('*', (c) => {
    const indexPath = path.join(publicDir, 'index.html')
    if (fs.existsSync(indexPath))
      return c.html(fs.readFileSync(indexPath, 'utf-8'))
    return c.notFound()
  })
}

async function main() {
  await ensureSchema()
  const port = Number(process.env.PORT || 3001)
  const server = serve({
    fetch: app.fetch,
    port,
    hostname: '0.0.0.0',
  }, (info) => {
    console.log(`[travelme-server] listening on http://0.0.0.0:${info.port}`)
  })
  injectWebSocket(server)
}

main().catch((err) => {
  console.error('[travelme-server] fatal startup error:', err)
  process.exit(1)
})
