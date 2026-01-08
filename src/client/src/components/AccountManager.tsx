import type { Account } from '../types'

interface AccountManagerProps {
  accounts: Account[]
  onAddAccount: () => void
  onSyncAccount: (id: number) => void
  onDeleteAccount: (id: number) => void
  syncingAccountId: number | null
}

function formatDate(dateString: string | null): string {
  if (!dateString) return 'Never'
  const date = new Date(dateString)
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function getProviderIcon(provider: string): JSX.Element {
  const iconClass = "w-5 h-5"
  
  switch (provider.toLowerCase()) {
    case 'gmail':
      return (
        <svg className={iconClass} viewBox="0 0 24 24" fill="currentColor">
          <path d="M24 5.457v13.909c0 .904-.732 1.636-1.636 1.636h-3.819V11.73L12 16.64l-6.545-4.91v9.273H1.636A1.636 1.636 0 0 1 0 19.366V5.457c0-2.023 2.309-3.178 3.927-1.964L5.455 4.64 12 9.548l6.545-4.91 1.528-1.145C21.69 2.28 24 3.434 24 5.457z"/>
        </svg>
      )
    case 'outlook':
      return (
        <svg className={iconClass} viewBox="0 0 24 24" fill="currentColor">
          <path d="M24 7.387v10.478c0 .23-.08.424-.238.576-.158.154-.352.23-.58.23h-8.547v-6.959l1.6 1.229c.102.086.224.128.367.128.142 0 .264-.042.367-.128l6.793-5.21a.63.63 0 0 1 .238.062zm-.238-1.544c.158.152.238.346.238.576v.041l-7.607 5.834-1.6-1.229V4.73h8.389c.228 0 .422.077.58.23v.883zM14.182 10.693v7.037H0V6.882l6.6 5.064c.103.086.225.128.368.128.142 0 .264-.042.367-.128l6.847-5.253v3.999zM14.182 4.73v1.545l-7.214 5.536L0 6.113V4.73h14.182z"/>
        </svg>
      )
    default:
      return (
        <svg className={iconClass} fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
        </svg>
      )
  }
}

function getAuthBadge(authType: 'password' | 'oauth'): JSX.Element {
  if (authType === 'oauth') {
    return (
      <span className="ml-2 px-1.5 py-0.5 text-xs font-medium rounded bg-emerald-900/50 text-emerald-400 border border-emerald-800">
        OAuth
      </span>
    )
  }
  return (
    <span className="ml-2 px-1.5 py-0.5 text-xs font-medium rounded bg-amber-900/50 text-amber-400 border border-amber-800">
      App Password
    </span>
  )
}

export function AccountManager({
  accounts,
  onAddAccount,
  onSyncAccount,
  onDeleteAccount,
  syncingAccountId,
}: AccountManagerProps) {
  return (
    <section className="mb-8 animate-fade-in" style={{ animationDelay: '0.1s' }}>
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-lg font-semibold text-zinc-200">Email Accounts</h2>
        {accounts.length > 0 && (
          <button onClick={onAddAccount} className="btn-secondary flex items-center gap-2">
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
            </svg>
            Add Account
          </button>
        )}
      </div>

      {accounts.length === 0 ? (
        <div className="glass-card p-8 text-center">
          <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center">
            <svg className="w-8 h-8 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
            </svg>
          </div>
          <h3 className="text-xl font-semibold text-zinc-100 mb-2">Connect Your Email</h3>
          <p className="text-zinc-400 mb-6 max-w-sm mx-auto">
            Add your Gmail, Outlook, or other email account to start cleaning up your subscriptions.
          </p>
          <button onClick={onAddAccount} className="btn-primary px-6 py-3 text-base">
            <svg className="w-5 h-5 mr-2 inline" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
            </svg>
            Add Email Account
          </button>
          <p className="text-xs text-zinc-500 mt-4">
            Takes ~2 minutes • Uses app password (secure & revocable)
          </p>
        </div>
      ) : (
        <div className="grid gap-3">
          {accounts.map((account) => (
            <div
              key={account.id}
              className="glass-card p-4 flex items-center justify-between group hover:border-zinc-600 transition-colors"
            >
              <div className="flex items-center gap-4">
                <div className="w-10 h-10 rounded-lg bg-zinc-800 flex items-center justify-center text-zinc-400">
                  {getProviderIcon(account.provider)}
                </div>
                <div>
                  <div className="flex items-center">
                    <p className="font-medium text-zinc-200">{account.email}</p>
                    {getAuthBadge(account.auth_type)}
                  </div>
                  <p className="text-sm text-zinc-500">
                    Last synced: {formatDate(account.last_synced_at)}
                  </p>
                </div>
              </div>
              
              <div className="flex items-center gap-2">
                <button
                  onClick={() => onSyncAccount(account.id)}
                  disabled={syncingAccountId === account.id}
                  className="btn-secondary flex items-center gap-2"
                >
                  {syncingAccountId === account.id ? (
                    <>
                      <div className="spinner" />
                      Syncing...
                    </>
                  ) : (
                    <>
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                      </svg>
                      Sync
                    </>
                  )}
                </button>
                <button
                  onClick={() => onDeleteAccount(account.id)}
                  className="p-2 text-zinc-500 hover:text-rose-400 hover:bg-rose-500/10 rounded-lg transition-colors"
                  title="Delete account"
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                  </svg>
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  )
}
