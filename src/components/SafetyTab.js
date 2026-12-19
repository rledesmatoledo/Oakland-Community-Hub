'use client'
import { useLanguage } from '@/i18n/LanguageProvider'
import { useState, useEffect } from 'react'
import { hasKey } from '@/i18n'
import { clock, daysAgo, monthDay, timeAgo } from '@/lib/timeAgo'
import { rich } from '@/i18n/rich'
import ExternalLinkIcon from './ExternalLinkIcon'

const VIOLENT = ['ASSAULT', 'ROBBERY', 'WEAPONS', 'HOMICIDE', 'RAPE', 'KIDNAPPING', 'DOMESTIC', 'BRANDISHING', 'THREATS']
const PROPERTY = ['THEFT', 'BURG', 'VANDALISM', 'STOLEN', 'ARSON', 'VEHICLE']

// Known types are in the dictionaries; anything else is shown in sentence case
function typeLabel(crimetype, t) {
  if (!crimetype) return t('crime.OTHER')
  const key = `crime.${crimetype.toUpperCase()}`
  if (hasKey(key)) return t(key)
  const lower = crimetype.toLowerCase()
  return lower.charAt(0).toUpperCase() + lower.slice(1)
}

// The API sends blocks in English (see toBlock in api/crime)
function blockLabel(block, t) {
  if (block === 'Unknown location') return t('safety.unknownLocation')
  const match = /^(Unit|\d+) block of (.+)$/.exec(block)
  if (!match) return block
  const [, number, street] = match
  return number === 'Unit' ? t('safety.unitBlock', { street }) : t('safety.block', { number, street })
}

// Dot color: violent = danger, property and vehicle = safety orange, other = muted
const LEGEND = [
  { key: 'violent', dot: 'bg-danger' },
  { key: 'property', dot: 'bg-cat-safety' },
  { key: 'other', dot: 'bg-muted' },
]

function typeDot(crimetype) {
  const upper = (crimetype || '').toUpperCase()
  if (VIOLENT.some(k => upper.includes(k))) return 'bg-danger'
  if (PROPERTY.some(k => upper.includes(k))) return 'bg-cat-safety'
  return 'bg-muted'
}

const FILTERS = [
  { key: 'all', match: null },
  { key: 'theft', match: ['THEFT'] },
  { key: 'assault', match: ['ASSAULT'] },
  { key: 'vehicle', match: ['VEHICLE', 'BURG - AUTO'] },
  { key: 'weapons', match: ['WEAPONS'] },
  { key: 'vandalism', match: ['VANDALISM'] },
]

// City dataset page for the CrimeWatch map data (the API reads the same dataset)
const DATASET_PAGE = 'https://data.oaklandca.gov/Public-Safety/CrimeWatch-Maps-Past-90-Days/ym6k-rx7a'

// The % change is only shown when both periods have at least this many incidents
const MIN_FOR_PERCENT = 100

// "2026-11-08" / "2026-12-05" -> "Nov 8 – Dec 5" or "8 de nov – 5 de dic"
function periodLabel({ start, end }, lang) {
  const day = s => new Date(`${s}T12:00:00Z`)
  const locale = lang === 'es' ? 'es-US' : 'en-US'
  return new Intl.DateTimeFormat(locale, { timeZone: 'UTC', month: 'short', day: 'numeric' })
    .formatRange(day(start), day(end))
}

// ↓ 12% (fewer, brand), ↑ 8% (more, danger) or "Same"
function ChangePill({ diff, previous }) {
  const { t } = useLanguage()
  if (diff === 0) {
    return <span className="flex-shrink-0 rounded-full px-2.5 py-1 text-sm font-semibold bg-line-soft text-muted">{t('safety.change.same')}</span>
  }
  const fewer = diff < 0
  return (
    <span className={`flex-shrink-0 rounded-full px-2.5 py-1 text-sm font-semibold ${fewer ? 'bg-brand/10 text-brand' : 'bg-danger/10 text-danger'}`}>
      <span aria-hidden="true">{fewer ? '↓' : '↑'}</span> {Math.round((Math.abs(diff) / previous) * 100)}%
    </span>
  )
}

function Bar({ label, count, max, color, lang }) {
  const width = max > 0 ? `${(count / max) * 100}%` : '0%'
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3 text-sm">
        <span className="text-muted">{label}</span>
        <span className="font-medium text-ink tabular-nums">{count.toLocaleString(lang === 'es' ? 'es-US' : 'en-US')}</span>
      </div>
      <div className={`h-3 rounded-full mt-1 ${color}`} style={{ width }} />
    </div>
  )
}

function Trend({ trend }) {
  const { lang, t } = useLanguage()
  const { current, previous } = trend
  const diff = current.count - previous.count
  const previousLabel = periodLabel(previous, lang)
  const max = Math.max(current.count, previous.count)
  const showPercent = current.count >= MIN_FOR_PERCENT && previous.count >= MIN_FOR_PERCENT
  return (
    <section>
      <div role="group" aria-labelledby="trend-label" className="bg-surface border border-line rounded-xl p-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p id="trend-label" className="text-sm text-muted">{t('safety.trendLabel')}</p>
            <p className="font-display font-extrabold text-4xl text-ink tracking-[-0.02em] mt-1">
              {current.count.toLocaleString(lang === 'es' ? 'es-US' : 'en-US')}
            </p>
          </div>
          {showPercent && <ChangePill diff={diff} previous={previous.count} />}
        </div>

        <div className="mt-4 flex flex-col gap-3">
          <Bar label={periodLabel(current, lang)} count={current.count} max={max} color="bg-brand" lang={lang} />
          <Bar label={previousLabel} count={previous.count} max={max} color="bg-brand/25" lang={lang} />
        </div>

        <p className="text-sm text-ink mt-3">
          {diff === 0 ? t('safety.same', { period: previousLabel }) : (
            <>
              <span className={diff < 0 ? 'text-brand' : 'text-danger'} aria-hidden="true">
                {diff < 0 ? '↓' : '↑'}
              </span>{' '}
              {t(diff < 0 ? 'safety.fewer' : 'safety.more', { count: Math.abs(diff).toLocaleString(lang === 'es' ? 'es-US' : 'en-US'), period: previousLabel })}
            </>
          )}
        </p>
      </div>

      <p className="text-sm text-muted mt-2">
        {rich(t('safety.sourceNote'), {
          link: (
            <a href={DATASET_PAGE} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-0.5 text-brand underline underline-offset-2">
              {t('safety.sourceLink')}
              <ExternalLinkIcon className="w-3.5 h-3.5" />
              <span className="sr-only">{' '}{t('common.newTab')}</span>
            </a>
          ),
        })}
      </p>
    </section>
  )
}

