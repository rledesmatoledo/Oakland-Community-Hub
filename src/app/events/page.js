'use client'
import { useLanguage } from '@/i18n/LanguageProvider'
import { useState, useEffect } from 'react'
import BackLink from '@/components/BackLink'
import TextTabs from '@/components/TextTabs'
import { formatEventStart, groupEvents, oaklandDay } from '@/lib/events'

const SOURCES = ['Ticketmaster', 'City Council']

function sourcesLine(events, t) {
  const [a, b] = SOURCES
    .filter(source => events.some(e => e.source === source))
    .map(source => t(`events.sourceName.${source}`))
  return b ? t('events.sourcesTwo', { a, b }) : t('events.sourcesOne', { a })
}

export default function EventsPage() {
  const { lang, t } = useLanguage()
  // null while loading; `today` is saved with the events so grouping matches them
  const [loaded, setLoaded] = useState(null)
  const [failed, setFailed] = useState(false)
  const [kind, setKind] = useState('all')

  useEffect(() => {
    let ignore = false
    fetch('/api/events')
      .then(res => {
        if (!res.ok) throw new Error(`Events API returned ${res.status}`)
        return res.json()
      })
      .then(({ events }) => {
        if (!ignore) setLoaded({ events, today: oaklandDay(new Date()) })
      })
      .catch(error => {
        console.log(error)
        if (!ignore) setFailed(true)
      })
    return () => { ignore = true }
  }, [])

  const events = loaded?.events || []
  const kinds = [...new Set(events.map(e => e.kind))].sort()
  const tabs = [{ key: 'all', label: t('events.all') }, ...kinds.map(k => ({ key: k, label: t(`events.kind.${k}`) }))]
  const visible = kind === 'all' ? events : events.filter(e => e.kind === kind)

  return (
    <main className="min-h-screen bg-canvas text-ink font-body">
      <div className="max-w-[640px] mx-auto px-4 pt-[calc(0.5rem+env(safe-area-inset-top))] pb-[calc(2rem+env(safe-area-inset-bottom))]">
        <BackLink />
        <h1 className="font-display font-extrabold text-3xl tracking-[-0.02em] leading-tight mt-2">
          {t('events.title')}
        </h1>

        {failed ? (
          <p className="text-base text-muted text-center mt-8">{t('events.error')}</p>
        ) : !loaded ? (
          <p className="text-base text-muted text-center mt-8">{t('events.loading')}</p>
        ) : events.length === 0 ? (
          <p className="text-base text-muted text-center mt-8">{t('events.empty')}</p>
        ) : (
          <>
            <TextTabs tabs={tabs} active={kind} onChange={setKind} className="mt-3" />

            {groupEvents(visible, loaded.today).map(group => (
              <section key={group.key} className="mt-6">
                <h2 className="font-display font-bold text-xl tracking-[-0.01em]">{t(`events.group.${group.key}`)}</h2>
                <ul className="mt-1 divide-y divide-line">
                  {group.events.map(event => (
                    <li key={event.id}>
                      <a
                        href={event.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="block min-h-11 py-3"
                      >
                        <span className="block text-sm font-medium text-cat-happening">{formatEventStart(event, lang, t)}</span>
                        <span className="block text-base font-semibold text-ink mt-0.5">{event.title}</span>
                        <span className="block text-sm text-muted mt-0.5">
                          {[event.venue, t(`events.source.${event.source}`)].filter(Boolean).join(' · ')}
                        </span>
                        <span className="sr-only">{t('common.newTab')}</span>
                      </a>
                    </li>
                  ))}
                </ul>
              </section>
            ))}

            <p className="mt-6 pt-6 border-t border-line text-sm text-muted text-center">{sourcesLine(visible, t)}</p>
          </>
        )}
      </div>
    </main>
  )
}
