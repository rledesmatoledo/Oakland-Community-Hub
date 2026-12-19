'use client'
import { useLanguage } from '@/i18n/LanguageProvider'
import Link from 'next/link'
import { Wordmark } from './OakLogo'

// unreadCount: unread notifications; a red dot on the bell when above 0
export default function Header({ zipCode, loading, onCompose, unreadCount = 0 }) {
  const { t } = useLanguage()
  return (
    <header className="bg-canvas border-b border-line px-4 pt-[calc(1rem+env(safe-area-inset-top))] pb-4">
      <Wordmark />

      <div className="flex items-end justify-between gap-4 mt-4">
        <div className="min-w-0">
          <h1 className="font-display font-extrabold text-3xl text-ink tracking-[-0.02em] leading-tight">
            {/* blank (but same height) until the profile loads */}
            {loading ? ' ' : zipCode || 'Oakland'}
          </h1>
          <p className="text-sm text-muted">{t('header.verified')}</p>
        </div>
        <div className="flex items-center gap-2 flex-shrink-0">
          <Link
            href="/notifications"
            aria-label={unreadCount > 0
              ? t('notifications.bellUnread', { count: unreadCount })
              : t('notifications.bell')}
            className="relative w-11 h-11 rounded-[10px] border border-field-border bg-surface text-ink flex items-center justify-center"
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
              <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
            </svg>
            {unreadCount > 0 && (
              <span className="absolute top-2 right-2 w-2.5 h-2.5 rounded-full bg-danger ring-2 ring-surface" aria-hidden="true" />
            )}
          </Link>
          <button
            onClick={onCompose}
            className="min-h-11 px-5 rounded-[10px] bg-accent text-ink font-semibold text-base"
          >
            {t('header.post')}
          </button>
        </div>
      </div>
    </header>
  )
}
