'use client'
import { useLanguage } from '@/i18n/LanguageProvider'
import { useState, useEffect } from 'react'
import TextTabs from './TextTabs'
import { hasKey } from '@/i18n'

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

const localeFor = lang => (lang === 'es' ? 'es-US' : 'en-US')

function timeAgo(datetime, now, lang, t) {
  const then = new Date(datetime)
  const mins = Math.max(0, Math.round((now - then) / 60000))
  if (mins < 1) return t('safety.justNow')
  if (mins < 60) return t('safety.minutesAgo', { n: mins })
  const hours = Math.round(mins / 60)
  if (hours < 24) return t('safety.hoursAgo', { n: hours })
  const days = Math.round(hours / 24)
  if (days < 7) return t('safety.daysAgo', { n: days })
  return then.toLocaleDateString(localeFor(lang), { month: 'short', day: 'numeric' })
}

// "2026-10-01" / "2026-10-08" -> "Oct 1–8" or "1–8 de oct"
function periodLabel({ start, end }, lang) {
  const day = s => new Date(`${s}T12:00:00Z`)
  const opts = { timeZone: 'UTC', month: 'short', day: 'numeric' }
  if (lang === 'es') return new Intl.DateTimeFormat('es-US', opts).formatRange(day(start), day(end))
  const startText = day(start).toLocaleDateString('en-US', opts)
  return start === end
    ? startText
    : `${startText}–${day(end).toLocaleDateString('en-US', { timeZone: 'UTC', day: 'numeric' })}`
}

function Trend({ trend }) {
  const { lang, t } = useLanguage()
  const diff = trend.thisMonth - trend.lastMonth
  const period = periodLabel(trend.lastPeriod, lang)
  return (
    <section className="mt-6" aria-label={t('safety.trend')}>
      <p className="text-base text-ink">{t('safety.trend')}</p>
      <p className="font-display font-extrabold text-5xl text-ink tracking-[-0.02em] mt-1">
        {trend.thisMonth}
      </p>
      <p className="text-sm text-muted mt-1">
        {t('safety.citywide', { period: periodLabel(trend.thisPeriod, lang) })}
      </p>
      <p className="text-sm text-ink mt-1">
        {diff === 0 ? t('safety.same', { period }) : (
          <>
            <span className={diff < 0 ? 'text-brand' : 'text-danger'} aria-hidden="true">
              {diff < 0 ? '↓' : '↑'}
            </span>{' '}
            {t(diff < 0 ? 'safety.fewer' : 'safety.more', { count: Math.abs(diff), period })}
          </>
        )}
      </p>
    </section>
  )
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
    <div>
      <h1 className="font-display font-extrabold text-3xl text-ink tracking-[-0.02em]">{t('safety.title')}</h1>
      <p className="text-sm text-muted mt-1">{t('safety.subtitle')}</p>

      {loading ? (
        <p className="text-base text-muted py-12 text-center">{t('safety.loading')}</p>
      ) : error ? (
        <p className="text-base text-muted py-12 text-center">{t('safety.error')}</p>
      ) : (
        <>
          {trend && <Trend trend={trend} />}

          <TextTabs tabs={FILTERS.map(f => ({ key: f.key, label: t(`safety.filter.${f.key}`) }))} active={filter} onChange={setFilter} className="mt-6" />

          {filtered.length === 0 ? (
            <p className="text-base text-muted py-8 text-center">
              {filter === 'all'
                ? t('safety.empty')
                : t('safety.emptyFilter', { filter: t(`safety.filter.${filter}`).toLowerCase() })}
            </p>
          ) : (
            <ul className="divide-y divide-line">
              {filtered.map((crime, i) => (
                <li key={i} className="py-3">
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="flex items-center gap-2 text-base font-medium text-ink">
                      <span className={`w-2 h-2 rounded-full flex-shrink-0 self-center ${typeDot(crime.crimetype)}`} aria-hidden="true" />
                      {typeLabel(crime.crimetype, t)}
                    </span>
                    <span className="text-sm text-muted flex-shrink-0">{timeAgo(crime.datetime, now, lang, t)}</span>
                  </div>
                  <p className="text-sm text-muted mt-0.5 pl-4">{blockLabel(crime.block, t)}</p>
                </li>
              ))}
            </ul>
          )}
        </>
      )}

      <p className="text-sm text-muted text-center pt-6 pb-4">
        {t('safety.footer')}
      </p>
    </div>
  )
}
