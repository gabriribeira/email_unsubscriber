import { useState } from 'react'
import type { Subscription } from '../types'

interface EmailSample {
  id: number
  subject: string
  received_at: string
}

interface SubscriptionListProps {
  subscriptions: Subscription[]
  onUnsubscribe: (id: number) => Promise<any>
  onKeep: (id: number) => void
  onRestore: (id: number) => void
}

type FilterType = 'all' | 'active' | 'unsubscribed' | 'kept'

function getStatusBadge(status: Subscription['status']) {
  switch (status) {
    case 'active':
      return <span className="badge badge-active">Active</span>
    case 'unsubscribed':
      return <span className="badge badge-unsubscribed">Unsubscribed</span>
    case 'blocked':
      return <span className="badge badge-blocked">Blocked</span>
    case 'kept':
      return <span className="badge badge-kept">Kept</span>
  }
}

function getInitials(email: string, name?: string | null): string {
  if (name) {
    const parts = name.split(' ')
    if (parts.length >= 2) {
      return (parts[0][0] + parts[1][0]).toUpperCase()
    }
    return name.slice(0, 2).toUpperCase()
  }
  return email.slice(0, 2).toUpperCase()
}

function getColorForEmail(email: string): string {
  const colors = [
    'from-rose-500 to-orange-500',
    'from-amber-500 to-yellow-500',
    'from-emerald-500 to-teal-500',
    'from-cyan-500 to-blue-500',
    'from-indigo-500 to-purple-500',
    'from-purple-500 to-pink-500',
    'from-pink-500 to-rose-500',
  ]
  
  let hash = 0
  for (let i = 0; i < email.length; i++) {
    hash = email.charCodeAt(i) + ((hash << 5) - hash)
  }
  
  return colors[Math.abs(hash) % colors.length]
}

function formatDate(dateString: string): string {
  const date = new Date(dateString)
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
}

