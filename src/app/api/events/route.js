import { unstable_cache } from 'next/cache'
import { addDays, compareEvents, eventDay, oaklandDay } from '@/lib/events'

const HOUR_MS = 60 * 60 * 1000
const DAY_MS = 24 * HOUR_MS
const STARTED_GRACE_MS = 2 * HOUR_MS   // keep events listed this long after they start

const FETCH_TIMEOUT_MS = 8000
const COUNCIL_DAYS = 60
const GOOD_TTL_S = 60 * 60            // a good council result is reused this long
const RETRY_MS = 5 * 60 * 1000        // after an error or empty result, wait this long to retry

// Pass cache: 'no-store' to skip the Next.js fetch cache. Error responses are never cached.
async function fetchJson(url, cacheOptions = { next: { revalidate: 3600 } }) {
  const res = await fetch(url, { ...cacheOptions, signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) })
  if (!res.ok) throw new Error(`Events source returned ${res.status}`)
  return res.json()
}

const isHttpUrl = url => /^https?:\/\//.test(url || '')

// Oakland wall-clock time -> UTC timestamp, with daylight saving handled
function oaklandToUtc(day, hour, minute) {
  const target = `${day} ${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`
  const format = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Los_Angeles', hourCycle: 'h23',
    year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit',
  })
  // Oakland is UTC-7 or UTC-8
  for (const offset of [7, 8]) {
    const date = new Date(Date.UTC(+day.slice(0, 4), day.slice(5, 7) - 1, +day.slice(8), hour + offset, minute))
    const p = Object.fromEntries(format.formatToParts(date).map(x => [x.type, x.value]))
    if (`${p.year}-${p.month}-${p.day} ${p.hour}:${p.minute}` === target) return date.toISOString()
  }
  return day
}

// --- City Council meetings (Legistar) ---

// Some cancelled meetings say so only in the comment. The comment must say "this
// meeting": a replacement meeting's comment can mention the cancelled one.
function isCancelled(row) {
  return /cancel/i.test(row.EventBodyName || '')
    || /this meeting (is|was|has been)( hereby)? cancel/i.test(row.EventComment || '')
}

function legistarStart(row) {
  const day = row.EventDate.slice(0, 10)
  const match = /^(\d{1,2}):(\d{2})\s*([AP])M$/i.exec((row.EventTime || '').trim())
  if (!match) return day
  const hour = (Number(match[1]) % 12) + (match[3].toUpperCase() === 'P' ? 12 : 0)
  return oaklandToUtc(day, hour, Number(match[2]))
}

async function getCouncilEvents(today) {
  const params = new URLSearchParams({
    $filter: `EventDate ge datetime'${today}' and EventDate le datetime'${addDays(today, COUNCIL_DAYS)}'`,
    $orderby: 'EventDate',
  })
  // Not fetch-cached: getCachedCouncilEvents below caches only good results
  const rows = await fetchJson(`https://webapi.legistar.com/v1/oakland/events?${params}`, { cache: 'no-store' })
  return rows
    .filter(row => !isCancelled(row) && row.EventBodyName && isHttpUrl(row.EventInSiteURL))
    .map(row => ({
      id: `legistar-${row.EventId}`,
      // Legistar marks committees with a leading "*"
      title: row.EventBodyName.replace(/^[*\s]+/, '').trim(),
      start: legistarStart(row),
      venue: (row.EventLocation || '').replace(/\s+/g, ' ').trim(),
      source: 'City Council',
      url: row.EventInSiteURL,
      kind: 'Civic',
    }))
}

// Good council results are kept in Next.js's persistent data cache, shared by all
// server instances and surviving cold starts. A result is fresh for an hour; after
// that the stale one is still served while a refresh runs in the background. An
// error or empty result throws, and Next.js then keeps the stale (last good) entry.
// With no entry at all (first ever fetch), the error reaches GET.
//
// A failed refresh is retried on the next request, so failures are paced here: within
// RETRY_MS of the last failure this instance skips Legistar. (Per instance: a new one
// may try once sooner.)
let lastCouncilFailureAt = 0

