'use client'
import { useLanguage } from '@/i18n/LanguageProvider'
import { useState, useEffect } from 'react'
import BackLink from '@/components/BackLink'
import ExternalLinkIcon from '@/components/ExternalLinkIcon'
import TextTabs from '@/components/TextTabs'
import { addDays, oaklandDay } from '@/lib/events'
import { timeAgo } from '@/lib/timeAgo'

const listFormat = lang => new Intl.ListFormat(lang === 'es' ? 'es' : 'en', { type: 'conjunction' })

// Today and the six days before it, by Oakland calendar day. "older" only shows
// up if a slow outlet's feed reaches back further than that.
function groupHeadlines(headlines, now) {
  const today = oaklandDay(new Date(now))
  const weekStart = addDays(today, -6)
  const groupFor = h => {
    const day = oaklandDay(new Date(h.publishedAt))
    return day >= today ? 'today' : day >= weekStart ? 'thisWeek' : 'older'
  }
  return ['today', 'thisWeek', 'older']
    .map(key => ({ key, headlines: headlines.filter(h => groupFor(h) === key) }))
    .filter(group => group.headlines.length > 0)
}

function NewsRow({ headline, now }) {
  const { lang, t } = useLanguage()
  return (
    <a
      href={headline.url}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={t('news.linkLabel', { title: headline.title, outlet: headline.source })}
      className="-mx-4 px-4 py-3 min-h-11 flex items-center gap-3 hover:bg-line-soft/50 active:bg-line-soft"
    >
      <span className="flex-1 min-w-0 flex flex-col">
        <span className="text-sm text-muted">
          {headline.source} · {timeAgo(headline.publishedAt, now, lang, t)}
        </span>
        <span className="text-base font-semibold text-ink mt-0.5">{headline.title}</span>
        <span className="text-sm font-medium text-brand mt-1">{t('news.readOn', { outlet: headline.source })}</span>
      </span>
      <ExternalLinkIcon className="flex-shrink-0 text-muted" />
    </a>
  )
}

export default function NewsPage() {
  const { lang, t } = useLanguage()
  // null while loading; `loadedAt` is the "now" for time ago and grouping
  const [loaded, setLoaded] = useState(null)
  const [failed, setFailed] = useState(false)
  const [outlet, setOutlet] = useState('all')

  useEffect(() => {
    let ignore = false
    fetch('/api/news')
      .then(res => {
        if (!res.ok) throw new Error(`News API returned ${res.status}`)
        return res.json()
      })
      .then(({ headlines, sources }) => {
        if (!ignore) setLoaded({ headlines, sources, loadedAt: Date.now() })
      })
      .catch(error => {
        console.log(error)
        if (!ignore) setFailed(true)
      })
    return () => { ignore = true }
  }, [])

  const headlines = loaded?.headlines || []   // newest first from the API
  const enabled = loaded?.sources || []
  const tabs = [{ key: 'all', label: t('news.all') }, ...enabled.map(o => ({ key: o, label: o }))]
  const visible = outlet === 'all' ? headlines : headlines.filter(h => h.source === outlet)

  return (
    <main className="min-h-screen bg-canvas text-ink font-body">
      <div className="px-4 pt-[calc(0.5rem+env(safe-area-inset-top))] pb-[calc(2rem+env(safe-area-inset-bottom))]">
        <BackLink />
        <h1 className="font-display font-extrabold text-3xl tracking-[-0.02em] leading-tight mt-2">
          {t('news.title')}
        </h1>

        {failed ? (
          <p className="text-base text-muted text-center mt-8">{t('news.error')}</p>
        ) : !loaded ? (
          <p className="text-base text-muted text-center mt-8">{t('news.loading')}</p>
        ) : headlines.length === 0 ? (
          <p className="text-base text-muted text-center mt-8">{t('news.empty')}</p>
        ) : (
          <>
            {enabled.length >= 2 && <TextTabs tabs={tabs} active={outlet} onChange={setOutlet} className="mt-3" />}

            {visible.length === 0 ? (
              <p className="text-base text-muted text-center mt-8">{t('news.emptyOutlet', { outlet })}</p>
            ) : groupHeadlines(visible, loaded.loadedAt).map(group => (
              <section key={group.key} className="mt-6">
                <h2 className="font-display font-bold text-xl tracking-[-0.01em]">{t(`news.group.${group.key}`)}</h2>
                <ul className="mt-1 divide-y divide-line">
                  {group.headlines.map(headline => (
                    <li key={headline.id}>
                      <NewsRow headline={headline} now={loaded.loadedAt} />
                    </li>
                  ))}
                </ul>
              </section>
            ))}

            <p className="mt-6 pt-6 border-t border-line text-sm text-muted text-center">
              {t('news.sources', { outlets: listFormat(lang).format(enabled) })}
            </p>
          </>
        )}
      </div>
    </main>
  )
}
