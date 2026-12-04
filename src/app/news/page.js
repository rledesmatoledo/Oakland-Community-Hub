'use client'
import { useLanguage } from '@/i18n/LanguageProvider'
import { useState, useEffect } from 'react'
import BackLink from '@/components/BackLink'
import TextTabs from '@/components/TextTabs'
import { timeAgo } from '@/lib/timeAgo'

const listFormat = lang => new Intl.ListFormat(lang === 'es' ? 'es' : 'en', { type: 'conjunction' })

export default function NewsPage() {
  const { lang, t } = useLanguage()
  // null while loading; `loadedAt` is the "now" for time ago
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
  const outlets = [...new Set(headlines.map(h => h.source))].sort()
  const tabs = [{ key: 'all', label: t('news.all') }, ...outlets.map(o => ({ key: o, label: o }))]
  const visible = outlet === 'all' ? headlines : headlines.filter(h => h.source === outlet)

  return (
    <main className="min-h-screen bg-canvas text-ink font-body">
      <div className="max-w-[640px] mx-auto px-4 pt-[calc(0.5rem+env(safe-area-inset-top))] pb-[calc(2rem+env(safe-area-inset-bottom))]">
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
            {outlets.length > 1 && <TextTabs tabs={tabs} active={outlet} onChange={setOutlet} className="mt-3" />}

            <ul className="mt-3 divide-y divide-line">
              {visible.map(headline => (
                <li key={headline.id}>
                  <a href={headline.url} target="_blank" rel="noopener noreferrer" className="block min-h-11 py-3">
                    <span className="block text-sm text-muted">
                      {headline.source} · {timeAgo(headline.publishedAt, loaded.loadedAt, lang, t)}
                    </span>
                    <span className="block text-base font-semibold text-ink mt-0.5">{headline.title}</span>
                    <span className="sr-only">{t('common.newTab')}</span>
                  </a>
                </li>
              ))}
            </ul>

            <p className="mt-6 pt-6 border-t border-line text-sm text-muted text-center">
              {t('news.sources', { outlets: listFormat(lang).format(loaded.sources) })}
            </p>
          </>
        )}
      </div>
    </main>
  )
}
