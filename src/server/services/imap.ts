import { ImapFlow } from 'imapflow'
import { subscriptionQueries, accountQueries, emailSampleQueries } from '../db/index.js'
import { refreshAccessToken } from './oauth.js'

interface ConnectionConfig {
  host: string
  port: number
  email: string
  password?: string
  accessToken?: string
}

interface Account {
  id: number
  email: string
  auth_type: 'password' | 'oauth'
  imap_host: string
  imap_port: number
  password?: string
  access_token?: string
  refresh_token?: string
  token_expires_at?: string
}

// Get valid access token, refreshing if needed
async function getValidAccessToken(account: Account): Promise<string | null> {
  if (account.auth_type !== 'oauth' || !account.access_token) {
    return null
  }

  // Check if token is expired
  if (account.token_expires_at) {
    const expiresAt = new Date(account.token_expires_at)
    const now = new Date()
    
    // Refresh if expires in less than 5 minutes
    if (expiresAt.getTime() - now.getTime() < 5 * 60 * 1000) {
      if (!account.refresh_token) {
        console.error('Token expired and no refresh token available')
        return null
      }

      console.log('🔄 Refreshing access token...')
      const newTokens = await refreshAccessToken(account.refresh_token)
      
      if (!newTokens) {
        console.error('Failed to refresh token')
        return null
      }

      // Update tokens in database
      accountQueries.updateTokens.run({
        id: account.id,
        access_token: newTokens.accessToken,
        token_expires_at: newTokens.expiresAt.toISOString(),
      })

      return newTokens.accessToken
    }
  }

  return account.access_token
}

// Create IMAP client with appropriate auth method
async function createImapClient(account: Account): Promise<ImapFlow | null> {
  if (account.auth_type === 'oauth') {
    const accessToken = await getValidAccessToken(account)
    if (!accessToken) {
      console.error('Failed to get valid access token')
      return null
    }

    return new ImapFlow({
      host: account.imap_host,
      port: account.imap_port,
      secure: true,
      auth: {
        user: account.email,
        accessToken: accessToken,
      },
      logger: false,
    })
  } else {
    if (!account.password) {
      console.error('No password for password auth account')
      return null
    }

    return new ImapFlow({
      host: account.imap_host,
      port: account.imap_port,
      secure: true,
      auth: {
        user: account.email,
        pass: account.password,
      },
      logger: false,
    })
  }
}

// Test IMAP connection (for password auth)
export async function testConnection(config: ConnectionConfig): Promise<{ success: boolean; error?: string }> {
  const client = new ImapFlow({
    host: config.host,
    port: config.port,
    secure: true,
    auth: config.accessToken
      ? { user: config.email, accessToken: config.accessToken }
      : { user: config.email, pass: config.password! },
    logger: false,
  })

  try {
    await client.connect()
    await client.logout()
    return { success: true }
  } catch (error: any) {
    console.error('Connection test failed:', error.message)
    
    // Provide helpful error messages
    if (error.message.includes('AUTHENTICATIONFAILED')) {
      return { 
        success: false, 
        error: 'Authentication failed. For Gmail, use an App Password (not your regular password). Enable 2FA first, then generate an App Password at myaccount.google.com/apppasswords' 
      }
    }
    if (error.message.includes('ETIMEDOUT') || error.message.includes('ECONNREFUSED')) {
      return { success: false, error: 'Could not connect to email server. Check your IMAP settings.' }
    }
    
    return { success: false, error: error.message }
  }
}

// Parse List-Unsubscribe header
function parseUnsubscribeHeader(header: string | undefined): { link?: string; mailto?: string } {
  if (!header) return {}
  
  const result: { link?: string; mailto?: string } = {}
  
  // Extract URLs and mailto links from the header
  // Format: <mailto:unsub@example.com>, <https://example.com/unsub>
  const matches = header.match(/<([^>]+)>/g)
  
  if (matches) {
    for (const match of matches) {
      const value = match.slice(1, -1) // Remove < and >
      if (value.startsWith('mailto:')) {
        result.mailto = value
      } else if (value.startsWith('http://') || value.startsWith('https://')) {
        result.link = value
      }
    }
  }
  
  return result
}

