// "5m ago", "3h ago", "2d ago", then a short date. `now` is passed in so render stays pure.
export function timeAgo(datetime, now, lang, t) {
  const then = new Date(datetime)
  const mins = Math.max(0, Math.round((now - then) / 60000))
  if (mins < 1) return t('time.justNow')
  if (mins < 60) return t('time.minutesAgo', { n: mins })
  const hours = Math.round(mins / 60)
  if (hours < 24) return t('time.hoursAgo', { n: hours })
  const days = Math.round(hours / 24)
  if (days < 7) return t('time.daysAgo', { n: days })
  return then.toLocaleDateString(lang === 'es' ? 'es-US' : 'en-US', { month: 'short', day: 'numeric' })
}
