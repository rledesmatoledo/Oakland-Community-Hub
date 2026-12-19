'use client'
import { useLanguage } from '@/i18n/LanguageProvider'
import Link from 'next/link'
import InstallRow from './InstallRow'
import LanguageToggle from './LanguageToggle'
import Avatar from './Avatar'
import { shortMonthYear } from '@/lib/timeAgo'

const ALERTS = [
  { id: 'alert-safety', labelKey: 'me.alertSafety' },
  { id: 'alert-replies', labelKey: 'me.alertReplies' },
]

function Section({ title, children }) {
  return (
    <section className="mt-8">
      <h2 className="font-display font-bold text-xl text-ink tracking-[-0.01em] mb-2">{title}</h2>
      {children}
    </section>
  )
}

// White card with rows separated by thin dividers
const CARD = 'bg-surface border border-line rounded-xl divide-y divide-line'
const ROW = 'min-h-11 px-4 flex items-center justify-between gap-4'
const LINK_ROW = `${ROW} py-3 text-base text-brand font-medium`

// modCount: items needing review, only set for admins (null hides the row)
export default function MeTab({ profile, loading, postCount, modCount, onLogout }) {
  const { lang, t } = useLanguage()
  const name = loading ? '' : profile?.username || t('common.resident')
  return (
    <div>
      <section className="bg-surface border border-line rounded-xl p-4 flex items-center gap-3.5">
        <Avatar name={name} size={52} />
        <div className="min-w-0">
          {/* blank (but same height) until the profile loads */}
          <h1 className="font-display font-bold text-xl text-ink tracking-[-0.01em] leading-tight truncate">
            {name || '\u00a0'}
          </h1>
          <p className="flex items-center gap-1.5 text-sm text-muted mt-0.5">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className="text-brand flex-shrink-0" aria-hidden="true">
              <path d="M5 12.5l4.5 4.5L19 7.5" />
            </svg>
            {t('me.verified')} · {loading ? '' : profile?.zip_code || 'Oakland'}
          </p>
          {profile?.created_at && (
            <p className="text-sm text-muted mt-0.5">
              {t('me.joined', { date: shortMonthYear(profile.created_at, lang) })}
            </p>
          )}
        </div>
      </section>

      <ul className={`mt-4 ${CARD}`}>
        <li>
          <Link href="/me/posts" className={LINK_ROW}>
            {t('yourPosts.title')}
            <span className="flex items-center gap-3">
              {/* blank until the feed loads */}
              <span className="text-muted font-normal">{postCount}</span>
              <span aria-hidden="true">›</span>
            </span>
          </Link>
        </li>
        {modCount != null && (
          <li>
            <Link href="/mod" className={LINK_ROW}>
              <span className="flex items-center gap-2">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M12 3l7 3v5c0 4.5-3 8.3-7 10-4-1.7-7-5.5-7-10V6l7-3z" />
                </svg>
                {t('mod.title')}
              </span>
              <span className="flex items-center gap-3">
                {modCount > 0 && (
                  <span className="min-w-6 h-6 px-1.5 rounded-full bg-danger text-white text-sm font-semibold flex items-center justify-center">
                    {modCount}
                    <span className="sr-only"> {t('mod.statReview')}</span>
                  </span>
                )}
                <span aria-hidden="true">›</span>
              </span>
            </Link>
          </li>
        )}
      </ul>

      {/* Not built yet: a "Soon" label instead of a switch (Switch.js is ready for when they ship) */}
      <Section title={t('me.alerts')}>
        <ul className={CARD}>
          {ALERTS.map(a => (
            <li key={a.id} className={`${ROW} py-3`}>
              <p className="text-base text-ink">{t(a.labelKey)}</p>
              <span className="flex-shrink-0 rounded-full px-2.5 py-0.5 bg-line-soft text-sm font-medium text-muted">
                {t('me.soon')}
              </span>
            </li>
          ))}
        </ul>
      </Section>

      <Section title={t('me.privacy')}>
        <ul className={CARD}>
          <li className="px-4 py-3">
            <p className="text-base text-ink">{t('me.anonymousTitle')}</p>
            <p className="text-sm text-muted mt-0.5">
              {t('me.anonymousText')}
            </p>
          </li>
          <li className={`${ROW} pr-2`}>
            <p className="text-base text-ink">{t('common.language')}</p>
            <LanguageToggle />
          </li>
          <li>
            <Link href="/privacy" className={LINK_ROW}>
              {t('me.privacyPolicy')}
              <span aria-hidden="true">›</span>
            </Link>
          </li>
        </ul>
      </Section>

      <InstallRow />

      <button
        onClick={onLogout}
        className="mt-8 w-full min-h-11 rounded-[10px] border border-field-border bg-surface text-base font-medium text-ink"
      >
        {t('me.signOut')}
      </button>

      <p className="text-sm text-muted text-center mt-10 pb-4">
        {t('common.madeIn')}
      </p>
    </div>
  )
}