// Check if email subject indicates a transactional email (NOT a newsletter)
function isTransactionalEmail(subject: string): boolean {
  const transactionalPatterns = [
    // Invoices & Receipts
    /fatura/i,
    /invoice/i,
    /receipt/i,
    /recibo/i,
    /comprovativo/i,
    /pagamento/i,
    /payment/i,
    // Orders & Shipping
    /encomenda/i,
    /order\s*(#|confirmation|confirmed)/i,
    /pedido/i,
    /shipping/i,
    /envio/i,
    /entrega/i,
    /delivery/i,
    /tracking/i,
    /shipped/i,
    /enviado/i,
    // Account & Security
    /password/i,
    /palavra.?passe/i,
    /verify/i,
    /verificar/i,
    /confirm.*account/i,
    /confirmar.*conta/i,
    /security\s*alert/i,
    /login\s*attempt/i,
    /two.?factor/i,
    /2fa/i,
    /código.*segurança/i,
    // Reservations & Bookings
    /reserva/i,
    /booking/i,
    /reservation/i,
    /appointment/i,
    /consulta/i,
    // Support & Service
    /ticket\s*#/i,
    /case\s*#/i,
    /support\s*request/i,
    /pedido.*suporte/i,
  ]
  
  return transactionalPatterns.some(pattern => pattern.test(subject))
}

// Check if email is likely a subscription/newsletter
function isLikelySubscription(headers: Map<string, string>, from: string, subject: string): boolean {
  // First, check if it looks like a transactional email - if so, skip it
  if (isTransactionalEmail(subject)) {
    return false
  }
  
  // Strong indicators of marketing emails
  const marketingHeaders = [
    'x-campaign',
    'x-mailchimp',
    'x-sendgrid',
    'x-mailgun',
    'x-ses-outgoing',
    'x-csa-complaints',
    'x-marketing',
  ]
  
  for (const header of marketingHeaders) {
    if (headers.has(header)) {
      return true
    }
  }
  
  // Has List-Unsubscribe + list-id usually means newsletter
  if (headers.has('list-unsubscribe') && headers.has('list-id')) {
    return true
  }
  
  // Has List-Unsubscribe alone - could be newsletter, check other signals
  if (headers.has('list-unsubscribe')) {
    // Check if sender looks like marketing
    const marketingSenderPatterns = [
      /newsletter/i,
      /marketing/i,
      /promo/i,
      /news@/i,
      /updates@/i,
      /digest@/i,
      /weekly@/i,
      /daily@/i,
      /info@/i,
      /hello@/i,
      /contact@/i,
    ]
    
    if (marketingSenderPatterns.some(pattern => pattern.test(from))) {
      return true
    }
    
    // Check if subject looks like marketing
    const marketingSubjectPatterns = [
      /newsletter/i,
      /weekly/i,
      /digest/i,
      /update/i,
      /news/i,
      /% off/i,
      /desconto/i,
      /sale/i,
      /promo/i,
      /offer/i,
      /oferta/i,
      /novidades/i,
      /new\s+arrival/i,
      /don't miss/i,
      /não perca/i,
      /exclusive/i,
      /exclusivo/i,
    ]
    
    if (marketingSubjectPatterns.some(pattern => pattern.test(subject))) {
      return true
    }
    
    // If it has List-Unsubscribe but no other marketing signals, 
    // still include it but it might be borderline
    return true
  }
  
  return false
}

// Sync account - fetch emails and extract subscriptions
export async function syncAccount(account: Account): Promise<void> {
  const client = await createImapClient(account)
  
  if (!client) {
    throw new Error('Failed to create IMAP client')
  }

  try {
    await client.connect()
    console.log(`📬 Connected to ${account.email}`)

    // Open INBOX
    const mailbox = await client.mailboxOpen('INBOX')
    console.log(`📥 Mailbox has ${mailbox.exists} messages`)

    // Fetch recent emails (last 2000 for comprehensive scan)
    const fetchCount = Math.min(mailbox.exists, 2000)
    const startSeq = Math.max(1, mailbox.exists - fetchCount + 1)

    console.log(`🔍 Scanning messages ${startSeq} to ${mailbox.exists} (${fetchCount} emails)...`)

    let processedCount = 0
    let subscriptionCount = 0
    let errorCount = 0

    for await (const message of client.fetch(`${startSeq}:*`, {
      envelope: true,
      headers: ['list-unsubscribe', 'list-unsubscribe-post', 'list-id', 'x-mailer', 'x-campaign', 'feedback-id'],
      source: false,
    })) {
      try {
        processedCount++
        
        // Log progress every 200 emails
        if (processedCount % 200 === 0) {
          console.log(`   📊 Progress: ${processedCount}/${fetchCount} emails processed, ${subscriptionCount} subscriptions found`)
        }
      
      // Parse headers from Buffer
      const headers = new Map<string, string>()
      if (message.headers) {
        const headerText = message.headers.toString()
        const headerLines = headerText.split(/\r?\n/)
        let currentHeader = ''
        let currentValue = ''
        
        for (const line of headerLines) {
          if (line.startsWith(' ') || line.startsWith('\t')) {
            // Continuation of previous header
            currentValue += ' ' + line.trim()
          } else if (line.includes(':')) {
            // Save previous header
            if (currentHeader) {
              headers.set(currentHeader.toLowerCase(), currentValue)
            }
            // Start new header
            const colonIndex = line.indexOf(':')
            currentHeader = line.slice(0, colonIndex).trim()
            currentValue = line.slice(colonIndex + 1).trim()
          }
        }
        // Don't forget the last header
        if (currentHeader) {
          headers.set(currentHeader.toLowerCase(), currentValue)
        }
      }

      const from = message.envelope?.from?.[0]
      const senderEmail = from?.address?.toLowerCase() || 'unknown'
      const senderName = from?.name || undefined
      const subject = message.envelope?.subject || ''

      // Check if this looks like a subscription (not transactional)
      if (!isLikelySubscription(headers, senderEmail, subject)) {
        continue
      }

      // Parse unsubscribe info
      const unsubHeader = headers.get('list-unsubscribe')
      const { link, mailto } = parseUnsubscribeHeader(unsubHeader)

      // Check if we already have this sender
      const existing = subscriptionQueries.getByAccountAndSender.get(account.id, senderEmail) as any
      
      // Get email date
      const emailDate = message.envelope?.date?.toISOString() || new Date().toISOString()

      let subscriptionId: number

      if (existing) {
        subscriptionId = existing.id
        // Update existing subscription
        subscriptionQueries.update.run({
          subject_sample: subject,
          unsubscribe_link: link || null,
          unsubscribe_mailto: mailto || null,
        }, existing.id)
      } else {
        // Insert new subscription
        const result = subscriptionQueries.insert.run({
          account_id: account.id,
          sender_email: senderEmail,
          sender_name: senderName || null,
          subject_sample: subject,
          unsubscribe_link: link || null,
          unsubscribe_mailto: mailto || null,
        })
        subscriptionId = result.lastInsertRowid as number
        subscriptionCount++
      }

      // Save email sample (keep up to 10 per subscription)
      emailSampleQueries.insert.run({
        subscription_id: subscriptionId,
        subject: subject,
        received_at: emailDate,
      })
      // Clean up old samples if more than 10
      emailSampleQueries.deleteOldest.run(subscriptionId, subscriptionId)
      } catch (msgError) {
        // Log but continue processing other messages
        errorCount++
        if (errorCount <= 5) {
          console.warn(`   ⚠️ Error processing message: ${msgError}`)
        }
      }
    }

    console.log(`✅ Processed ${processedCount} messages, found ${subscriptionCount} new subscriptions`)
    if (errorCount > 0) {
      console.log(`   ⚠️ ${errorCount} messages had errors and were skipped`)
    }

    await client.logout()
  } catch (error) {
    console.error('Sync error:', error)
    throw error
  }
}
