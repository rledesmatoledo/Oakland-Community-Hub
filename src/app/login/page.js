'use client'
import { useLanguage } from '@/i18n/LanguageProvider'
import { useRef, useState } from 'react'
import { createClient } from '@/lib/supabase'
import { useRouter } from 'next/navigation'
import { authErrorKey } from '@/lib/authErrors'
import Link from 'next/link'
import AuthShell, { ErrorNotice, inputClass, labelClass, primaryButtonClass, linkClass, helperClass } from '@/components/AuthShell'
import { Turnstile } from '@marsidev/react-turnstile'

export default function LoginPage() {
  const { lang, t } = useLanguage()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [captchaToken, setCaptchaToken] = useState(null)
  const turnstileRef = useRef(null)
  const router = useRouter()
  const supabase = createClient()

  async function handleLogin(e) {
    e.preventDefault()
    setLoading(true)
    setError('')

    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
      options: { captchaToken },
    })

    if (error) {
      setError(authErrorKey(error))
      setLoading(false)
      // Tokens are single-use: get a fresh one for the next attempt
      turnstileRef.current?.reset()
      setCaptchaToken(null)
    } else {
      router.push('/')
    }
  }

  return (
    <AuthShell title={t('auth.signInTitle')}>
      {error && <ErrorNotice>{t(error)}</ErrorNotice>}

      <form onSubmit={handleLogin} className="flex flex-col gap-4">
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
        <div className="flex flex-col gap-1.5">
          <label htmlFor="password" className={labelClass}>{t('auth.password')}</label>
          <input
            id="password"
            type="password"
            placeholder={t('auth.password')}
            aria-label={t('auth.password')}
            value={password}
            onChange={e => setPassword(e.target.value)}
            className={inputClass}
            required
          />
        </div>
        <div className="text-right">
          <Link href="/forgot" className={`text-sm ${linkClass} inline-flex items-center min-h-11`}>{t('auth.forgot')}</Link>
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
          {t(loading ? 'auth.signingIn' : 'auth.signIn')}
        </button>
      </form>

      <p className={`text-center ${helperClass} mt-6`}>
        {t('auth.noAccount')}{' '}
        <Link href="/signup" className={linkClass}>{t('auth.signUp')}</Link>
      </p>
    </AuthShell>
  )
}
