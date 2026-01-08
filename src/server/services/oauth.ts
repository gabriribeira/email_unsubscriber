import { readFileSync, existsSync } from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'
import crypto from 'crypto'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const configPath = path.join(__dirname, '../../../config.json')

interface OAuthConfig {
  google?: {
    clientId: string
    clientSecret: string
  }
}

interface TokenResponse {
  access_token: string
  refresh_token?: string
  expires_in: number
  token_type: string
  scope: string
}

// Load config
function loadConfig(): OAuthConfig {
  if (!existsSync(configPath)) {
    return {}
  }
  try {
    const content = readFileSync(configPath, 'utf-8')
    return JSON.parse(content)
  } catch {
    return {}
  }
}

// Google OAuth URLs
const GOOGLE_AUTH_URL = 'https://accounts.google.com/o/oauth2/v2/auth'
const GOOGLE_TOKEN_URL = 'https://oauth2.googleapis.com/token'
const REDIRECT_URI = 'http://localhost:3001/auth/google/callback'

// Scopes we need for Gmail IMAP
const GOOGLE_SCOPES = [
  'https://mail.google.com/', // Full Gmail access for IMAP
  'email', // Get user email
  'profile', // Get user profile
].join(' ')

// Store state tokens temporarily (in memory, short-lived)
const pendingStates = new Map<string, { createdAt: number }>()

// Clean up old states periodically
setInterval(() => {
  const now = Date.now()
  for (const [state, data] of pendingStates) {
    if (now - data.createdAt > 10 * 60 * 1000) { // 10 minutes
      pendingStates.delete(state)
    }
  }
}, 60 * 1000)

export function isGoogleOAuthConfigured(): boolean {
  const config = loadConfig()
  return !!(config.google?.clientId && config.google?.clientSecret)
}

export function getGoogleAuthUrl(): { url: string; state: string } | null {
  const config = loadConfig()
  
  if (!config.google?.clientId) {
    return null
  }

  // Generate random state for CSRF protection
  const state = crypto.randomBytes(32).toString('hex')
  pendingStates.set(state, { createdAt: Date.now() })

  const params = new URLSearchParams({
    client_id: config.google.clientId,
    redirect_uri: REDIRECT_URI,
    response_type: 'code',
    scope: GOOGLE_SCOPES,
    access_type: 'offline', // Get refresh token
    prompt: 'consent', // Always show consent screen to get refresh token
    state: state,
  })

  return {
    url: `${GOOGLE_AUTH_URL}?${params.toString()}`,
    state,
  }
}

export function validateState(state: string): boolean {
  if (pendingStates.has(state)) {
    pendingStates.delete(state)
    return true
  }
  return false
}

export async function exchangeCodeForTokens(code: string): Promise<{
  accessToken: string
  refreshToken: string
  expiresAt: Date
  email: string
} | null> {
  const config = loadConfig()
  
  if (!config.google?.clientId || !config.google?.clientSecret) {
    return null
  }

  try {
    // Exchange code for tokens
    const tokenResponse = await fetch(GOOGLE_TOKEN_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({
        code,
        client_id: config.google.clientId,
        client_secret: config.google.clientSecret,
        redirect_uri: REDIRECT_URI,
        grant_type: 'authorization_code',
      }),
    })

    if (!tokenResponse.ok) {
      const error = await tokenResponse.text()
      console.error('Token exchange failed:', error)
      return null
    }

    const tokens: TokenResponse = await tokenResponse.json()

    if (!tokens.refresh_token) {
      console.error('No refresh token received')
      return null
    }

    // Get user info
    const userResponse = await fetch('https://www.googleapis.com/oauth2/v2/userinfo', {
      headers: {
        Authorization: `Bearer ${tokens.access_token}`,
      },
    })

    if (!userResponse.ok) {
      console.error('Failed to get user info')
      return null
    }

    const userInfo = await userResponse.json()

    return {
      accessToken: tokens.access_token,
      refreshToken: tokens.refresh_token,
      expiresAt: new Date(Date.now() + tokens.expires_in * 1000),
      email: userInfo.email,
    }
  } catch (error) {
    console.error('OAuth error:', error)
    return null
  }
}

export async function refreshAccessToken(refreshToken: string): Promise<{
  accessToken: string
  expiresAt: Date
} | null> {
  const config = loadConfig()
  
  if (!config.google?.clientId || !config.google?.clientSecret) {
    return null
  }

  try {
    const response = await fetch(GOOGLE_TOKEN_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({
        refresh_token: refreshToken,
        client_id: config.google.clientId,
        client_secret: config.google.clientSecret,
        grant_type: 'refresh_token',
      }),
    })

    if (!response.ok) {
      console.error('Token refresh failed')
      return null
    }

    const tokens: TokenResponse = await response.json()

    return {
      accessToken: tokens.access_token,
      expiresAt: new Date(Date.now() + tokens.expires_in * 1000),
    }
  } catch (error) {
    console.error('Refresh error:', error)
    return null
  }
}

// Generate OAuth2 SASL string for IMAP XOAUTH2
export function generateXOAuth2Token(email: string, accessToken: string): string {
  const authString = `user=${email}\x01auth=Bearer ${accessToken}\x01\x01`
  return Buffer.from(authString).toString('base64')
}

