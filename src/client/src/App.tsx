import { useState, useEffect } from 'react'
import { Header } from './components/Header'
import { Stats } from './components/Stats'
import { AccountManager } from './components/AccountManager'
import { SubscriptionList } from './components/SubscriptionList'
import { AddAccountModal } from './components/AddAccountModal'
import { Toast } from './components/Toast'
import type { Account, Subscription, Stats as StatsType } from './types'

export default function App() {
  const [accounts, setAccounts] = useState<Account[]>([])
  const [subscriptions, setSubscriptions] = useState<Subscription[]>([])
  const [stats, setStats] = useState<StatsType | null>(null)
  const [isAddAccountOpen, setIsAddAccountOpen] = useState(false)
  const [isLoading, setIsLoading] = useState(true)
  const [syncingAccountId, setSyncingAccountId] = useState<number | null>(null)
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null)

  // Fetch initial data
  useEffect(() => {
    fetchData()
  }, [])

  const fetchData = async () => {
    try {
      const [accountsRes, subscriptionsRes, statsRes] = await Promise.all([
        fetch('/api/accounts'),
        fetch('/api/subscriptions'),
        fetch('/api/subscriptions/stats'),
      ])

      const [accountsData, subscriptionsData, statsData] = await Promise.all([
        accountsRes.json(),
        subscriptionsRes.json(),
        statsRes.json(),
      ])

      setAccounts(accountsData)
      setSubscriptions(subscriptionsData)
      setStats(statsData)
    } catch (error) {
      console.error('Error fetching data:', error)
    } finally {
      setIsLoading(false)
    }
  }

  const handleAddAccount = async (accountData: {
    email: string
    password: string
    provider: string
    imap_host?: string
    imap_port?: number
  }) => {
    const response = await fetch('/api/accounts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(accountData),
    })

    if (!response.ok) {
      const error = await response.json()
      throw new Error(error.error || 'Failed to add account')
    }

    setIsAddAccountOpen(false)
    setToast({ message: 'Account added successfully!', type: 'success' })
    await fetchData()
  }

  const handleSyncAccount = async (accountId: number) => {
    setSyncingAccountId(accountId)
    try {
      const response = await fetch(`/api/accounts/${accountId}/sync`, { method: 'POST' })
      const result = await response.json()
      
      if (response.ok) {
        await fetchData()
        setToast({ message: 'Sync completed!', type: 'success' })
      } else {
        setToast({ message: result.error || 'Sync failed', type: 'error' })
      }
    } catch (error) {
      console.error('Error syncing account:', error)
      setToast({ message: 'Sync failed', type: 'error' })
    } finally {
      setSyncingAccountId(null)
    }
  }

  const handleDeleteAccount = async (accountId: number) => {
    if (!confirm('Are you sure you want to delete this account? All subscriptions will be removed.')) {
      return
    }

    try {
      await fetch(`/api/accounts/${accountId}`, { method: 'DELETE' })
      await fetchData()
      setToast({ message: 'Account deleted', type: 'success' })
    } catch (error) {
      console.error('Error deleting account:', error)
      setToast({ message: 'Failed to delete account', type: 'error' })
    }
  }

  const handleUnsubscribe = async (subscriptionId: number) => {
    try {
      const response = await fetch(`/api/subscriptions/${subscriptionId}/unsubscribe`, {
        method: 'POST',
      })
      const result = await response.json()

      if (!result.success && result.manualLink) {
        if (confirm(`Automatic unsubscribe failed. Open unsubscribe page manually?\n\n${result.error}`)) {
          window.open(result.manualLink, '_blank')
        }
      } else if (result.success) {
        setToast({ message: 'Unsubscribed successfully!', type: 'success' })
      }

      await fetchData()
      return result
    } catch (error) {
      console.error('Error unsubscribing:', error)
      setToast({ message: 'Failed to unsubscribe', type: 'error' })
      throw error
    }
  }

  const handleKeep = async (subscriptionId: number) => {
    try {
      await fetch(`/api/subscriptions/${subscriptionId}/keep`, { method: 'POST' })
      await fetchData()
    } catch (error) {
      console.error('Error marking as kept:', error)
    }
  }

  const handleRestore = async (subscriptionId: number) => {
    try {
      await fetch(`/api/subscriptions/${subscriptionId}/restore`, { method: 'POST' })
      await fetchData()
    } catch (error) {
      console.error('Error restoring:', error)
    }
  }

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="spinner mx-auto mb-4 text-indigo-500" style={{ width: 40, height: 40, borderWidth: 3 }} />
          <p className="text-zinc-400">Loading...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen">
      <Header />
      
      <main className="max-w-6xl mx-auto px-6 py-8">
        {/* Stats Section */}
        {stats && <Stats stats={stats} />}

        {/* Account Manager */}
        <AccountManager
          accounts={accounts}
          onAddAccount={() => setIsAddAccountOpen(true)}
          onSyncAccount={handleSyncAccount}
          onDeleteAccount={handleDeleteAccount}
          syncingAccountId={syncingAccountId}
        />

        {/* Subscription List */}
        <SubscriptionList
          subscriptions={subscriptions}
          onUnsubscribe={handleUnsubscribe}
          onKeep={handleKeep}
          onRestore={handleRestore}
        />
      </main>

      {/* Add Account Modal */}
      <AddAccountModal
        isOpen={isAddAccountOpen}
        onClose={() => setIsAddAccountOpen(false)}
        onSubmit={handleAddAccount}
      />

      {/* Toast notifications */}
      {toast && (
        <Toast
          message={toast.message}
          type={toast.type}
          onClose={() => setToast(null)}
        />
      )}
    </div>
  )
}
