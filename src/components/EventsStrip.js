import Link from 'next/link'
import { formatEventStart } from '@/lib/events'

const MAX_CARDS = 5

// "Upcoming in Oakland" swipe row at the top of the feed. Hidden when there are no events.
export default function EventsStrip({ events }) {
  if (events.length === 0) return null

  return (
    <section aria-labelledby="events-strip-title" className="mb-4">
      <div className="flex items-center justify-between gap-4">
        <h2 id="events-strip-title" className="font-display font-bold text-lg text-ink tracking-[-0.01em]">
          Upcoming in Oakland
        </h2>
        <Link href="/events" className="min-h-11 flex items-center flex-shrink-0 text-base font-medium text-brand">
          See all
        </Link>
      </div>

      <ul className="-mx-4 px-4 scroll-px-4 pb-1 flex gap-3 overflow-x-auto snap-x">
        {events.slice(0, MAX_CARDS).map(event => (
          <li key={event.id} className="w-60 flex-shrink-0 snap-start flex">
            <a
              href={event.url}
              target="_blank"
              rel="noopener noreferrer"
              className="flex-1 min-w-0 flex flex-col bg-surface border border-line rounded-xl p-4"
            >
              <span className="text-sm font-medium text-cat-happening">{formatEventStart(event)}</span>
              <span className="text-base font-semibold text-ink mt-1 line-clamp-2">{event.title}</span>
              <span className="text-sm text-muted mt-auto pt-2">{event.source}</span>
              <span className="sr-only">(opens in a new tab)</span>
            </a>
          </li>
        ))}
      </ul>
    </section>
  )
}
