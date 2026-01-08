# 📧 Email Subscriptions Cleaner

A local, privacy-focused tool to manage and unsubscribe from email subscriptions. Similar to "Leave Me Alone" but runs entirely on your machine—no servers, no fees, just you and your inbox.

## ✨ Features

- **See all subscriptions in one place** — Scans your inbox and finds newsletters and marketing emails
- **One-click unsubscribe** — Automatically follows unsubscribe links
- **Preview emails before unsubscribing** — Expand any subscription to see recent email subjects
- **Multiple accounts** — Connect Gmail, Outlook, Yahoo, iCloud, and any IMAP provider
- **Keep what you love** — Mark subscriptions you want to keep
- **100% local & private** — All data stays on your machine

## 🚀 Quick Start

### Prerequisites

- [Node.js](https://nodejs.org/) 18+

### Installation

```bash
# Clone the repository
git clone https://github.com/yourusername/email-subscriptions-cleaner.git
cd email-subscriptions-cleaner

# Install dependencies
npm install

# Start the app
npm run dev
```

Open [http://localhost:5173](http://localhost:5173) in your browser.

---

## 📬 Connecting Your Email

### Gmail

1. Enable 2-Factor Authentication on your Google account
2. Go to [myaccount.google.com/apppasswords](https://myaccount.google.com/apppasswords)
3. Create a new app password (select "Mail")
4. In the app, click **"Add with Password"**
5. Enter your Gmail and the 16-character app password

### Outlook / Hotmail

1. Go to [account.microsoft.com/security](https://account.microsoft.com/security)
2. Create an app password (if you have 2FA) or use your regular password
3. In the app, select "Outlook" and enter your credentials

### Yahoo

1. Go to Account Security → Generate app password
2. Use that password in the app

### iCloud

1. Go to [appleid.apple.com](https://appleid.apple.com) → App-Specific Passwords
2. Generate a password and use it in the app

### Other Providers

Select "Custom" and enter:
- **IMAP Host**: Usually `imap.provider.com`
- **Port**: Usually `993`

---

## 🔧 How It Works

1. **Add** your email account with an app password
2. **Sync** to scan your inbox (~2000 recent emails)
3. **Review** — Click the arrow ▶ to see sample emails from each sender
4. **Decide** — Unsubscribe or mark as "Keep"

### Unsubscribe Methods

The app uses standard email unsubscribe methods:
- **One-Click Unsubscribe** (RFC 8058) — Instant, automatic
- **Unsubscribe Link** — Opens in browser if confirmation needed

---

## 🔮 Future: Google OAuth

> **Note:** OAuth support is planned for a future release. Currently, the app uses App Passwords which are secure and work great for local tools.
>
> OAuth would allow "Sign in with Google" but requires each user to create their own Google Cloud project (Google doesn't allow sharing OAuth credentials for local apps). App Passwords are simpler and just as secure for personal use.

---

## 🗃️ Data Storage

All data is stored locally in `./data/subscriptions.db`:
- Email accounts & credentials
- Discovered subscriptions
- Email samples for preview

**Security note:** App passwords are stored locally in plain text. This is a local-only tool—never expose this database.

---

## 🛠️ Development

```bash
npm run dev      # Development with hot reload
npm run build    # Build for production
npm start        # Start production server
```

### Project Structure

```
├── src/
│   ├── client/          # React frontend
│   └── server/          # Express backend
├── data/                # SQLite database (gitignored)
├── config.json          # OAuth config (gitignored, optional)
└── package.json
```

---

## 🔒 Privacy

- **100% local** — No data sent to external servers
- **No analytics** — No tracking
- **Open source** — Audit the code
- **Read-only** — Only reads emails, never deletes them

---

## 📄 License

MIT License
