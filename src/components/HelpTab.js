'use client'
import { useSyncExternalStore } from 'react'
import Link from 'next/link'
import { useLanguage } from '@/i18n/LanguageProvider'
import helpEn from '@/content/help.json'
import helpEs from '@/content/help.es.json'

// Hidden during the beta. Set to true to show "Know your rights" again.
const SHOW_RIGHTS = false

// URLs in help.json that still start with "TODO" render as plain rows with
// "Link coming soon" instead of linking anywhere.
const isTodo = url => !url || url.startsWith('TODO')

// first: the top heading, just under the app header (the tab's own padding is enough)
function SectionHeading({ children, note, first = false }) {
  return (
    <div className={`${first ? 'mt-1' : 'mt-5'} mb-2`}>
      <h2 className="font-display font-bold text-lg text-ink tracking-[-0.01em]">{children}</h2>
      {note && <p className="text-sm text-muted mt-0.5">{note}</p>}
    </div>
  )
}

// Small line icons. Decorative: the link's text or aria-label says what it does.
const ICON_PATHS = {
  phone: <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.8 19.8 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.12 4.18 2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.13.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.34 1.85.57 2.81.7A2 2 0 0 1 22 16.92z" />,
  message: <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />,
  external: <><path d="M14 4h6v6" /><path d="M20 4l-9 9" /><path d="M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" /></>,
  id: <><rect x="2" y="5" width="20" height="14" rx="2" /><circle cx="8" cy="11" r="2" /><path d="M5 16c.5-1.5 1.7-2.2 3-2.2s2.5.7 3 2.2" /><path d="M14 10h5M14 14h3" /></>,
}

function Icon({ name, className = '' }) {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      {ICON_PATHS[name]}
    </svg>
  )
}

// iOS reads an sms: message body after "&", Android and others after "?"
const noSubscribe = () => () => {}
function isIOS() {
  return /iPhone|iPad|iPod/.test(navigator.userAgent)
    || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)   // iPadOS asks for desktop sites
}

function smsHref(link, ios) {
  if (!link.smsBody) return link.url
  return `${link.url}${ios ? '&' : '?'}body=${encodeURIComponent(link.smsBody)}`
}

// One 44px grid cell: the number with a short one-line label under it calls the
// number; an optional 36px icon button on the right (sms: text, or a web link in a
// new tab), 8px away from the call area.
function CallCard({ card }) {
  const { t } = useLanguage()
  const ios = useSyncExternalStore(noSubscribe, isIOS, () => false)
  const link = card.link && !isTodo(card.link.url) ? card.link : null
  const isWeb = link && /^https?:/.test(link.url)
  return (
    <div className="h-11 flex items-center gap-2 bg-surface border border-line rounded-xl pr-1">
      <a
        href={`tel:${card.tel}`}
        className={`flex-1 min-w-0 h-full pl-3 flex flex-col justify-center rounded-xl ${link ? '' : 'pr-3'}`}
        aria-label={t('help.call', { number: card.number, label: card.label })}
      >
        <span className={`font-display font-extrabold text-base leading-tight tracking-[-0.01em] ${card.danger ? 'text-danger' : 'text-ink'}`}>
          {card.number}
        </span>
        <span data-call-label className="text-xs leading-tight text-muted whitespace-nowrap overflow-hidden">{card.label}</span>
      </a>
      {link && (
        <a
          href={smsHref(link, ios)}
          {...(isWeb && { target: '_blank', rel: 'noopener noreferrer' })}
          aria-label={isWeb ? `${link.label} ${t('common.newTab')}` : link.label}
          className="w-9 h-9 flex-shrink-0 flex items-center justify-center rounded-lg text-brand hover:bg-canvas active:bg-line-soft"
        >
          <Icon name={link.icon} />
        </a>
      )}
    </div>
  )
}

const PANEL_BUTTON = 'min-h-11 px-3 rounded-lg flex items-center gap-2.5 text-base font-semibold'

// Everything in one tinted panel; each action is its own bordered button, 8px apart.
function ImmigrantPanel({ section }) {
  const { t } = useLanguage()
  const { hotline, rightsCard, legal, city } = section
  return (
    <div className="rounded-xl border border-danger/20 bg-danger/[0.06] p-3 flex flex-col gap-2">
      <div className="flex items-center gap-2">
        <div className="flex-1 min-w-0">
          <p className="font-display font-extrabold text-xl text-ink tracking-[-0.01em] leading-tight">{hotline.number}</p>
          <p className="text-xs text-muted whitespace-nowrap overflow-hidden text-ellipsis">{hotline.label} · {hotline.hours}</p>
        </div>
        <a
          href={`tel:${hotline.tel}`}
          aria-label={hotline.callLabel}
          className="min-h-11 min-w-16 px-3 rounded-full bg-danger text-white text-base font-semibold flex items-center justify-center flex-shrink-0"
        >
          {hotline.call}
        </a>
      </div>

      <Link href={rightsCard.url} className={`${PANEL_BUTTON} bg-[#B91C1C] text-white`}>
        <Icon name="id" className="flex-shrink-0" />
        <span className="flex-1 min-w-0">{rightsCard.title}</span>
        <span className="text-sm font-medium text-white/90 flex-shrink-0">{rightsCard.detail} <span aria-hidden="true">›</span></span>
      </Link>

      <a href={legal.url} className={`${PANEL_BUTTON} bg-surface border border-danger/30 text-ink`}>
        <span className="flex-1 min-w-0">{legal.title}</span>
        <Icon name="phone" className="text-brand flex-shrink-0" />
      </a>

      <a href={city.url} target="_blank" rel="noopener noreferrer" className={`${PANEL_BUTTON} bg-surface border border-line text-ink`}>
        <span className="flex-1 min-w-0">{city.title}</span>
        <span className="text-brand flex-shrink-0" aria-hidden="true">↗</span>
        <span className="sr-only">{t('common.newTab')}</span>
      </a>

      <p className="text-xs text-muted">{section.note}</p>
    </div>
  )
}

// Web links, opened in a new tab
function LinkRow({ row }) {
  const { t } = useLanguage()
  const text = (
    <>
      <span className="block text-base font-medium text-ink">{row.title}</span>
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
  return (
    <a
      href={row.url}
      target="_blank"
      rel="noopener noreferrer"
      className="py-3 min-h-11 flex items-center justify-between gap-3"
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
      {/* help.title and help.subtitle stay in the JSON files, unused for now */}
      <SectionHeading first>{help.reachNow.heading}</SectionHeading>
      <div className="grid grid-cols-2 gap-2">
        {help.reachNow.cards.map(card => <CallCard key={card.number} card={card} />)}
      </div>

      <SectionHeading>{help.immigrant.heading}</SectionHeading>
      <ImmigrantPanel section={help.immigrant} />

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