async function fetchGoodCouncilEvents() {
  if (Date.now() - lastCouncilFailureAt < RETRY_MS) throw new Error('Waiting to retry Legistar')
  try {
    const events = await getCouncilEvents(oaklandDay(new Date()))
    if (events.length === 0) throw new Error('Legistar returned no meetings')
    return events
  } catch (error) {
    lastCouncilFailureAt = Date.now()
    console.error('Legistar events fetch failed:', error?.name === 'TimeoutError' ? 'timed out' : error?.message)
    throw error
  }
}

const getCachedCouncilEvents = unstable_cache(fetchGoodCouncilEvents, ['legistar-council-60d'], { revalidate: GOOD_TTL_S })

// --- Ticketmaster ---

const SEGMENT_KINDS = {
  Music: 'Music',
  Sports: 'Sports',
  'Arts & Theatre': 'Arts',
  Film: 'Film',
}

function ticketmasterKind(event) {
  const c = event.classifications?.find(x => x.primary) || event.classifications?.[0]
  if (c?.genre?.name === 'Family' || c?.segment?.name === 'Family') return 'Family'
  return SEGMENT_KINDS[c?.segment?.name] || (c?.family ? 'Family' : 'Other')
}

function ticketmasterStart(event) {
  const start = event.dates?.start
  if (!start || start.dateTBA || start.dateTBD) return null
  if (start.dateTime && !start.timeTBA && !start.noSpecificTime) return new Date(start.dateTime).toISOString()
  return start.localDate || null
}

async function getTicketmasterEvents(key, now) {
  // Rounded to the hour, so the URL (and its cache entry) stays the same for an hour
  const from = Math.floor(now / HOUR_MS) * HOUR_MS
  const iso = ms => new Date(ms).toISOString().replace('.000Z', 'Z')
  const params = new URLSearchParams({
    apikey: key,
    city: 'Oakland',
    stateCode: 'CA',
    startDateTime: iso(from),
    endDateTime: iso(from + 14 * DAY_MS),
    sort: 'date,asc',
    size: '50',
  })
  const data = await fetchJson(`https://app.ticketmaster.com/discovery/v2/events.json?${params}`)
  return (data._embedded?.events || [])
    .filter(e => !['cancelled', 'canceled', 'postponed'].includes(e.dates?.status?.code))
    .map(e => ({
      id: `ticketmaster-${e.id}`,
      title: e.name,
      start: ticketmasterStart(e),
      venue: e._embedded?.venues?.[0]?.name || '',
      source: 'Ticketmaster',
      url: e.url,
      kind: ticketmasterKind(e),
    }))
    .filter(e => e.title && e.start && isHttpUrl(e.url))
}

export async function GET() {
  const now = Date.now()
  const today = oaklandDay(new Date(now))
  const key = process.env.TICKETMASTER_API_KEY   // server only

  const sources = [getCachedCouncilEvents()]
  if (key) {
    sources.push(getTicketmasterEvents(key, now).catch(error => {
      console.error('Ticketmaster events fetch failed:', error?.name === 'TimeoutError' ? 'timed out' : error?.message)
      throw error
    }))
  }
  const results = await Promise.allSettled(sources)

  // Only when every source failed and there is no saved council list
  if (results.every(r => r.status === 'rejected')) {
    return Response.json({ error: 'Failed to fetch events' }, { status: 502 })
  }

  const events = results
    .flatMap(r => (r.status === 'fulfilled' ? r.value : []))
    .filter(e => (e.start.length === 10
      ? eventDay(e) >= today
      : Date.parse(e.start) > now - STARTED_GRACE_MS))
    .sort(compareEvents)
  return Response.json({ events })
}
