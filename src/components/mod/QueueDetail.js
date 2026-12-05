'use client'
import { useLanguage } from '@/i18n/LanguageProvider'
import { useState } from 'react'
import Link from 'next/link'
import ConfirmDialog from '@/components/ConfirmDialog'
import RelativeTime from '@/components/RelativeTime'
import { CategoryTag } from '@/components/PostCard'
import { isHiddenNow } from '@/lib/mod'

const buttonClass = 'min-h-11 px-5 rounded-[10px] text-base font-semibold disabled:opacity-50'

function Section({ title, children }) {
  return (
    <section className="py-4 border-t border-line">
      <h2 className="font-display font-bold text-lg tracking-[-0.01em] text-ink">{title}</h2>
      <div className="mt-2">{children}</div>
    </section>
  )
}

// One post or comment from the queue: full text, reports, author, and Keep / Hide / Delete.
export default function QueueDetail({ item, supabase, onBack, onDone }) {
  const { t } = useLanguage()
  const [confirm, setConfirm] = useState(null)   // 'reveal' | 'delete'
  const [author, setAuthor] = useState(null)     // revealed username
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(false)
  const target = { target_type: item.item_type, target_id: item.id }

  async function run(fn) {
    setBusy(true)
    setError(false)
    const { error } = await supabase.rpc(fn, target)
    setBusy(false)
    setConfirm(null)
    if (error) {
      console.log(error)
      setError(true)
      return
    }
    onDone()
  }

  async function revealAuthor() {
    const { data, error } = await supabase.rpc('mod_reveal_author', target)
    setConfirm(null)
    if (error) {
      console.log(error)
      setError(true)
      return
    }
    setAuthor(data)
  }

  const reasons = Object.entries(item.reasons).sort((a, b) => b[1] - a[1])
  // Hidden posts aren't in the feed, so only link when it can open
  const canOpen = item.item_type === 'comment' || !isHiddenNow(item)

  return (
    <main className="min-h-screen bg-canvas text-ink font-body">
      <div className="px-4 pt-[calc(0.5rem+env(safe-area-inset-top))] pb-[calc(2rem+env(safe-area-inset-bottom))]">
        <button onClick={onBack} className="min-h-11 text-base font-medium text-brand">
          ‹ {t('mod.title')}
        </button>

        <article className="mt-2 pb-4">
          <div className="flex items-center justify-between gap-3 text-sm text-muted">
            {item.category
              ? <CategoryTag category={item.category} />
              : <span className="font-medium text-ink">{t(`mod.type.${item.item_type}`)}</span>}
            <RelativeTime datetime={item.created_at} />
          </div>
          <p className="text-lg text-ink mt-3 whitespace-pre-wrap break-words">{item.content}</p>
          {item.zip_code && <p className="text-sm text-muted mt-2">{item.zip_code}</p>}
          {isHiddenNow(item) && (
            <p className="text-sm font-medium text-danger mt-2">
              {t(item.mod_hidden ? 'mod.hiddenByMod' : 'mod.autoHidden')}
            </p>
          )}
          {canOpen && (
            <Link
              href={`/?post=${item.post_id}&from=mod`}
              className="inline-flex items-center min-h-11 text-base font-medium text-brand"
            >
              {t(item.item_type === 'comment' ? 'mod.openPost' : 'mod.openInFeed')}
            </Link>
          )}
        </article>

        <Section title={t('mod.reportsTitle')}>
          {reasons.length === 0 ? (
            <p className="text-base text-muted">{t('mod.noOpenReports')}</p>
          ) : (
            <ul className="divide-y divide-line">
              {reasons.map(([reason, n]) => (
                <li key={reason} className="py-2 flex justify-between gap-4 text-base">
                  <span className="text-ink">{t(`report.${reason}`)}</span>
                  <span className="text-muted">{n}</span>
                </li>
              ))}
            </ul>
          )}
        </Section>

        <Section title={t('mod.authorTitle')}>
          {!item.is_anonymous ? (
            <p className="text-base text-ink">{item.author_name}</p>
          ) : author ? (
            <p className="text-base text-ink">
              {author} <span className="text-sm text-muted">· {t('mod.revealedLogged')}</span>
            </p>
          ) : (
            <div className="flex items-center justify-between gap-4">
              <p className="text-base text-ink">{t('post.anonymous')}</p>
              <button
                onClick={() => setConfirm('reveal')}
                className="min-h-11 px-4 rounded-[10px] border border-field-border text-base font-medium text-ink"
              >
                {t('mod.revealAuthor')}
              </button>
            </div>
          )}
        </Section>

        <section className="pt-4 border-t border-line">
          {error && <p role="alert" className="text-sm text-danger mb-3">{t('mod.actionError')}</p>}
          <div className="flex flex-wrap gap-3">
            <button disabled={busy} onClick={() => run('mod_keep')} className={`${buttonClass} bg-brand text-white`}>
              {t(item.mod_hidden ? 'mod.keepUnhide' : 'mod.keep')}
            </button>
            {!item.mod_hidden && (
              <button
                disabled={busy}
                onClick={() => run('mod_hide')}
                className={`${buttonClass} border border-field-border text-ink font-medium`}
              >
                {t('mod.hide')}
              </button>
            )}
            <button disabled={busy} onClick={() => setConfirm('delete')} className={`${buttonClass} bg-danger text-white ml-auto`}>
              {t('common.delete')}
            </button>
          </div>
          <p className="text-sm text-muted mt-3">{t('mod.actionsHelp')}</p>
        </section>
      </div>

      {confirm === 'reveal' && (
        <ConfirmDialog
          message={t('mod.revealAuthorConfirm')}
          confirmLabel={t('mod.reveal')}
          onCancel={() => setConfirm(null)}
          onConfirm={revealAuthor}
        />
      )}
      {confirm === 'delete' && (
        <ConfirmDialog
          message={t('mod.deleteConfirm')}
          confirmLabel={t('common.delete')}
          danger
          onCancel={() => setConfirm(null)}
          onConfirm={() => run('mod_delete')}
        />
      )}
    </main>
  )
}