export function SubscriptionList({
  subscriptions,
  onUnsubscribe,
  onKeep,
  onRestore,
}: SubscriptionListProps) {
  const [filter, setFilter] = useState<FilterType>('all')
  const [search, setSearch] = useState('')
  const [loadingId, setLoadingId] = useState<number | null>(null)
  const [expandedId, setExpandedId] = useState<number | null>(null)
  const [emailSamples, setEmailSamples] = useState<Record<number, EmailSample[]>>({})
  const [loadingEmails, setLoadingEmails] = useState<number | null>(null)

  const filteredSubscriptions = subscriptions.filter((sub) => {
    if (filter !== 'all' && sub.status !== filter) {
      return false
    }
    
    if (search) {
      const searchLower = search.toLowerCase()
      return (
        sub.sender_email.toLowerCase().includes(searchLower) ||
        (sub.sender_name?.toLowerCase().includes(searchLower)) ||
        (sub.subject_sample?.toLowerCase().includes(searchLower))
      )
    }
    
    return true
  })

  const handleUnsubscribe = async (id: number) => {
    setLoadingId(id)
    try {
      await onUnsubscribe(id)
    } finally {
      setLoadingId(null)
    }
  }

  const handleToggleExpand = async (id: number) => {
    if (expandedId === id) {
      setExpandedId(null)
      return
    }
    
    setExpandedId(id)
    
    // Fetch email samples if not already loaded
    if (!emailSamples[id]) {
      setLoadingEmails(id)
      try {
        const response = await fetch(`/api/subscriptions/${id}/emails`)
        const data = await response.json()
        setEmailSamples(prev => ({ ...prev, [id]: data }))
      } catch (error) {
        console.error('Error fetching email samples:', error)
      } finally {
        setLoadingEmails(null)
      }
    }
  }

  const filterButtons: { label: string; value: FilterType; count: number }[] = [
    { label: 'All', value: 'all', count: subscriptions.length },
    { label: 'Active', value: 'active', count: subscriptions.filter(s => s.status === 'active').length },
    { label: 'Unsubscribed', value: 'unsubscribed', count: subscriptions.filter(s => s.status === 'unsubscribed').length },
    { label: 'Kept', value: 'kept', count: subscriptions.filter(s => s.status === 'kept').length },
  ]

  return (
    <section className="animate-fade-in" style={{ animationDelay: '0.2s' }}>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-4">
        <h2 className="text-lg font-semibold text-zinc-200">Subscriptions</h2>
        
        <div className="relative">
          <svg
            className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
          <input
            type="text"
            placeholder="Search subscriptions..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="input pl-10 w-full sm:w-64"
          />
        </div>
      </div>

      <div className="flex gap-2 mb-4 overflow-x-auto pb-2">
        {filterButtons.map((btn) => (
          <button
            key={btn.value}
            onClick={() => setFilter(btn.value)}
            className={`px-4 py-2 rounded-lg text-sm font-medium whitespace-nowrap transition-colors ${
              filter === btn.value
                ? 'bg-indigo-600 text-white'
                : 'bg-zinc-800 text-zinc-400 hover:bg-zinc-700 hover:text-zinc-200'
            }`}
          >
            {btn.label}
            <span className={`ml-2 px-1.5 py-0.5 rounded text-xs ${
              filter === btn.value ? 'bg-indigo-500' : 'bg-zinc-700'
            }`}>
              {btn.count}
            </span>
          </button>
        ))}
      </div>

      {filteredSubscriptions.length === 0 ? (
        <div className="glass-card p-8 text-center">
          <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-zinc-800 flex items-center justify-center">
            <svg className="w-8 h-8 text-zinc-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 13V6a2 2 0 00-2-2H6a2 2 0 00-2 2v7m16 0v5a2 2 0 01-2 2H6a2 2 0 01-2-2v-5m16 0h-2.586a1 1 0 00-.707.293l-2.414 2.414a1 1 0 01-.707.293h-3.172a1 1 0 01-.707-.293l-2.414-2.414A1 1 0 006.586 13H4" />
            </svg>
          </div>
          <h3 className="text-lg font-medium text-zinc-200 mb-2">
            {subscriptions.length === 0 ? 'No subscriptions found' : 'No matching subscriptions'}
          </h3>
          <p className="text-zinc-500">
            {subscriptions.length === 0
              ? 'Sync your email account to discover subscriptions'
              : 'Try adjusting your search or filter'}
          </p>
        </div>
      ) : (
        <div className="space-y-2 stagger-children">
          {filteredSubscriptions.map((subscription) => (
            <div
              key={subscription.id}
              className="glass-card overflow-hidden"
            >
              {/* Main row */}
              <div className="p-4 subscription-card">
                <div className="flex items-center gap-4">
                  {/* Expand button */}
                  <button
                    onClick={() => handleToggleExpand(subscription.id)}
                    className="p-1 text-zinc-500 hover:text-zinc-300 hover:bg-zinc-700 rounded transition-colors flex-shrink-0"
                    title="View email samples"
                  >
                    <svg 
                      className={`w-5 h-5 transition-transform ${expandedId === subscription.id ? 'rotate-90' : ''}`} 
                      fill="none" 
                      stroke="currentColor" 
                      viewBox="0 0 24 24"
                    >
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                    </svg>
                  </button>

                  {/* Avatar */}
                  <div className={`w-12 h-12 rounded-xl bg-gradient-to-br ${getColorForEmail(subscription.sender_email)} flex items-center justify-center text-white font-semibold text-sm flex-shrink-0`}>
                    {getInitials(subscription.sender_email, subscription.sender_name)}
                  </div>

                  {/* Info */}
                  <div className="flex-grow min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <h3 className="font-medium text-zinc-200 truncate">
                        {subscription.sender_name || subscription.sender_email}
                      </h3>
                      {getStatusBadge(subscription.status)}
                    </div>
                    <p className="text-sm text-zinc-500 truncate">
                      {subscription.sender_email}
                    </p>
                    {subscription.subject_sample && (
                      <p className="text-sm text-zinc-600 truncate mt-1">
                        "{subscription.subject_sample}"
                      </p>
                    )}
                  </div>

                  {/* Email count */}
                  <div className="text-right flex-shrink-0 hidden sm:block">
                    <p className="text-lg font-semibold text-zinc-300">{subscription.email_count}</p>
                    <p className="text-xs text-zinc-500">emails</p>
                  </div>

                  {/* Actions */}
                  <div className="flex items-center gap-2 flex-shrink-0">
                    {subscription.status === 'active' && (
                      <>
                        <button
                          onClick={() => handleUnsubscribe(subscription.id)}
                          disabled={loadingId === subscription.id}
                          className="btn-danger flex items-center gap-2"
                          title="Unsubscribe"
                        >
                          {loadingId === subscription.id ? (
                            <div className="spinner" />
                          ) : (
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M18.364 18.364A9 9 0 005.636 5.636m12.728 12.728A9 9 0 015.636 5.636m12.728 12.728L5.636 5.636" />
                            </svg>
                          )}
                          <span className="hidden sm:inline">Unsubscribe</span>
                        </button>
                        <button
                          onClick={() => onKeep(subscription.id)}
                          className="btn-secondary"
                          title="Keep this subscription"
                        >
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" />
                          </svg>
                        </button>
                      </>
                    )}
                    {(subscription.status === 'unsubscribed' || subscription.status === 'kept') && (
                      <button
                        onClick={() => onRestore(subscription.id)}
                        className="btn-secondary"
                        title="Restore to active"
                      >
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                        </svg>
                      </button>
                    )}
                    {subscription.unsubscribe_link && (
                      <a
                        href={subscription.unsubscribe_link}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="p-2 text-zinc-500 hover:text-zinc-300 hover:bg-zinc-700 rounded-lg transition-colors"
                        title="Open unsubscribe link"
                      >
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                        </svg>
                      </a>
                    )}
                  </div>
                </div>
              </div>

              {/* Expanded email samples */}
              {expandedId === subscription.id && (
                <div className="border-t border-zinc-700/50 bg-zinc-900/50 p-4">
                  <h4 className="text-sm font-medium text-zinc-400 mb-3">
                    Recent emails from this sender:
                  </h4>
                  
                  {loadingEmails === subscription.id ? (
                    <div className="flex items-center gap-2 text-zinc-500">
                      <div className="spinner" />
                      <span className="text-sm">Loading emails...</span>
                    </div>
                  ) : emailSamples[subscription.id]?.length > 0 ? (
                    <div className="space-y-2">
                      {emailSamples[subscription.id].map((email) => (
                        <div 
                          key={email.id}
                          className="flex items-center gap-3 p-2 rounded-lg bg-zinc-800/50 hover:bg-zinc-800 transition-colors"
                        >
                          <svg className="w-4 h-4 text-zinc-500 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                          </svg>
                          <span className="text-sm text-zinc-300 flex-grow truncate">
                            {email.subject || '(No subject)'}
                          </span>
                          <span className="text-xs text-zinc-500 flex-shrink-0">
                            {formatDate(email.received_at)}
                          </span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-sm text-zinc-500">No email samples found. Try syncing again.</p>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </section>
  )
}
