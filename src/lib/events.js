// Shared by the events API route (server) and the events UI (client).
// `start` is either a full UTC timestamp, or "YYYY-MM-DD" when the time isn't known.
const TIME_ZONE = 'America/Los_Angeles'

const dayFormat = new Intl.DateTimeFormat('en-US', {
  timeZone: TIME_ZONE, year: 'numeric', month: '2-digit', day: '2-digit',
})
const dateLabel = (date, lang) => date.toLocaleDateString(lang === 'es' ? 'es-US' : 'en-US', {
  timeZone: TIME_ZONE, weekday: 'short', month: 'short', day: 'numeric',
})
const timeLabel = (date, lang) => date.toLocaleTimeString(lang === 'es' ? 'es-US' : 'en-US', {
  timeZone: TIME_ZONE, hour: 'numeric', minute: '2-digit',
})

const isDateOnly = start => start.length === 10

// Oakland calendar day as "YYYY-MM-DD"
export function oaklandDay(date) {
  const parts = Object.fromEntries(dayFormat.formatToParts(date).map(p => [p.type, p.value]))
  return `${parts.year}-${parts.month}-${parts.day}`
}

export function eventDay(event) {
  return isDateOnly(event.start) ? event.start : oaklandDay(new Date(event.start))
}

export function addDays(day, count) {
  const date = new Date(`${day}T12:00:00Z`)
  date.setUTCDate(date.getUTCDate() + count)
  return date.toISOString().slice(0, 10)
}

// "Tue, Dec 8 · 9:30 AM"
export function formatEventStart(event, lang, t) {
  if (isDateOnly(event.start)) {
    // Midday UTC is the same calendar day in Oakland
    return `${dateLabel(new Date(`${event.start}T20:00:00Z`), lang)} · ${t('events.timeTba')}`
  }
  const date = new Date(event.start)
  return `${dateLabel(date, lang)} · ${timeLabel(date, lang)}`
}

// By day, then by time; events without a known time come first in their day
export function compareEvents(a, b) {
  const key = e => `${eventDay(e)} ${isDateOnly(e.start) ? '' : e.start}`
  return key(a) < key(b) ? -1 : key(a) > key(b) ? 1 : 0
}

// "This week" only holds weekdays left before the weekend, which fit no other group.
const GROUPS = ['today', 'thisWeek', 'thisWeekend', 'nextWeek', 'later']

function groupFor(day, today) {
  if (day <= today) return 'today'
  const weekday = new Date(`${today}T12:00:00Z`).getUTCDay()   // 0 = Sunday
  const sunday = addDays(today, (7 - weekday) % 7)
  if (day > addDays(sunday, 7)) return 'later'
  if (day > sunday) return 'nextWeek'
  return day >= addDays(sunday, -1) ? 'thisWeekend' : 'thisWeek'
}

// [{ key, events }], without empty groups
export function groupEvents(events, today) {
  return GROUPS
    .map(key => ({ key, events: events.filter(e => groupFor(eventDay(e), today) === key) }))
    .filter(group => group.events.length > 0)
}
