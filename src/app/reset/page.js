"use client"
import { useLanguage } from '@/i18n/LanguageProvider'
import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase'
import { useRouter } from 'next/navigation'
import { authErrorKey } from '@/lib/authErrors'
import { rich } from '@/i18n/rich'
import Link from 'next/link'
import AuthShell, { ErrorNotice, SuccessNotice, inputClass, labelClass, primaryButtonClass, linkClass, helperClass } from '@/components/AuthShell'

export default function ResetPage() {
  const { t } = useLanguage()
  const [password, setPassword] = useState('')
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  // 'checking' until Supabase finishes processing the link, then 'ready' or 'invalid'
  const [status, setStatus] = useState('checking')
  const router = useRouter()

  const supabase = createClient()

  useEffect(() => {
    // The Supabase client exchanges the code in the URL on its own and then
    // emits PASSWORD_RECOVERY. INITIAL_SESSION tells us whether a session exists at all.
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'PASSWORD_RECOVERY') {
        setStatus('ready')
      } else if (event === 'INITIAL_SESSION') {
        if (session) {
          setStatus('ready')
          return
        }
        // Expired or already-used links end up here
        setStatus(prev => (prev === 'ready' ? prev : 'invalid'))
      }
    })

    return () => subscription.unsubscribe()
  }, [supabase])

  async function handleReset(e) {
    e.preventDefault()
    setLoading(true)
    setError('')
    setMessage('')

    try {
      const { error } = await supabase.auth.updateUser({ password })
      if (error) {
        setError(authErrorKey(error))
      } else {
        setMessage('auth.updated')
        // A new password ends every session, on all devices
        await supabase.auth.signOut({ scope: 'global' })
        setTimeout(() => router.push('/login'), 1500)
      }
    } catch (err) {
      setError(authErrorKey(err))
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthShell
      title={t('auth.newTitle')}
      subtitle={t('auth.newSubtitle')}
    >
      {error && <ErrorNotice>{t(error)}</ErrorNotice>}
      {message && <SuccessNotice>{t(message)}</SuccessNotice>}

      {status === 'checking' && (
        <p className={`${helperClass} mb-4`}>{t('auth.verifying')}</p>
      )}
      {status === 'invalid' && !message && (
        <p className="text-base text-muted mb-4">
          {rich(t('auth.linkInvalid'), { link: <Link href="/forgot" className={linkClass}>{t('auth.requestNew')}</Link> })}
        </p>
      )}

      <form onSubmit={handleReset} className="flex flex-col gap-4">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="new-password" className={labelClass}>{t('auth.newPassword')}</label>
          <input
            id="new-password"
            type="password"
            placeholder={t('auth.newPassword')}
            aria-label={t('auth.newPassword')}
            value={password}
            onChange={e => setPassword(e.target.value)}
            aria-describedby="password-hint"
            className={inputClass}
            minLength={8}
            required
          />
          <p id="password-hint" className={helperClass}>
            {t('auth.passwordHint')}
          </p>
        </div>

        <button
          type="submit"
          disabled={loading || status !== 'ready'}
          className={primaryButtonClass}
        >
          {t(loading ? 'auth.updating' : 'auth.update')}
        </button>
      </form>

      <p className={`text-center ${helperClass} mt-6`}>
        {rich(t('auth.backTo'), { link: <Link href="/login" className={linkClass}>{t('auth.signIn')}</Link> })}
      </p>
    </AuthShell>
  )
}
