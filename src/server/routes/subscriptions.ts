import { Router } from 'express'
import { subscriptionQueries, logQueries, emailSampleQueries } from '../db/index.js'
import { executeUnsubscribe } from '../services/unsubscribe.js'

export const subscriptionsRouter = Router()

// GET /api/subscriptions - List all subscriptions
subscriptionsRouter.get('/', (_, res) => {
  try {
    const subscriptions = subscriptionQueries.getAll.all()
    res.json(subscriptions)
  } catch (error) {
    console.error('Error fetching subscriptions:', error)
    res.status(500).json({ error: 'Failed to fetch subscriptions' })
  }
})

// GET /api/subscriptions/stats - Get subscription stats
subscriptionsRouter.get('/stats', (_, res) => {
  try {
    const stats = subscriptionQueries.getStats.get()
    res.json(stats)
  } catch (error) {
    console.error('Error fetching stats:', error)
    res.status(500).json({ error: 'Failed to fetch stats' })
  }
})

// GET /api/subscriptions/:id - Get single subscription
subscriptionsRouter.get('/:id', (req, res) => {
  try {
    const subscriptionId = parseInt(req.params.id)
    const subscription = subscriptionQueries.getById.get(subscriptionId)
    
    if (!subscription) {
      return res.status(404).json({ error: 'Subscription not found' })
    }
    
    res.json(subscription)
  } catch (error) {
    console.error('Error fetching subscription:', error)
    res.status(500).json({ error: 'Failed to fetch subscription' })
  }
})

// POST /api/subscriptions/:id/unsubscribe - Unsubscribe from a subscription
subscriptionsRouter.post('/:id/unsubscribe', async (req, res) => {
  try {
    const subscriptionId = parseInt(req.params.id)
    const subscription = subscriptionQueries.getById.get(subscriptionId) as any
    
    if (!subscription) {
      return res.status(404).json({ error: 'Subscription not found' })
    }

    if (subscription.status === 'unsubscribed') {
      return res.status(400).json({ error: 'Already unsubscribed' })
    }

    // Execute unsubscribe
    const result = await executeUnsubscribe(subscription)

    // Log the attempt
    logQueries.insert.run({
      subscription_id: subscriptionId,
      method: result.method,
      success: result.success ? 1 : 0,
      error_message: result.error || null,
    })

    if (result.success) {
      subscriptionQueries.updateStatus.run('unsubscribed', subscriptionId)
      res.json({ 
        success: true, 
        message: 'Successfully unsubscribed',
        method: result.method,
      })
    } else {
      res.status(400).json({ 
        success: false, 
        error: result.error,
        method: result.method,
        // If we have a link, provide it for manual unsubscribe
        manualLink: subscription.unsubscribe_link,
      })
    }
  } catch (error) {
    console.error('Error unsubscribing:', error)
    res.status(500).json({ error: 'Failed to unsubscribe' })
  }
})

// POST /api/subscriptions/:id/keep - Mark as "want to keep"
subscriptionsRouter.post('/:id/keep', (req, res) => {
  try {
    const subscriptionId = parseInt(req.params.id)
    const subscription = subscriptionQueries.getById.get(subscriptionId)
    
    if (!subscription) {
      return res.status(404).json({ error: 'Subscription not found' })
    }

    subscriptionQueries.updateStatus.run('kept', subscriptionId)
    res.json({ success: true, message: 'Marked as kept' })
  } catch (error) {
    console.error('Error marking as kept:', error)
    res.status(500).json({ error: 'Failed to update subscription' })
  }
})

// POST /api/subscriptions/:id/block - Block sender
subscriptionsRouter.post('/:id/block', (req, res) => {
  try {
    const subscriptionId = parseInt(req.params.id)
    const subscription = subscriptionQueries.getById.get(subscriptionId)
    
    if (!subscription) {
      return res.status(404).json({ error: 'Subscription not found' })
    }

    subscriptionQueries.updateStatus.run('blocked', subscriptionId)
    res.json({ success: true, message: 'Sender blocked' })
  } catch (error) {
    console.error('Error blocking sender:', error)
    res.status(500).json({ error: 'Failed to block sender' })
  }
})

// POST /api/subscriptions/:id/restore - Restore to active
subscriptionsRouter.post('/:id/restore', (req, res) => {
  try {
    const subscriptionId = parseInt(req.params.id)
    const subscription = subscriptionQueries.getById.get(subscriptionId)
    
    if (!subscription) {
      return res.status(404).json({ error: 'Subscription not found' })
    }

    subscriptionQueries.updateStatus.run('active', subscriptionId)
    res.json({ success: true, message: 'Restored to active' })
  } catch (error) {
    console.error('Error restoring subscription:', error)
    res.status(500).json({ error: 'Failed to restore subscription' })
  }
})

// GET /api/subscriptions/:id/logs - Get unsubscribe logs for subscription
subscriptionsRouter.get('/:id/logs', (req, res) => {
  try {
    const subscriptionId = parseInt(req.params.id)
    const logs = logQueries.getBySubscription.all(subscriptionId)
    res.json(logs)
  } catch (error) {
    console.error('Error fetching logs:', error)
    res.status(500).json({ error: 'Failed to fetch logs' })
  }
})

// GET /api/subscriptions/:id/emails - Get email samples for subscription
subscriptionsRouter.get('/:id/emails', (req, res) => {
  try {
    const subscriptionId = parseInt(req.params.id)
    const emails = emailSampleQueries.getBySubscription.all(subscriptionId)
    res.json(emails)
  } catch (error) {
    console.error('Error fetching email samples:', error)
    res.status(500).json({ error: 'Failed to fetch email samples' })
  }
})

