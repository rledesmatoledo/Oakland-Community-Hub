'use client'
import { Analytics } from '@vercel/analytics/next'

// Page visits only: origin + path. Query strings and #hashes are dropped, because
// some can identify someone (/?post=<id> can be their own anonymous post, and
// password-reset links carry sign-in codes). Every route is a fixed path, so the
// path itself never holds a username, email or zip code. No custom events.
function stripUrl(event) {
  try {
    const url = new URL(event.url)
    return { ...event, url: url.origin + url.pathname }
  } catch {
    return null   // can't tell what's in it, so don't send it
  }
}

export default function PrivateAnalytics() {
  return <Analytics beforeSend={stripUrl} />
}
