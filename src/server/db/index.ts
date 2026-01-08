import Database from 'better-sqlite3'
import path from 'path'
import { fileURLToPath } from 'url'
import fs from 'fs'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const dataDir = path.join(__dirname, '../../../data')
const dbPath = path.join(dataDir, 'subscriptions.db')

// Ensure data directory exists
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true })
}

export const db = new Database(dbPath)

// Initialize database - create tables
function createTables() {
  // Enable foreign keys
  db.pragma('foreign_keys = ON')

  // Create accounts table (supports both OAuth and password auth)
  db.exec(`
    CREATE TABLE IF NOT EXISTS accounts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT NOT NULL UNIQUE,
      provider TEXT NOT NULL,
      auth_type TEXT NOT NULL DEFAULT 'password' CHECK(auth_type IN ('password', 'oauth')),
      imap_host TEXT NOT NULL,
      imap_port INTEGER NOT NULL DEFAULT 993,
      -- Password auth fields
      password TEXT,
      -- OAuth fields
      access_token TEXT,
      refresh_token TEXT,
      token_expires_at TEXT,
      -- Timestamps
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      last_synced_at TEXT
    )
  `)

  // Create subscriptions table
  db.exec(`
    CREATE TABLE IF NOT EXISTS subscriptions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      account_id INTEGER NOT NULL,
      sender_email TEXT NOT NULL,
      sender_name TEXT,
      subject_sample TEXT,
      unsubscribe_link TEXT,
      unsubscribe_mailto TEXT,
      email_count INTEGER DEFAULT 1,
      first_seen_at TEXT DEFAULT CURRENT_TIMESTAMP,
      last_seen_at TEXT DEFAULT CURRENT_TIMESTAMP,
      status TEXT DEFAULT 'active' CHECK(status IN ('active', 'unsubscribed', 'blocked', 'kept')),
      FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE,
      UNIQUE(account_id, sender_email)
    )
  `)

  // Create unsubscribe_log table
  db.exec(`
    CREATE TABLE IF NOT EXISTS unsubscribe_log (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      subscription_id INTEGER NOT NULL,
      method TEXT NOT NULL,
      success INTEGER NOT NULL,
      error_message TEXT,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (subscription_id) REFERENCES subscriptions(id) ON DELETE CASCADE
    )
  `)

  // Create email_samples table to store sample emails for each subscription
  db.exec(`
    CREATE TABLE IF NOT EXISTS email_samples (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      subscription_id INTEGER NOT NULL,
      subject TEXT,
      received_at TEXT,
      FOREIGN KEY (subscription_id) REFERENCES subscriptions(id) ON DELETE CASCADE
    )
  `)

  // Create indexes for performance
  db.exec(`
    CREATE INDEX IF NOT EXISTS idx_subscriptions_account ON subscriptions(account_id);
    CREATE INDEX IF NOT EXISTS idx_subscriptions_status ON subscriptions(status);
    CREATE INDEX IF NOT EXISTS idx_subscriptions_sender ON subscriptions(sender_email);
    CREATE INDEX IF NOT EXISTS idx_email_samples_subscription ON email_samples(subscription_id);
  `)

  // Migration: Add new columns if they don't exist (for existing databases)
  try {
    db.exec(`ALTER TABLE accounts ADD COLUMN auth_type TEXT NOT NULL DEFAULT 'password' CHECK(auth_type IN ('password', 'oauth'))`)
  } catch (e) {
    // Column already exists
  }
  try {
    db.exec(`ALTER TABLE accounts ADD COLUMN access_token TEXT`)
  } catch (e) {
    // Column already exists
  }
  try {
    db.exec(`ALTER TABLE accounts ADD COLUMN refresh_token TEXT`)
  } catch (e) {
    // Column already exists
  }
  try {
    db.exec(`ALTER TABLE accounts ADD COLUMN token_expires_at TEXT`)
  } catch (e) {
    // Column already exists
  }
}

// Create tables immediately on module load
createTables()
console.log('📦 Database initialized')

