import { useState, useEffect } from 'react'
import type { Provider } from '../types'

interface AddAccountModalProps {
  isOpen: boolean
  onClose: () => void
  onSubmit: (data: {
    email: string
    password: string
    provider: string
    imap_host?: string
    imap_port?: number
  }) => Promise<void>
}

const PROVIDER_GUIDES: Record<string, { url: string; steps: string[] }> = {
  gmail: {
    url: 'https://myaccount.google.com/apppasswords',
    steps: [
      'Click the button above to open Google App Passwords',
      'Sign in if prompted (2FA must be enabled)',
      'Enter an app name like "Email Cleaner"',
      'Click "Create" to generate your password',
      'Copy the 16-character password shown',
      'Paste it below (spaces don\'t matter)!',
    ],
  },
  outlook: {
    url: 'https://account.live.com/proofs/AppPassword',
    steps: [
      'Click the link above to open Microsoft App Passwords',
      'Sign in if prompted',
      'Click "Create a new app password"',
      'Copy the generated password',
      'Paste it below!',
    ],
  },
  yahoo: {
    url: 'https://login.yahoo.com/myaccount/security/app-password',
    steps: [
      'Click the link above to open Yahoo App Passwords',
      'Sign in if prompted',
      'Enter "Email Cleaner" as the app name',
      'Click "Generate password"',
      'Copy the password and paste it below!',
    ],
  },
  icloud: {
    url: 'https://appleid.apple.com/account/manage/section/security',
    steps: [
      'Click the link above to open Apple ID',
      'Sign in if prompted',
      'Under "App-Specific Passwords", click "+"',
      'Enter "Email Cleaner" as the label',
      'Copy the password and paste it below!',
    ],
  },
}

