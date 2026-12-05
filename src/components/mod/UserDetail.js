'use client'
import { useLanguage } from '@/i18n/LanguageProvider'
import { useEffect, useState } from 'react'
import ConfirmDialog from '@/components/ConfirmDialog'
import RelativeTime from '@/components/RelativeTime'
import { shortDate } from '@/lib/timeAgo'

// One account: username, zip, joined, public posts, and a logged "Reveal email".
// Nothing posted anonymously is shown here.
export default function UserDetail({ userId, supabase, onBack }) {
  const { lang, t } = useLanguage()
  const [user, setUser] = useState(null)
  const [failed, setFailed] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const [email, setEmail] = useState(null)
  const [emailError, setEmailError] = useState(false)

  useEffect(() => {
    let ignore = false
    supabase.rpc('mod_user_detail', { user_id: userId }).then(({ data, error }) => {
      if (ignore) return
      if (error) console.log(error)
      if (error || !data) setFailed(true)
      else setUser(data)
    })
    return () => { ignore = true }
  }, [supabase, userId])

  async function revealEmail() {
    const { data, error } = await supabase.rpc('mod_reveal_email', { user_id: userId })
    setConfirming(false)
    if (error) {
      console.log(error)
      setEmailError(true)
      return
    }
    setEmailError(false)
    setEmail(data)
  }

  return (
    <main className="min-h-screen bg-canvas text-ink font-body">
      <div className="px-4 pt-[calc(0.5rem+env(safe-area-inset-top))] pb-[calc(2rem+env(safe-area-inset-bottom))]">
        <button onClick={onBack} className="min-h-11 text-base font-medium text-brand">
          ‹ {t('mod.tabUsers')}
        </button>

        {failed ? (
          <p className="text-base text-muted text-center mt-8">{t('mod.loadError')}</p>
        ) : !user ? (
          <p className="text-base text-muted text-center mt-8">{t('mod.loading')}</p>
        ) : (
          <>
            <h1 className="font-display font-extrabold text-3xl tracking-[-0.02em] leading-tight mt-2 break-words">
              {user.username}
            </h1>
            <p className="text-sm text-muted mt-1">
              {[user.zip_code, t('mod.joined', { date: shortDate(user.joined, lang) })].filter(Boolean).join(' · ')}
            </p>

            <section className="mt-4 py-4 border-y border-line">
              <h2 className="font-display font-bold text-lg tracking-[-0.01em]">{t('mod.emailTitle')}</h2>
              {email ? (
                <p className="text-base text-ink mt-2 break-all">
                  {email} <span className="text-sm text-muted">· {t('mod.revealedLogged')}</span>
                </p>
              ) : (
                <button
                  onClick={() => setConfirming(true)}
                  className="mt-2 min-h-11 px-4 rounded-[10px] border border-field-border text-base font-medium text-ink"
                >
                  {t('mod.revealEmail')}
                </button>
              )}
              {emailError && <p role="alert" className="text-sm text-danger mt-2">{t('mod.actionError')}</p>}
            </section>

            <section className="mt-6">
              <h2 className="font-display font-bold text-lg tracking-[-0.01em]">{t('mod.publicPosts')}</h2>
              {user.posts.length === 0 ? (
                <p className="text-base text-muted mt-2">{t('mod.noPublicPosts')}</p>
              ) : (
                <ul className="mt-1 divide-y divide-line">
                  {user.posts.map(post => (
                    <li key={post.id} className="py-3">
                      <RelativeTime datetime={post.created_at} className="text-sm text-muted" />
                      <p className="text-base text-ink mt-0.5 whitespace-pre-wrap break-words">{post.content}</p>
                    </li>
                  ))}
                </ul>
              )}
              <p className="text-sm text-muted mt-4">{t('mod.anonymousNote')}</p>
            </section>
          </>
        )}
      </div>

      {confirming && (
        <ConfirmDialog
          message={t('mod.revealEmailConfirm')}
          confirmLabel={t('mod.reveal')}
          onCancel={() => setConfirming(false)}
          onConfirm={revealEmail}
        />
      )}
    </main>
  )
}
