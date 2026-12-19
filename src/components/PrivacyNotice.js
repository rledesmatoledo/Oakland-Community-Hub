'use client'
import { useLanguage } from '@/i18n/LanguageProvider'
import { useState } from 'react'
import Link from 'next/link'
import { rich } from '@/i18n/rich'

// Shown once, until dismissed. A new notice gets a new key.
const STORAGE_KEY = 'privacyNotice-2026-12-19-notifications'

function wasDismissed() {
  try {
    return window.localStorage.getItem(STORAGE_KEY) === 'dismissed'
  } catch {
    return false
  }
}

// Top of the Feed. Only rendered on the client, after sign-in, so it can read localStorage on mount.
export default function PrivacyNotice() {
  const { t } = useLanguage()
  const [dismissed, setDismissed] = useState(wasDismissed)
  if (dismissed) return null

  function dismiss() {
    setDismissed(true)
    try {
      window.localStorage.setItem(STORAGE_KEY, 'dismissed')
    } catch {
      // Storage blocked: it stays closed for this visit
    }
  }

  return (
    <aside className="mb-4 flex items-start gap-1 bg-surface border border-line border-l-[3px] border-l-brand rounded-r-xl py-1 pl-4 pr-0">
      <p className="flex-1 py-2.5 text-base text-ink">
        {rich(t('privacyNotice.text'), {
          link: <Link href="/privacy" className="font-medium text-brand underline">{t('privacyNotice.link')}</Link>,
        })}
      </p>
      <button
        onClick={dismiss}
        aria-label={t('privacyNotice.dismiss')}
        className="w-11 h-11 flex-shrink-0 flex items-center justify-center text-muted hover:text-ink"
      >
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
          <path d="M6 6l12 12M18 6L6 18" />
        </svg>
      </button>
    </aside>
  )
}