export function AddAccountModal({ isOpen, onClose, onSubmit }: AddAccountModalProps) {
  const [providers, setProviders] = useState<Provider[]>([])
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [provider, setProvider] = useState('gmail')
  const [customHost, setCustomHost] = useState('')
  const [customPort, setCustomPort] = useState('993')
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [showGuide, setShowGuide] = useState(true)

  useEffect(() => {
    fetch('/api/accounts/providers')
      .then((res) => res.json())
      .then(setProviders)
      .catch(console.error)
  }, [])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsLoading(true)
    setError(null)

    try {
      await onSubmit({
        email,
        password,
        provider,
        imap_host: provider === 'custom' ? customHost : undefined,
        imap_port: provider === 'custom' ? parseInt(customPort) : undefined,
      })
      setEmail('')
      setPassword('')
      setProvider('gmail')
      setCustomHost('')
      setCustomPort('993')
    } catch (err: any) {
      setError(err.message || 'Failed to add account')
    } finally {
      setIsLoading(false)
    }
  }

  if (!isOpen) return null

  const selectedProvider = providers.find((p) => p.id === provider)
  const guide = PROVIDER_GUIDES[provider]

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="absolute inset-0 bg-black/60 backdrop-blur-sm"
        onClick={onClose}
      />

      <div className="relative w-full max-w-lg glass-card p-6 animate-fade-in max-h-[90vh] overflow-y-auto">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-2 text-zinc-500 hover:text-zinc-300 hover:bg-zinc-700 rounded-lg transition-colors"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>

        <h2 className="text-xl font-semibold text-zinc-100 mb-2">Add Email Account</h2>
        <p className="text-sm text-zinc-500 mb-6">Connect using an app password (secure & easy)</p>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Provider select */}
          <div>
            <label className="input-label">Email Provider</label>
            <select
              value={provider}
              onChange={(e) => {
                setProvider(e.target.value)
                setShowGuide(true)
              }}
              className="input"
            >
              {providers.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>

          {/* Step-by-step guide */}
          {guide && showGuide && (
            <div className="p-4 bg-indigo-950/30 border border-indigo-800/50 rounded-lg">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-sm font-medium text-indigo-300 flex items-center gap-2">
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  How to get your app password
                </h3>
                <button
                  type="button"
                  onClick={() => setShowGuide(false)}
                  className="text-xs text-zinc-500 hover:text-zinc-400"
                >
                  Hide
                </button>
              </div>
              
              {/* Direct link button */}
              <a
                href={guide.url}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-center gap-2 w-full px-4 py-2.5 mb-4 bg-indigo-600 hover:bg-indigo-500 text-white font-medium rounded-lg transition-colors"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                </svg>
                Open {provider.charAt(0).toUpperCase() + provider.slice(1)} App Passwords
              </a>

              {/* Steps */}
              <ol className="space-y-2">
                {guide.steps.map((step, index) => (
                  <li key={index} className="flex gap-3 text-sm">
                    <span className="flex-shrink-0 w-5 h-5 rounded-full bg-indigo-900/50 text-indigo-400 flex items-center justify-center text-xs font-medium">
                      {index + 1}
                    </span>
                    <span className="text-zinc-400">{step}</span>
                  </li>
                ))}
              </ol>
            </div>
          )}

          {!showGuide && guide && (
            <button
              type="button"
              onClick={() => setShowGuide(true)}
              className="text-sm text-indigo-400 hover:text-indigo-300 flex items-center gap-1"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              Show setup guide
            </button>
          )}

          {/* Email */}
          <div>
            <label className="input-label">Email Address</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="input"
              required
            />
          </div>

          {/* Password */}
          <div>
            <label className="input-label">App Password</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="xxxx xxxx xxxx xxxx"
              className="input font-mono tracking-wider"
              required
            />
            <p className="mt-1.5 text-xs text-zinc-500">
              Paste the app password you generated above (spaces are optional)
            </p>
          </div>

          {/* Custom IMAP settings */}
          {provider === 'custom' && (
            <>
              <div>
                <label className="input-label">IMAP Host</label>
                <input
                  type="text"
                  value={customHost}
                  onChange={(e) => setCustomHost(e.target.value)}
                  placeholder="imap.example.com"
                  className="input"
                  required
                />
              </div>
              <div>
                <label className="input-label">IMAP Port</label>
                <input
                  type="number"
                  value={customPort}
                  onChange={(e) => setCustomPort(e.target.value)}
                  placeholder="993"
                  className="input"
                  required
                />
              </div>
            </>
          )}

          {/* IMAP info */}
          {provider !== 'custom' && selectedProvider && (
            <div className="p-3 bg-zinc-800/50 rounded-lg">
              <p className="text-xs text-zinc-500">
                Server: <span className="text-zinc-400 font-mono">{selectedProvider.host}:{selectedProvider.port}</span>
              </p>
            </div>
          )}

          {/* Error */}
          {error && (
            <div className="p-3 bg-rose-500/10 border border-rose-500/20 rounded-lg">
              <p className="text-sm text-rose-400">{error}</p>
            </div>
          )}

          {/* Submit */}
          <div className="flex gap-3 pt-2">
            <button type="button" onClick={onClose} className="btn-secondary flex-1">
              Cancel
            </button>
            <button
              type="submit"
              disabled={isLoading}
              className="btn-primary flex-1 flex items-center justify-center gap-2"
            >
              {isLoading ? (
                <>
                  <div className="spinner" />
                  Connecting...
                </>
              ) : (
                <>
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                  </svg>
                  Connect Account
                </>
              )}
            </button>
          </div>
        </form>

        {/* Security note */}
        <div className="mt-6 pt-4 border-t border-zinc-700">
          <div className="flex items-start gap-3">
            <svg className="w-5 h-5 text-emerald-500 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
            </svg>
            <div>
              <p className="text-sm font-medium text-zinc-300">Your data stays local</p>
              <p className="text-xs text-zinc-500 mt-1">
                App passwords are stored locally and can be revoked anytime from your email provider's security settings.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
