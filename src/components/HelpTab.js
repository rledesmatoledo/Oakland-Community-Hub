'use client'
import Link from 'next/link'
import { useLanguage } from '@/i18n/LanguageProvider'
import helpEn from '@/content/help.json'
import helpEs from '@/content/help.es.json'

// Hidden during the beta. Set to true to show "Know your rights" again.
const SHOW_RIGHTS = false

// URLs in help.json that still start with "TODO" render as plain rows with
// "Link coming soon" instead of linking anywhere.
const isTodo = url => !url || url.startsWith('TODO')

function SectionHeading({ children, note }) {
  return (
    <div className="mt-8 mb-3">
      <h2 className="font-display font-bold text-xl text-ink tracking-[-0.01em]">{children}</h2>
      {note && <p className="text-sm text-muted mt-0.5">{note}</p>}
    </div>
  )
}

function CallCard({ card }) {
  const { t } = useLanguage()
  const hasLink = card.link && !isTodo(card.link.url)
  // Web links open in a new tab; sms:/tel: links open the phone's app
  const isWeb = hasLink && /^https?:/.test(card.link.url)
  return (
    <div className="bg-surface border border-line rounded-xl flex flex-col">
      <a
        href={`tel:${card.tel}`}
        className="flex-1 p-4 min-h-24 flex flex-col justify-center"
        aria-label={t('help.call', { number: card.number, label: card.label })}
      >
        <span className={`font-display font-extrabold text-2xl tracking-[-0.02em] ${card.danger ? 'text-danger' : 'text-ink'}`}>
          {card.number}
        </span>
        <span className="text-sm text-muted mt-0.5">{card.label}</span>
      </a>
      {card.link && (
        hasLink ? (
          <a
            href={card.link.url}
            {...(isWeb && { target: '_blank', rel: 'noopener noreferrer' })}
            className="min-h-11 px-4 border-t border-line-soft flex items-center text-sm font-medium text-brand"
          >
            {card.link.label}
            {isWeb && <><span aria-hidden="true">&nbsp;↗</span><span className="sr-only">{' '}{t('common.newTab')}</span></>}
          </a>
        ) : (
          <span className="min-h-11 px-4 border-t border-line-soft flex items-center text-sm text-muted">
            {t('help.labelSoon', { label: card.link.label })}
          </span>
        )
      )}
    </div>
  )
}

// Handset mark for tel: rows. Decorative: the row's text says what it is.
function PhoneIcon({ className = '' }) {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.8 19.8 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.12 4.18 2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.13.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.34 1.85.57 2.81.7A2 2 0 0 1 22 16.92z" />
    </svg>
  )
}

// row.url: a web link (new tab), an internal path like /rights-card (same tab),
// or tel: (phone app). row.highlight: light red background and red title.
function LinkRow({ row }) {
  const { t } = useLanguage()
  const text = (
    <>
      <span className={`block text-base font-medium ${row.highlight ? 'text-danger' : 'text-ink'}`}>{row.title}</span>
      {row.description && <span className="block text-sm text-muted mt-0.5">{row.description}</span>}
    </>
  )
  if (isTodo(row.url)) {
    return (
      <div className="py-3 min-h-11 flex items-center justify-between gap-3">
        <div>{text}</div>
        <span className="text-sm text-muted flex-shrink-0">{t('help.linkSoon')}</span>
      </div>
    )
  }
  const rowClass = `py-3 min-h-11 flex items-center justify-between gap-3${row.highlight ? ' px-3 bg-danger/10' : ''}`
  // Internal paths open in the same tab; tel: opens the phone app; web links open a new tab
  if (row.url.startsWith('/')) {
    return (
      <Link href={row.url} className={rowClass}>
        <div>{text}</div>
        <span className={`${row.highlight ? 'text-danger' : 'text-brand'} text-xl leading-none flex-shrink-0`} aria-hidden="true">›</span>
      </Link>
    )
  }
  if (row.url.startsWith('tel:')) {
    return (
      <a href={row.url} className={rowClass}>
        <div>{text}</div>
        <PhoneIcon className="text-brand flex-shrink-0" />
      </a>
    )
  }
  return (
    <a
      href={row.url}
      target="_blank"
      rel="noopener noreferrer"
      className={rowClass}
    >
      <div>{text}</div>
      <span className="text-brand flex-shrink-0" aria-hidden="true">↗</span>
      <span className="sr-only">{t('common.newTab')}</span>
    </a>
  )
}

function LinkRows({ rows }) {
  return (
    <ul className="divide-y divide-line border-y border-line">
      {rows.map(row => (
        <li key={row.title}><LinkRow row={row} /></li>
      ))}
    </ul>
  )
}

export default function HelpTab() {
  const { lang } = useLanguage()
  const help = lang === 'es' ? helpEs : helpEn
  return (
    <div>
      <h1 className="font-display font-extrabold text-3xl text-ink tracking-[-0.02em]">{help.title}</h1>
      <p className="text-sm text-muted mt-1">{help.subtitle}</p>

      <SectionHeading>{help.reachNow.heading}</SectionHeading>
      <div className="grid grid-cols-2 gap-3">
        {help.reachNow.cards.map(card => <CallCard key={card.number} card={card} />)}
      </div>

      <SectionHeading>{help.immigrant.heading}</SectionHeading>
      <CallCard card={help.immigrant.card} />
      <div className="mt-3">
        <LinkRows rows={help.immigrant.rows} />
      </div>
      <p className="text-sm text-muted mt-2">{help.immigrant.note}</p>

      <SectionHeading>{help.everyday.heading}</SectionHeading>
      <LinkRows rows={help.everyday.rows} />

      {SHOW_RIGHTS && (
        <>
          <SectionHeading note={help.rights.note}>{help.rights.heading}</SectionHeading>
          <LinkRows rows={help.rights.rows} />
        </>
      )}
    </div>
  )
}