// Scrollable filter chips. The chip is 36px tall; the button around it keeps a 44px tap area.
function FilterChips({ active, onChange }) {
  const { t } = useLanguage()
  return (
    <div className="-mx-4 px-4 flex gap-2 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
      {FILTERS.map(f => {
        const isActive = f.key === active
        return (
          <button
            key={f.key}
            onClick={() => onChange(f.key)}
            aria-pressed={isActive}
            className="min-h-11 flex items-center flex-shrink-0"
          >
            <span className={`h-9 px-3.5 rounded-full border flex items-center text-sm font-medium whitespace-nowrap ${
              isActive ? 'bg-ink border-ink text-white' : 'bg-surface border-line text-ink'
            }`}>
              {t(`safety.filter.${f.key}`)}
            </span>
          </button>
        )
      })}
    </div>
  )
}

// Incidents grouped by Oakland calendar day, newest first (the API sends them in order)
function groupByDay(incidents, now) {
  const groups = []
  for (const crime of incidents) {
    const days = Math.max(0, daysAgo(crime.datetime, now))
    const last = groups[groups.length - 1]
    if (last && last.days === days) last.items.push(crime)
    else groups.push({ days, datetime: crime.datetime, items: [crime] })
  }
  return groups
}

function dayHeading(group, lang, t) {
  if (group.days === 0) return t('safety.today')
  if (group.days === 1) return t('safety.yesterday')
  return monthDay(group.datetime, lang)
}

// Fetches /api/crime itself on mount (every time the Safety tab opens).
export default function SafetyTab() {
  const { lang, t } = useLanguage()
  const [incidents, setIncidents] = useState([])
  const [trend, setTrend] = useState(null)
  const [now, setNow] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)
  const [filter, setFilter] = useState('all')

  useEffect(() => {
    fetch('/api/crime')
      .then(r => r.json())
      .then(data => {
        if (Array.isArray(data?.incidents)) {
          setIncidents(data.incidents)
          setTrend(data.trend)
          setNow(Date.now())
        } else {
          setError(true)
        }
      })
      .catch(() => setError(true))
      .finally(() => setLoading(false))
  }, [])

  const active = FILTERS.find(f => f.key === filter)
  const filtered = active.match
    ? incidents.filter(c => active.match.some(k => c.crimetype?.toUpperCase().includes(k)))
    : incidents

  return (
    <div className="pt-1">

      {loading ? (
        <p className="text-base text-muted py-12 text-center">{t('safety.loading')}</p>
      ) : error ? (
        <p className="text-base text-muted py-12 text-center">{t('safety.error')}</p>
      ) : (
        <>
          {trend && <Trend trend={trend} />}

          <div className={trend ? 'mt-4' : ''}>
            <FilterChips active={filter} onChange={setFilter} />
          </div>

          <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted mt-1">
            {LEGEND.map(l => (
              <li key={l.key} className="flex items-center gap-1.5">
                <span className={`w-2 h-2 rounded-full ${l.dot}`} aria-hidden="true" />
                {t(`safety.legend.${l.key}`)}
              </li>
            ))}
          </ul>

          {filtered.length === 0 ? (
            <p className="text-base text-muted py-8 text-center">
              {filter === 'all'
                ? t('safety.empty')
                : t('safety.emptyFilter', { filter: t(`safety.filter.${filter}`).toLowerCase() })}
            </p>
          ) : (
            groupByDay(filtered, now).map((group, gi) => (
              <section key={gi} className="mt-5">
                <h2 className="text-sm font-semibold uppercase tracking-wide text-muted">
                  {dayHeading(group, lang, t)}
                </h2>
                <ul className="divide-y divide-line">
                  {group.items.map((crime, i) => (
                    <li key={i} className="py-3">
                      <div className="flex items-baseline justify-between gap-3">
                        <span className="flex items-center gap-2 text-base font-medium text-ink">
                          <span className={`w-2 h-2 rounded-full flex-shrink-0 self-center ${typeDot(crime.crimetype)}`} aria-hidden="true" />
                          {typeLabel(crime.crimetype, t)}
                        </span>
                        <span className="text-sm text-muted flex-shrink-0">
                          {group.days === 0
                            ? timeAgo(crime.datetime, now, lang, t)
                            : clock(new Date(crime.datetime), lang)}
                        </span>
                      </div>
                      <p className="text-sm text-muted mt-0.5 pl-4">{blockLabel(crime.block, t)}</p>
                    </li>
                  ))}
                </ul>
              </section>
            ))
          )}
        </>
      )}

      <p className="text-sm text-muted text-center pt-6 pb-4">
        {t('safety.footer')}
      </p>
    </div>
  )
}