// Now we can safely prepare statements after tables exist
export const accountQueries = {
  getAll: db.prepare(`
    SELECT id, email, provider, auth_type, imap_host, imap_port, created_at, last_synced_at 
    FROM accounts
  `),
  getById: db.prepare('SELECT * FROM accounts WHERE id = ?'),
  getByEmail: db.prepare('SELECT * FROM accounts WHERE email = ?'),
  
  // Insert with password auth
  insertWithPassword: db.prepare(`
    INSERT INTO accounts (email, provider, auth_type, imap_host, imap_port, password)
    VALUES (@email, @provider, 'password', @imap_host, @imap_port, @password)
  `),
  
  // Insert with OAuth
  insertWithOAuth: db.prepare(`
    INSERT INTO accounts (email, provider, auth_type, imap_host, imap_port, access_token, refresh_token, token_expires_at)
    VALUES (@email, @provider, 'oauth', @imap_host, @imap_port, @access_token, @refresh_token, @token_expires_at)
  `),
  
  // Update OAuth tokens
  updateTokens: db.prepare(`
    UPDATE accounts 
    SET access_token = @access_token, token_expires_at = @token_expires_at
    WHERE id = @id
  `),
  
  updateLastSynced: db.prepare('UPDATE accounts SET last_synced_at = CURRENT_TIMESTAMP WHERE id = ?'),
  delete: db.prepare('DELETE FROM accounts WHERE id = ?'),
}

export const subscriptionQueries = {
  getAll: db.prepare(`
    SELECT s.*, a.email as account_email 
    FROM subscriptions s 
    JOIN accounts a ON s.account_id = a.id 
    ORDER BY s.email_count DESC
  `),
  getByAccount: db.prepare(`
    SELECT * FROM subscriptions WHERE account_id = ? ORDER BY email_count DESC
  `),
  getById: db.prepare('SELECT * FROM subscriptions WHERE id = ?'),
  getByAccountAndSender: db.prepare('SELECT * FROM subscriptions WHERE account_id = ? AND sender_email = ?'),
  
  insert: db.prepare(`
    INSERT INTO subscriptions (account_id, sender_email, sender_name, subject_sample, unsubscribe_link, unsubscribe_mailto)
    VALUES (@account_id, @sender_email, @sender_name, @subject_sample, @unsubscribe_link, @unsubscribe_mailto)
  `),
  
  update: db.prepare(`
    UPDATE subscriptions 
    SET email_count = email_count + 1, 
        last_seen_at = CURRENT_TIMESTAMP,
        subject_sample = COALESCE(@subject_sample, subject_sample),
        unsubscribe_link = COALESCE(@unsubscribe_link, unsubscribe_link),
        unsubscribe_mailto = COALESCE(@unsubscribe_mailto, unsubscribe_mailto)
    WHERE id = ?
  `),
  
  updateStatus: db.prepare('UPDATE subscriptions SET status = ? WHERE id = ?'),
  
  getStats: db.prepare(`
    SELECT 
      COUNT(*) as total,
      SUM(CASE WHEN status = 'active' THEN 1 ELSE 0 END) as active,
      SUM(CASE WHEN status = 'unsubscribed' THEN 1 ELSE 0 END) as unsubscribed,
      SUM(CASE WHEN status = 'blocked' THEN 1 ELSE 0 END) as blocked,
      SUM(CASE WHEN status = 'kept' THEN 1 ELSE 0 END) as kept
    FROM subscriptions
  `),
}

export const logQueries = {
  insert: db.prepare(`
    INSERT INTO unsubscribe_log (subscription_id, method, success, error_message)
    VALUES (@subscription_id, @method, @success, @error_message)
  `),
  getBySubscription: db.prepare('SELECT * FROM unsubscribe_log WHERE subscription_id = ? ORDER BY created_at DESC'),
}

export const emailSampleQueries = {
  insert: db.prepare(`
    INSERT INTO email_samples (subscription_id, subject, received_at)
    VALUES (@subscription_id, @subject, @received_at)
  `),
  getBySubscription: db.prepare(`
    SELECT * FROM email_samples WHERE subscription_id = ? ORDER BY received_at DESC LIMIT 10
  `),
  countBySubscription: db.prepare(`
    SELECT COUNT(*) as count FROM email_samples WHERE subscription_id = ?
  `),
  deleteOldest: db.prepare(`
    DELETE FROM email_samples WHERE subscription_id = ? AND id NOT IN (
      SELECT id FROM email_samples WHERE subscription_id = ? ORDER BY received_at DESC LIMIT 10
    )
  `),
}

// Export a no-op init function for backwards compatibility
export function initDatabase() {
  // Tables are already created on module load
}
