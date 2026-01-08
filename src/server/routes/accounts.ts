import { Router } from 'express'
import { z } from 'zod'
import { accountQueries, subscriptionQueries } from '../db/index.js'
import { testConnection, syncAccount } from '../services/imap.js'

export const accountsRouter = Router()

// Email provider presets
const PROVIDER_PRESETS: Record<string, { host: string; port: number }> = {
  gmail: { host: 'imap.gmail.com', port: 993 },
  outlook: { host: 'outlook.office365.com', port: 993 },
  yahoo: { host: 'imap.mail.yahoo.com', port: 993 },
  icloud: { host: 'imap.mail.me.com', port: 993 },
  fastmail: { host: 'imap.fastmail.com', port: 993 },
  aol: { host: 'imap.aol.com', port: 993 },
  zoho: { host: 'imap.zoho.com', port: 993 },
  protonmail: { host: '127.0.0.1', port: 1143 }, // ProtonMail Bridge
  custom: { host: '', port: 993 },
}

// Validation schemas
const addAccountSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
  provider: z.string(),
  imap_host: z.string().optional(),
  imap_port: z.number().optional(),
})

// GET /api/accounts - List all accounts
accountsRouter.get('/', (_, res) => {
  try {
    const accounts = accountQueries.getAll.all()
    res.json(accounts)
  } catch (error) {
    console.error('Error fetching accounts:', error)
    res.status(500).json({ error: 'Failed to fetch accounts' })
  }
})

// GET /api/accounts/providers - Get provider presets
accountsRouter.get('/providers', (_, res) => {
  const providers = Object.entries(PROVIDER_PRESETS).map(([key, value]) => ({
    id: key,
    name: key.charAt(0).toUpperCase() + key.slice(1),
    ...value,
  }))
  res.json(providers)
})

// POST /api/accounts - Add new account
accountsRouter.post('/', async (req, res) => {
  try {
    const data = addAccountSchema.parse(req.body)
    
    // Get IMAP settings from preset or custom values
    const preset = PROVIDER_PRESETS[data.provider]
    const imapHost = data.imap_host || preset?.host
    const imapPort = data.imap_port || preset?.port || 993

    if (!imapHost) {
      return res.status(400).json({ error: 'IMAP host is required for custom providers' })
    }

    // Test connection before saving
    const testResult = await testConnection({
      host: imapHost,
      port: imapPort,
      email: data.email,
      password: data.password,
    })

    if (!testResult.success) {
      return res.status(400).json({ error: testResult.error })
    }

    // Save account
    const result = accountQueries.insertWithPassword.run({
      email: data.email,
      provider: data.provider,
      imap_host: imapHost,
      imap_port: imapPort,
      password: data.password,
    })

    res.status(201).json({
      id: result.lastInsertRowid,
      email: data.email,
      provider: data.provider,
      message: 'Account added successfully',
    })
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ error: error.errors[0].message })
    }
    console.error('Error adding account:', error)
    res.status(500).json({ error: 'Failed to add account' })
  }
})

// POST /api/accounts/:id/sync - Sync account emails
accountsRouter.post('/:id/sync', async (req, res) => {
  try {
    const accountId = parseInt(req.params.id)
    const account = accountQueries.getById.get(accountId) as any

    if (!account) {
      return res.status(404).json({ error: 'Account not found' })
    }

    // Perform sync and wait for completion
    await syncAccount(account)
    accountQueries.updateLastSynced.run(accountId)
    
    // Return success after sync completes
    res.json({ message: 'Sync completed', accountId })
  } catch (error) {
    console.error('Error syncing account:', error)
    res.status(500).json({ error: 'Sync failed' })
  }
})

// DELETE /api/accounts/:id - Delete account
accountsRouter.delete('/:id', (req, res) => {
  try {
    const accountId = parseInt(req.params.id)
    const result = accountQueries.delete.run(accountId)

    if (result.changes === 0) {
      return res.status(404).json({ error: 'Account not found' })
    }

    res.json({ message: 'Account deleted successfully' })
  } catch (error) {
    console.error('Error deleting account:', error)
    res.status(500).json({ error: 'Failed to delete account' })
  }
})

// GET /api/accounts/:id/subscriptions - Get subscriptions for account
accountsRouter.get('/:id/subscriptions', (req, res) => {
  try {
    const accountId = parseInt(req.params.id)
    const subscriptions = subscriptionQueries.getByAccount.all(accountId)
    res.json(subscriptions)
  } catch (error) {
    console.error('Error fetching subscriptions:', error)
    res.status(500).json({ error: 'Failed to fetch subscriptions' })
  }
})

