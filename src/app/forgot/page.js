"use client"
import { useLanguage } from '@/i18n/LanguageProvider'
import { useRef, useState } from 'react'
import { createClient } from '@/lib/supabase'
import { authErrorKey } from '@/lib/authErrors'
import { rich } from '@/i18n/rich'
import Link from 'next/link'
import AuthShell, { ErrorNotice, SuccessNotice, inputClass, labelClass, primaryButtonClass, linkClass, helperClass } from '@/components/AuthShell'
import { Turnstile } from '@marsidev/react-turnstile'

export default function ForgotPage() {
  const { lang, t } = useLanguage()
  const [email, setEmail] = useState('')
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [captchaToken, setCaptchaToken] = useState(null)
  const turnstileRef = useRef(null)

  const supabase = createClient()

  async function handleSubmit(e) {
    e.preventDefault()
    setLoading(true)
    setError('')
    setMessage('')

    try {
      const redirectTo = window.location.origin + '/reset'
      const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo, captchaToken })
      if (error) {
        setError(authErrorKey(error))
      } else {
        setMessage('auth.resetSent')
      }
    } catch (err) {
      setError(authErrorKey(err))
    } finally {
      setLoading(false)
      // Tokens are single-use. The form stays visible after success too,
      // so reset every time to allow "send again".
      turnstileRef.current?.reset()
      setCaptchaToken(null)
    }
  }

  return (
    <AuthShell
      title={t('auth.resetTitle')}
      subtitle={t('auth.resetSubtitle')}
    >
      {error && <ErrorNotice>{t(error)}</ErrorNotice>}
      {message && <SuccessNotice>{t(message)}</SuccessNotice>}

      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="email" className={labelClass}>{t('auth.email')}</label>
          <input
            id="email"
            type="email"
            placeholder={t('auth.email')}
            aria-label={t('auth.email')}
            value={email}
            onChange={e => setEmail(e.target.value)}
            className={inputClass}
            required
          />
        </div>

        <Turnstile
          ref={turnstileRef}
          siteKey={process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY}
          onSuccess={setCaptchaToken}
          onExpire={() => setCaptchaToken(null)}
          onError={() => setCaptchaToken(null)}
          options={{ theme: 'light', language: lang }}
        />
        <button
          type="submit"
          disabled={loading || !captchaToken}
          className={primaryButtonClass}
        >
          {t(loading ? 'auth.sending' : 'auth.sendLink')}
        </button>
      </form>

      <p className={`text-center ${helperClass} mt-6`}>
        {rich(t('auth.backTo'), { link: <Link href="/login" className={linkClass}>{t('auth.signIn')}</Link> })}
      </p>
    </AuthShell>
  )
}
