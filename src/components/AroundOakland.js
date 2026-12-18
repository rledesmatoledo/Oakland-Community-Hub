'use client'
import { useLanguage } from '@/i18n/LanguageProvider'
import { useState } from 'react'
import Link from 'next/link'
import TextTabs from './TextTabs'
import ExternalLinkIcon from './ExternalLinkIcon'
import { formatEventStart } from '@/lib/events'
import { timeAgo } from '@/lib/timeAgo'

const MAX_CARDS = 5
const TAB_KEY = 'aroundOaklandTab'
// Fixed card height, so switching tabs doesn't move the feed. Darker when pressed;
// Tailwind only applies hover on devices that can hover.
const CARD_CLASS = 'relative flex-1 min-w-0 min-h-33 flex flex-col bg-surface border border-line rounded-xl p-4 hover:bg-canvas active:bg-line-soft'

function savedTab() {
  try {
    return window.localStorage.getItem(TAB_KEY) === 'news' ? 'news' : 'events'
  } catch {
    return 'events'
  }
}

function EventCard({ event }) {
  const { lang, t } = useLanguage()
  return (
    <a href={event.url} target="_blank" rel="noopener noreferrer" className={CARD_CLASS}>
      <span className="text-sm font-medium text-cat-happening">{formatEventStart(event, lang, t)}</span>
      <span className="text-base font-semibold text-ink mt-1 line-clamp-2">{event.title}</span>
      <span className="text-sm text-muted mt-auto pt-2">{t(`events.source.${event.source}`)}</span>
      <span className="sr-only">{t('common.newTab')}</span>
    </a>
  )
}

const SKELETON_CARDS = 3

// Muted placeholder while events load for the first time
function SkeletonCard() {
  return (
    <div className="flex-1 min-w-0 min-h-33 flex flex-col bg-surface border border-line rounded-xl p-4">
      <span className="h-4 w-24 rounded bg-line-soft" />
      <span className="h-5 w-full rounded bg-line-soft mt-2" />
      <span className="h-5 w-3/4 rounded bg-line-soft mt-1.5" />
      <span className="h-4 w-20 rounded bg-line-soft mt-auto" />
    </div>
  )
}

const CITY_CALENDAR_URL = 'https://oakland.legistar.com/Calendar.aspx'

// Shown instead of event cards when there are none, so the strip never disappears
function NoEventsCard() {
  const { t } = useLanguage()
  return (
    <div className="relative flex-1 min-w-0 min-h-33 flex flex-col bg-surface border border-line rounded-xl p-4">
      <span className="text-base font-semibold text-ink line-clamp-3">{t('around.noEvents')}</span>
      <a
        href={CITY_CALENDAR_URL}
        target="_blank"
        rel="noopener noreferrer"
        className="min-h-11 flex items-center text-sm font-medium text-brand mt-auto"
      >
        {t('around.cityCalendar')}
        <span className="sr-only"> {t('common.newTab')}</span>
      </a>
    </div>
  )
}

function NewsCard({ headline, now }) {
  const { lang, t } = useLanguage()
  return (
    <a
      href={headline.url}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={t('news.linkLabel', { title: headline.title, outlet: headline.source })}
      className={CARD_CLASS}
    >
      <ExternalLinkIcon className="absolute top-4 right-4 text-muted" />
      <span className="text-sm text-muted pr-6 truncate">
        {headline.source} · {timeAgo(headline.publishedAt, now, lang, t)}
      </span>
      <span className="text-base font-semibold text-ink mt-1 line-clamp-2">{headline.title}</span>
      <span className="text-sm font-medium text-brand mt-auto pt-2">{t('news.readOn', { outlet: headline.source })}</span>
    </a>
  )
}

// "Around Oakland" swipe row at the top of the feed: Events | News tabs.
// The Events tab is always there: skeleton cards until the first response
// (events === null), then a placeholder card if there are no events.
// The News tab is hidden when there are no headlines.
// news: { headlines, loadedAt }
export default function AroundOakland({ events, news }) {
  const { t } = useLanguage()
  const [chosen, setChosen] = useState(() => (typeof window === 'undefined' ? 'events' : savedTab()))

  const eventsLoading = events === null
  const hasEvents = !eventsLoading && events.length > 0
  const hasNews = news.headlines.length > 0
  const tab = hasNews ? chosen : 'events'

  function choose(key) {
    setChosen(key)
    try {
      window.localStorage.setItem(TAB_KEY, key)
    } catch {
      // Private mode or storage full: the choice just isn't remembered
    }
  }

  return (
    <section aria-labelledby="around-oakland-title" className="mb-4">
      <div className="flex items-center justify-between gap-4">
        <h2 id="around-oakland-title" className="font-display font-bold text-lg text-ink tracking-[-0.01em]">
          {t('around.title')}
        </h2>
        <Link href={tab === 'news' ? '/news' : '/events'} className="min-h-11 flex items-center flex-shrink-0 text-base font-medium text-brand">
          {t('events.seeAll')}
        </Link>
      </div>

      {hasNews && (
        <TextTabs
          tabs={[{ key: 'events', label: t('around.events') }, { key: 'news', label: t('around.news') }]}
          active={tab}
          onChange={choose}
          className="mb-3"
        />
      )}

      <ul key={tab} className="-mx-4 px-4 scroll-px-4 pb-1 flex gap-3 overflow-x-auto snap-x">
        {tab === 'events'
          ? eventsLoading
            ? Array.from({ length: SKELETON_CARDS }, (_, i) => (
              <li key={i} aria-hidden="true" className="w-60 flex-shrink-0 snap-start flex">
                <SkeletonCard />
              </li>
            ))
            : hasEvents
            ? events.slice(0, MAX_CARDS).map(event => (
              <li key={event.id} className="w-60 flex-shrink-0 snap-start flex">
                <EventCard event={event} />
              </li>
            ))
            : (
              <li className="w-60 flex-shrink-0 snap-start flex">
                <NoEventsCard />
              </li>
            )
          : news.headlines.slice(0, MAX_CARDS).map(headline => (
            <li key={headline.id} className="w-60 flex-shrink-0 snap-start flex">
              <NewsCard headline={headline} now={news.loadedAt} />
            </li>
          ))}
      </ul>
    </section>
  )
}
