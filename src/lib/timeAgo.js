// Post, comment, news and Safety timestamps, in Oakland time.
// `now` is passed in so render stays pure (see useNow).
const TIME_ZONE = 'America/Los_Angeles'
const DAY_MS = 24 * 60 * 60 * 1000

const locale = lang => (lang === 'es' ? 'es-US' : 'en-US')
const format = (date, lang, options) => date.toLocaleString(locale(lang), { timeZone: TIME_ZONE, ...options })

// "7:42 PM" / "7:42 p. m."
export function clock(date, lang) {
  const text = format(date, lang, { hour: 'numeric', minute: '2-digit' })
  return lang === 'es' ? text.replace(/([ap])\.\s?m\./g, '$1. m.') : text
}

// Oakland calendar day as a whole number, so days can be subtracted
function dayNumber(date) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-US', { timeZone: TIME_ZONE, year: 'numeric', month: 'numeric', day: 'numeric' })
      .formatToParts(date).map(p => [p.type, Number(p.value)])
  )
  return Date.UTC(parts.year, parts.month - 1, parts.day) / DAY_MS
}

const yearOf = date => format(date, 'en', { year: 'numeric' })

// "Just now", "12m", "3h", "Yesterday · 7:42 PM", "Tue · 7:42 PM", "Dec 3", "Dec 3, 2025"
export function timeAgo(datetime, now, lang, t) {
  const date = new Date(datetime)
  const mins = Math.floor((now - date) / 60000)
  if (mins < 1) return t('time.justNow')
  if (mins < 60) return t('time.minutesAgo', { n: mins })
  const days = dayNumber(new Date(now)) - dayNumber(date)
  if (days <= 0) return t('time.hoursAgo', { n: Math.floor(mins / 60) })
  if (days === 1) return t('time.yesterday', { time: clock(date, lang) })
  if (days < 7) return `${format(date, lang, { weekday: 'short' })} · ${clock(date, lang)}`
  return yearOf(date) === yearOf(new Date(now))
    ? format(date, lang, { month: 'short', day: 'numeric' })
    : format(date, lang, { month: 'short', day: 'numeric', year: 'numeric' })
}

// "Thursday, December 3, 2026 · 7:42 PM"
export function fullDateTime(datetime, lang) {
  const date = new Date(datetime)
  return `${format(date, lang, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })} · ${clock(date, lang)}`
}

// "2026-12", for comparing months
export function monthKey(datetime) {
  return new Date(datetime).toLocaleDateString('en-CA', { timeZone: TIME_ZONE, year: 'numeric', month: '2-digit' })
}

// "November 2026" / "noviembre de 2026"
export function monthLabel(datetime, lang) {
  return format(new Date(datetime), lang, { month: 'long', year: 'numeric' })
}

// "Dec 3, 2026" / "3 dic 2026"
export function shortDate(datetime, lang) {
  return format(new Date(datetime), lang, { month: 'short', day: 'numeric', year: 'numeric' })
}

// "Dec 2026" / "dic 2026"
export function shortMonthYear(datetime, lang) {
  return format(new Date(datetime), lang, { month: 'short', year: 'numeric' })
}

// Whole Oakland calendar days between datetime and now (0 = today, 1 = yesterday)
export function daysAgo(datetime, now) {
  return dayNumber(new Date(now)) - dayNumber(new Date(datetime))
}

// "Dec 15" / "15 dic"
export function monthDay(datetime, lang) {
  return format(new Date(datetime), lang, { month: 'short', day: 'numeric' })
}

// "Dec" / "dic"
export function shortMonth(datetime, lang) {
  return format(new Date(datetime), lang, { month: 'short' })
}
