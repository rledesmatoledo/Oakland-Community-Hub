'use client'
import { useLanguage } from '@/i18n/LanguageProvider'
import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { createClient } from '@/lib/supabase'
import TextTabs from '@/components/TextTabs'
import RelativeTime from '@/components/RelativeTime'
import { isHiddenNow, needsReview } from '@/lib/mod'
import { shortDate } from '@/lib/timeAgo'
import { useNow } from '@/lib/useNow'
import QueueDetail from './QueueDetail'
import UserDetail from './UserDetail'

const WEEK_MS = 7 * 24 * 60 * 60 * 1000
const cardClass = 'block w-full text-left bg-surface border border-line rounded-xl p-4 hover:bg-canvas active:bg-line-soft'

export function ReasonList({ reasons }) {
  const { t } = useLanguage()
  return Object.entries(reasons)
    .sort((a, b) => b[1] - a[1])
    .map(([reason, n]) => `${t(`report.${reason}`)} ${n}`)
    .join(' · ')
}

function Stat({ value, label }) {
  return (
    <div className="px-3 py-3 text-center">
      <p className="font-display font-extrabold text-2xl text-ink">{value ?? '–'}</p>
      <p className="text-sm text-muted">{label}</p>
    </div>
  )
}

function QueueRow({ item, onOpen }) {
  const { t } = useLanguage()
  return (
    <button onClick={onOpen} className={cardClass}>
      <span className="flex items-center justify-between gap-3 text-sm text-muted">
        <span className="font-medium text-ink">{t(`mod.type.${item.item_type}`)}</span>
        <RelativeTime datetime={item.created_at} />
      </span>
      <span className="block text-base text-ink mt-1 line-clamp-2">{item.content}</span>
      <span className="block text-sm mt-2">
        {item.report_count > 0 && (
          <span className="text-muted">
            {t('mod.reports', { count: item.report_count })} · <ReasonList reasons={item.reasons} />
          </span>
        )}
        {isHiddenNow(item) && (
          <span className="block font-medium text-danger">
            {t(item.mod_hidden ? 'mod.hiddenByMod' : 'mod.autoHidden')}
          </span>
        )}
      </span>
    </button>
  )
}

function Badge({ children }) {
  return <span className="text-sm font-medium text-brand border border-line rounded-md px-1.5">{children}</span>
}

function UserRow({ user, now, onOpen }) {
  const { lang, t } = useLanguage()
  const isNew = now - Date.parse(user.joined) < WEEK_MS
  return (
    <button onClick={onOpen} className="block w-full text-left min-h-11 py-3 hover:bg-line-soft/50 active:bg-line-soft">
      <span className="flex items-center gap-2 flex-wrap">
        <span className="text-base font-semibold text-ink">{user.username}</span>
        {isNew && <Badge>{t('mod.new')}</Badge>}
        {user.is_admin && <Badge>{t('mod.admin')}</Badge>}
      </span>
      <span className="block text-sm text-muted mt-0.5">
        {[user.zip_code, t('mod.joined', { date: shortDate(user.joined, lang) })].filter(Boolean).join(' · ')}
        {user.public_reports_count > 0 && (
          <span className="text-danger font-medium"> · {t('mod.reports', { count: user.public_reports_count })}</span>
        )}
      </span>
    </button>
  )
}

