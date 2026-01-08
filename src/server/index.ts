import express from 'express'
import cors from 'cors'
import path from 'path'
import { fileURLToPath } from 'url'
import { accountsRouter } from './routes/accounts.js'
import { subscriptionsRouter } from './routes/subscriptions.js'
// Future: OAuth support
// import { authRouter } from './routes/auth.js'
import { initDatabase } from './db/index.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

const app = express()
const PORT = process.env.PORT || 3001

// Middleware
app.use(cors())
app.use(express.json())

// Initialize database
initDatabase()

// API Routes
app.use('/api/accounts', accountsRouter)
app.use('/api/subscriptions', subscriptionsRouter)
// Future: OAuth support
// app.use('/auth', authRouter)

// Health check
app.get('/api/health', (_, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() })
})

// Serve static files in production
if (process.env.NODE_ENV === 'production') {
  const clientPath = path.join(__dirname, '../client')
  app.use(express.static(clientPath))
  app.get('*', (_, res) => {
    res.sendFile(path.join(clientPath, 'index.html'))
  })
}

app.listen(PORT, () => {
  console.log(`
  ╔═══════════════════════════════════════════════════════════╗
  ║                                                           ║
  ║   📧 Email Subscriptions Cleaner                          ║
  ║                                                           ║
  ║   Server running at: http://localhost:${PORT}              ║
  ║                                                           ║
  ╚═══════════════════════════════════════════════════════════╝
  `)
})
