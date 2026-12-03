'use client'
import { useState, useEffect } from 'react'
import BackLink from '@/components/BackLink'
import TextTabs from '@/components/TextTabs'
import { formatEventStart, groupEvents, oaklandDay } from '@/lib/events'

const SOURCE_NAMES = {
  Ticketmaster: 'Ticketmaster',
  'City Council': "the City of Oakland's Legistar meeting calendar",
}

function sourcesLine(events) {
  const names = Object.keys(SOURCE_NAMES)
    .filter(source => events.some(e => e.source === source))
    .map(source => SOURCE_NAMES[source])
  return `Events from ${names.join(' and ')}. Tap to open the source.`
}

export default function EventsPage() {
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
  const tabs = [{ key: 'all', label: 'All' }, ...kinds.map(k => ({ key: k, label: k }))]
  const visible = kind === 'all' ? events : events.filter(e => e.kind === kind)

  return (
    <main className="min-h-screen bg-canvas text-ink font-body">
      <div className="max-w-[640px] mx-auto px-4 pt-[calc(0.5rem+env(safe-area-inset-top))] pb-[calc(2rem+env(safe-area-inset-bottom))]">
        <BackLink />
        <h1 className="font-display font-extrabold text-3xl tracking-[-0.02em] leading-tight mt-2">
          Upcoming in Oakland
        </h1>

        {failed ? (
          <p className="text-base text-muted text-center mt-8">Couldn&apos;t load events. Please try again later.</p>
        ) : !loaded ? (
          <p className="text-base text-muted text-center mt-8">Loading events…</p>
        ) : events.length === 0 ? (
          <p className="text-base text-muted text-center mt-8">No upcoming events right now.</p>
        ) : (
          <>
            <TextTabs tabs={tabs} active={kind} onChange={setKind} className="mt-3" />

            {groupEvents(visible, loaded.today).map(group => (
              <section key={group.label} className="mt-6">
                <h2 className="font-display font-bold text-xl tracking-[-0.01em]">{group.label}</h2>
                <ul className="mt-1 divide-y divide-line">
                  {group.events.map(event => (
                    <li key={event.id}>
                      <a
                        href={event.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="block min-h-11 py-3"
                      >
                        <span className="block text-sm font-medium text-cat-happening">{formatEventStart(event)}</span>
                        <span className="block text-base font-semibold text-ink mt-0.5">{event.title}</span>
                        <span className="block text-sm text-muted mt-0.5">
                          {[event.venue, event.source].filter(Boolean).join(' · ')}
                        </span>
                        <span className="sr-only">(opens in a new tab)</span>
                      </a>
                    </li>
                  ))}
                </ul>
              </section>
            ))}

            <p className="mt-6 pt-6 border-t border-line text-sm text-muted text-center">{sourcesLine(visible)}</p>
          </>
        )}
      </div>
    </main>
  )
}
