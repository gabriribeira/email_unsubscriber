import type { Stats as StatsType } from '../types'

interface StatsProps {
  stats: StatsType
}

export function Stats({ stats }: StatsProps) {
  const statItems = [
    {
      label: 'Total Subscriptions',
      value: stats.total,
      icon: (
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
        </svg>
      ),
      color: 'text-zinc-400',
      bgColor: 'bg-zinc-800',
    },
    {
      label: 'Active',
      value: stats.active,
      icon: (
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 13V6a2 2 0 00-2-2H6a2 2 0 00-2 2v7m16 0v5a2 2 0 01-2 2H6a2 2 0 01-2-2v-5m16 0h-2.586a1 1 0 00-.707.293l-2.414 2.414a1 1 0 01-.707.293h-3.172a1 1 0 01-.707-.293l-2.414-2.414A1 1 0 006.586 13H4" />
        </svg>
      ),
      color: 'text-amber-400',
      bgColor: 'bg-amber-900/30',
    },
    {
      label: 'Unsubscribed',
      value: stats.unsubscribed,
      icon: (
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
        </svg>
      ),
      color: 'text-emerald-400',
      bgColor: 'bg-emerald-900/30',
    },
    {
      label: 'Kept',
      value: stats.kept,
      icon: (
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" />
        </svg>
      ),
      color: 'text-indigo-400',
      bgColor: 'bg-indigo-900/30',
    },
  ]

  return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8 stagger-children">
      {statItems.map((item) => (
        <div
          key={item.label}
          className="glass-card p-4 flex items-center gap-4"
        >
          <div className={`w-12 h-12 rounded-xl ${item.bgColor} flex items-center justify-center ${item.color}`}>
            {item.icon}
          </div>
          <div>
            <p className="text-2xl font-semibold text-zinc-100">{item.value}</p>
            <p className="text-sm text-zinc-500">{item.label}</p>
          </div>
        </div>
      ))}
    </div>
  )
}

