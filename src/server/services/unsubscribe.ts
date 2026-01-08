import nodemailer from 'nodemailer'
import { accountQueries } from '../db/index.js'

interface Subscription {
  id: number
  account_id: number
  sender_email: string
  sender_name?: string
  unsubscribe_link?: string
  unsubscribe_mailto?: string
}

interface UnsubscribeResult {
  success: boolean
  method: 'http' | 'mailto' | 'manual'
  error?: string
}

// Execute unsubscribe via HTTP link (RFC 8058 one-click)
async function unsubscribeViaHttp(link: string): Promise<UnsubscribeResult> {
  try {
    // First, try a POST request (RFC 8058 one-click unsubscribe)
    const postResponse = await fetch(link, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: 'List-Unsubscribe=One-Click',
      redirect: 'follow',
    })

    if (postResponse.ok) {
      return { success: true, method: 'http' }
    }

    // If POST fails, try GET (older unsubscribe links)
    const getResponse = await fetch(link, {
      method: 'GET',
      redirect: 'follow',
    })

    if (getResponse.ok) {
      return { success: true, method: 'http' }
    }

    // Some unsubscribe pages need user interaction
    // Return the link for manual unsubscribe
    return {
      success: false,
      method: 'http',
      error: `Automatic unsubscribe failed (status ${getResponse.status}). The unsubscribe page may require confirmation.`,
    }
  } catch (error: any) {
    return {
      success: false,
      method: 'http',
      error: `Network error: ${error.message}`,
    }
  }
}

// Execute unsubscribe via mailto link
async function unsubscribeViaMailto(
  mailto: string,
  account: any
): Promise<UnsubscribeResult> {
  try {
    // Parse mailto link
    // Format: mailto:unsub@example.com?subject=Unsubscribe&body=...
    const url = new URL(mailto)
    const toAddress = url.pathname
    const subject = url.searchParams.get('subject') || 'Unsubscribe'
    const body = url.searchParams.get('body') || ''

    // For mailto unsubscribes, we need the user's email credentials
    // This is a simplified version - in production you'd use proper SMTP
    
    // Note: Most email providers require app-specific passwords for SMTP
    // This may not work for all providers without additional setup
    
    // Try to determine SMTP settings from IMAP settings
    const smtpHost = account.imap_host.replace('imap.', 'smtp.')
    
    const transporter = nodemailer.createTransport({
      host: smtpHost,
      port: 587,
      secure: false,
      auth: {
        user: account.email,
        pass: account.password,
      },
    })

    await transporter.sendMail({
      from: account.email,
      to: toAddress,
      subject: subject,
      text: body || 'Please unsubscribe me from this mailing list.',
    })

    return { success: true, method: 'mailto' }
  } catch (error: any) {
    return {
      success: false,
      method: 'mailto',
      error: `Failed to send unsubscribe email: ${error.message}`,
    }
  }
}

// Main unsubscribe function
export async function executeUnsubscribe(subscription: Subscription): Promise<UnsubscribeResult> {
  // Prefer HTTP link (more reliable, no email needed)
  if (subscription.unsubscribe_link) {
    const result = await unsubscribeViaHttp(subscription.unsubscribe_link)
    
    // If HTTP worked, return success
    if (result.success) {
      return result
    }
    
    // If HTTP failed but we have mailto, try that
    if (subscription.unsubscribe_mailto) {
      const account = accountQueries.getById.get(subscription.account_id)
      if (account) {
        const mailtoResult = await unsubscribeViaMailto(subscription.unsubscribe_mailto, account)
        if (mailtoResult.success) {
          return mailtoResult
        }
      }
    }
    
    // Return the HTTP failure with link for manual action
    return result
  }

  // Only mailto available
  if (subscription.unsubscribe_mailto) {
    const account = accountQueries.getById.get(subscription.account_id)
    if (account) {
      return await unsubscribeViaMailto(subscription.unsubscribe_mailto, account)
    }
    return {
      success: false,
      method: 'mailto',
      error: 'Account not found for sending unsubscribe email',
    }
  }

  // No unsubscribe method available
  return {
    success: false,
    method: 'manual',
    error: 'No unsubscribe link or email found. You may need to unsubscribe manually.',
  }
}