export default function ModPage() {
  const { t } = useLanguage()
  const [supabase] = useState(createClient)
  const now = useNow()
  const [tab, setTab] = useState('review')
  const [queue, setQueue] = useState(null)   // null while loading
  const [weekReports, setWeekReports] = useState(null)
  const [users, setUsers] = useState(null)
  const [failed, setFailed] = useState(false)
  const [search, setSearch] = useState('')
  const [openItem, setOpenItem] = useState(null)   // queue row shown in detail
  const [openUserId, setOpenUserId] = useState(null)
  const [reloads, setReloads] = useState(0)

  useEffect(() => {
    let ignore = false
    Promise.all([supabase.rpc('mod_queue'), supabase.rpc('mod_stats'), supabase.rpc('mod_users')])
      .then(([q, s, u]) => {
        if (ignore) return
        const error = q.error || s.error || u.error
        if (error) console.log(error)
        setFailed(Boolean(error))
        if (q.data) setQueue(q.data)
        if (s.data) setWeekReports(s.data[0]?.reports_this_week ?? 0)
        if (u.data) setUsers(u.data)
      })
    return () => { ignore = true }
  }, [supabase, reloads])

  // After Keep, Hide or Delete: back to the list, with fresh data
  const afterAction = useCallback(() => {
    setOpenItem(null)
    setReloads(n => n + 1)
    window.scrollTo(0, 0)
  }, [])

  if (openItem) {
    return <QueueDetail item={openItem} supabase={supabase} onBack={() => setOpenItem(null)} onDone={afterAction} />
  }
  if (openUserId) {
    return <UserDetail userId={openUserId} supabase={supabase} onBack={() => setOpenUserId(null)} />
  }

  const review = (queue || []).filter(needsReview)
  const hidden = (queue || []).filter(isHiddenNow)
  const query = search.trim().toLowerCase()
  const shownUsers = (users || []).filter(u => !query || u.username.toLowerCase().includes(query))
  const items = tab === 'review' ? review : hidden

  return (
    <main className="min-h-screen bg-canvas text-ink font-body">
      <div className="px-4 pt-[calc(0.5rem+env(safe-area-inset-top))] pb-[calc(2rem+env(safe-area-inset-bottom))]">
        <Link href="/?tab=me" className="inline-flex items-center min-h-11 text-base font-medium text-brand">
          ‹ {t('nav.me')}
        </Link>
        <h1 className="font-display font-extrabold text-3xl tracking-[-0.02em] leading-tight mt-2">{t('mod.title')}</h1>

        <div className="mt-4 grid grid-cols-3 divide-x divide-line border-y border-line">
          <Stat value={queue && review.length} label={t('mod.statReview')} />
          <Stat value={queue && hidden.length} label={t('mod.statHidden')} />
          <Stat value={weekReports} label={t('mod.statWeek')} />
        </div>

        {failed && <p role="alert" className="text-sm text-danger mt-3">{t('mod.loadError')}</p>}

        <TextTabs
          tabs={[
            { key: 'review', label: t('mod.tabReview') },
            { key: 'hidden', label: t('mod.tabHidden') },
            { key: 'users', label: t('mod.tabUsers') },
          ]}
          active={tab}
          onChange={setTab}
          className="mt-4"
        />

        {tab !== 'users' ? (
          !queue ? (
            <p className="text-base text-muted text-center mt-8">{t('mod.loading')}</p>
          ) : items.length === 0 ? (
            <p className="text-base text-muted text-center mt-8">
              {t(tab === 'review' ? 'mod.emptyReview' : 'mod.emptyHidden')}
            </p>
          ) : (
            <ul className="mt-4 flex flex-col gap-3">
              {items.map(item => (
                <li key={`${item.item_type}-${item.id}`}>
                  <QueueRow item={item} onOpen={() => setOpenItem(item)} />
                </li>
              ))}
            </ul>
          )
        ) : (
          <>
            <label htmlFor="mod-user-search" className="block text-sm font-medium text-ink mt-4">
              {t('mod.searchLabel')}
            </label>
            <input
              id="mod-user-search"
              type="search"
              value={search}
              onChange={e => setSearch(e.target.value)}
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              className="mt-1 w-full min-h-11 px-3 rounded-[10px] border border-field-border bg-surface text-base text-ink"
            />
            {!users ? (
              <p className="text-base text-muted text-center mt-8">{t('mod.loading')}</p>
            ) : shownUsers.length === 0 ? (
              <p className="text-base text-muted text-center mt-8">{t('mod.noUsers')}</p>
            ) : (
              <ul className="mt-2 divide-y divide-line">
                {shownUsers.map(user => (
                  <li key={user.user_id}>
                    <UserRow user={user} now={now} onOpen={() => setOpenUserId(user.user_id)} />
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </div>
    </main>
  )
}
