import { Router } from 'express'
import { accountQueries } from '../db/index.js'
import {
  isGoogleOAuthConfigured,
  getGoogleAuthUrl,
  validateState,
  exchangeCodeForTokens,
} from '../services/oauth.js'

export const authRouter = Router()

// Frontend URL for redirects (in dev it's Vite, in prod it's served by Express)
const FRONTEND_URL = process.env.NODE_ENV === 'production' ? '' : 'http://localhost:5173'

// GET /auth/status - Check if OAuth is configured
authRouter.get('/status', (_, res) => {
  res.json({
    google: isGoogleOAuthConfigured(),
  })
})

// GET /auth/google - Start Google OAuth flow
authRouter.get('/google', (_, res) => {
  const auth = getGoogleAuthUrl()
  
  if (!auth) {
    return res.status(400).json({
      error: 'Google OAuth not configured. Please add your credentials to config.json',
    })
  }

  // Redirect to Google's consent screen
  res.redirect(auth.url)
})

// GET /auth/google/callback - Handle Google OAuth callback
authRouter.get('/google/callback', async (req, res) => {
  const { code, state, error } = req.query

  // Handle errors from Google
  if (error) {
    return res.redirect(`${FRONTEND_URL}/?error=${encodeURIComponent(error as string)}`)
  }

  // Validate state to prevent CSRF
  if (!state || !validateState(state as string)) {
    return res.redirect(`${FRONTEND_URL}/?error=invalid_state`)
  }

  if (!code) {
    return res.redirect(`${FRONTEND_URL}/?error=no_code`)
  }

  try {
    // Exchange code for tokens
    const result = await exchangeCodeForTokens(code as string)

    if (!result) {
      return res.redirect(`${FRONTEND_URL}/?error=token_exchange_failed`)
    }

    // Check if account already exists
    const existing = accountQueries.getByEmail.get(result.email) as any

    if (existing) {
      // Update existing account with new tokens
      accountQueries.updateTokens.run({
        id: existing.id,
        access_token: result.accessToken,
        token_expires_at: result.expiresAt.toISOString(),
      })
      
      return res.redirect(`${FRONTEND_URL}/?success=account_updated`)
    }

    // Create new account
    accountQueries.insertWithOAuth.run({
      email: result.email,
      provider: 'gmail',
      imap_host: 'imap.gmail.com',
      imap_port: 993,
      access_token: result.accessToken,
      refresh_token: result.refreshToken,
      token_expires_at: result.expiresAt.toISOString(),
    })

    return res.redirect(`${FRONTEND_URL}/?success=account_added`)
  } catch (error) {
    console.error('OAuth callback error:', error)
    return res.redirect(`${FRONTEND_URL}/?error=callback_failed`)
  }
})

