'use client'
import { useLanguage } from '@/i18n/LanguageProvider'
import { useEffect, useRef, useState } from 'react'
import { createClient } from '@/lib/supabase'
import { useRouter } from 'next/navigation'
import { authErrorKey } from '@/lib/authErrors'
import { rich } from '@/i18n/rich'
import Link from 'next/link'
import AuthShell, { ErrorNotice, SuccessNotice, inputClass, labelClass, primaryButtonClass, linkClass, helperClass } from '@/components/AuthShell'
import { Turnstile } from '@marsidev/react-turnstile'

const OAKLAND_ZIPS = ['94601','94602','94603','94605','94606','94607','94608','94609','94610','94611','94612','94613','94618','94619','94621','94705']

// Statuses with a message in the dictionaries (username.<status>)
const USERNAME_PROBLEMS = ['taken', 'invalid', 'reserved', 'not_allowed', 'error']

// Asks the check_username database function: 'ok' or one of USERNAME_PROBLEMS
async function checkUsername(supabase, name) {
  const { data, error } = await supabase.rpc('check_username', { name })
  if (error) console.log(error)
  return data === 'ok' || USERNAME_PROBLEMS.includes(data) ? data : 'error'
}

export default function SignupPage() {
  const { lang, t } = useLanguage()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [username, setUsername] = useState('')
  const [zipCode, setZipCode] = useState('')
  const [agreed, setAgreed] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [loading, setLoading] = useState(false)
  const [captchaToken, setCaptchaToken] = useState(null)
  const turnstileRef = useRef(null)
  const router = useRouter()
  const supabase = createClient()

  // Status of the name as typed right now; null until it has been checked
  const [checked, setChecked] = useState({ name: '', status: null })
  const usernameStatus = checked.name === username ? checked.status : null

  useEffect(() => {
    if (!username) return
    let ignore = false
    const timer = setTimeout(async () => {
      const status = await checkUsername(supabase, username)
      if (!ignore) setChecked({ name: username, status })
    }, 400)
    return () => {
      ignore = true
      clearTimeout(timer)
    }
  }, [supabase, username])

  async function handleSignup(e) {
    e.preventDefault()
    setError('')

    if (!OAKLAND_ZIPS.includes(zipCode)) {
      setError('auth.error.zip')
      return
    }

    if (!agreed) {
      setError('auth.error.age')
      return
    }

    setLoading(true)

    // Submitted before the live check finished, or it failed: check now
    let status = usernameStatus
    if (status !== 'ok') {
      status = await checkUsername(supabase, username)
      setChecked({ name: username, status })
    }
    if (status !== 'ok') {
      setError(`username.${status}`)
      setLoading(false)
      return
    }

    const { data, error: signUpError } = await supabase.auth.signUp({
         email, 
         password,
         options: {
            captchaToken,
            data: {
                username,
                zip_code: zipCode,
                age_confirmed: true,
                privacy_version: '2026-12',
            }
         }
        })

    if (signUpError) {
      setError(/database error|USERNAME:/i.test(signUpError.message)
        ? 'username.signupFailed'
        : authErrorKey(signUpError))
      setLoading(false)
      // Tokens are single-use: get a fresh one for the next attempt
      turnstileRef.current?.reset()
      setCaptchaToken(null)
      return
    }

    // Email confirmation is on: no session until the user clicks the link
    if (!data.session) {
      setMessage('auth.checkEmail')
      setLoading(false)
      return
    }

    router.push('/')
  }

  return (
    <AuthShell title={t('auth.joinTitle')} subtitle={t('auth.joinSubtitle')}>
      {error && <ErrorNotice>{t(error)}</ErrorNotice>}

      {message && <SuccessNotice>{t(message)}</SuccessNotice>}

      {!message && (
        <form onSubmit={handleSignup} className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="username" className={labelClass}>{t('auth.username')}</label>
            <input id="username" type="text" placeholder={t('auth.username')} aria-label={t('auth.username')} value={username}
              onChange={e => setUsername(e.target.value.toLowerCase())}
              autoCapitalize="none" autoCorrect="off" spellCheck={false}
              aria-describedby="username-hint username-status"
              aria-invalid={USERNAME_PROBLEMS.includes(usernameStatus) && usernameStatus !== 'error'}
              className={inputClass} required />
            <p id="username-hint" className={helperClass}>{t('username.hint')}</p>
            <p id="username-status" role="status"
              className={`text-sm ${usernameStatus === 'ok' ? 'text-brand font-medium' : 'text-danger'}`}>
              {usernameStatus && t(usernameStatus === 'ok' ? 'username.available' : `username.${usernameStatus}`)}
            </p>
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="email" className={labelClass}>{t('auth.email')}</label>
            <input id="email" type="email" placeholder={t('auth.email')} aria-label={t('auth.email')} value={email}
              onChange={e => setEmail(e.target.value)}
              className={inputClass} required />
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="password" className={labelClass}>{t('auth.password')}</label>
            <input id="password" type="password" placeholder={t('auth.password')} aria-label={t('auth.password')} value={password}
              onChange={e => setPassword(e.target.value)}
              aria-describedby="password-hint"
              minLength={8}
              className={inputClass} required />
            <p id="password-hint" className={helperClass}>
              {t('auth.passwordHint')}
            </p>
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="zip-code" className={labelClass}>{t('auth.zip')}</label>
            <input id="zip-code" type="text" placeholder={t('auth.zipPlaceholder')} aria-label={t('auth.zip')} value={zipCode}
              onChange={e => setZipCode(e.target.value)}
              className={inputClass} required />
          </div>
          {/* aria-required, not required: the browser's own popup would hide our error */}
          <div className="flex items-center gap-3 min-h-11">
            <input id="agree" type="checkbox" checked={agreed}
              onChange={e => setAgreed(e.target.checked)}
              aria-required="true"
              className="w-5 h-5 flex-shrink-0 accent-brand border-field-border" />
            <label htmlFor="agree" className="flex-1 min-h-11 py-2.5 text-sm font-medium text-ink cursor-pointer">
              {rich(t('auth.agree'), {
                link: <Link href="/privacy" target="_blank" className={`${linkClass} inline-block py-3 -my-3`}>{t('auth.privacyPage')}</Link>,
              })}
            </label>
          </div>
          <Turnstile
            ref={turnstileRef}
            siteKey={process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY}
            onSuccess={setCaptchaToken}
            onExpire={() => setCaptchaToken(null)}
            onError={() => setCaptchaToken(null)}
            options={{ theme: 'light', language: lang }}
          />
          <button type="submit" disabled={loading || !captchaToken}
            className={primaryButtonClass}>
            {t(loading ? 'auth.creating' : 'auth.create')}
          </button>
        </form>
      )}

      <p className={`text-center ${helperClass} mt-6`}>
        {t('auth.haveAccount')}{' '}
        <Link href="/login" className={linkClass}>{t('auth.signIn')}</Link>
      </p>
      <p className="text-center text-sm mt-2">
        <Link href="/privacy" className={`inline-flex items-center min-h-11 px-3 ${linkClass}`}>{t('privacy.title')}</Link>
      </p>
    </AuthShell>
  )
}
