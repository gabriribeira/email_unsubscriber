export interface Account {
  id: number
  email: string
  provider: string
  auth_type: 'password' | 'oauth'
  imap_host: string
  imap_port: number
  created_at: string
  last_synced_at: string | null
}

export interface Subscription {
  id: number
  account_id: number
  account_email: string
  sender_email: string
  sender_name: string | null
  subject_sample: string | null
  unsubscribe_link: string | null
  unsubscribe_mailto: string | null
  email_count: number
  first_seen_at: string
  last_seen_at: string
  status: 'active' | 'unsubscribed' | 'blocked' | 'kept'
}

export interface Stats {
  total: number
  active: number
  unsubscribed: number
  blocked: number
  kept: number
}

export interface Provider {
  id: string
  name: string
  host: string
  port: number
}

// Future: OAuth support
// export interface AuthStatus {
//   google: boolean
// }
