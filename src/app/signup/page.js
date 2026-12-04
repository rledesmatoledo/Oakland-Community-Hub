'use client'
import { useEffect, useRef, useState } from 'react'
import { createClient } from '@/lib/supabase'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import AuthShell, { ErrorNotice, SuccessNotice, inputClass, labelClass, primaryButtonClass, linkClass, helperClass } from '@/components/AuthShell'
import { Turnstile } from '@marsidev/react-turnstile'

const OAKLAND_ZIPS = ['94601','94602','94603','94605','94606','94607','94608','94609','94610','94611','94612','94613','94618','94619','94621','94705']

const USERNAME_HINT = '3–20 letters, numbers, or underscores'
const USERNAME_MESSAGES = {
  taken: "That name's taken.",
  invalid: 'Use 3–20 letters, numbers, or underscores.',
  reserved: "That name isn't available.",
  not_allowed: "That name isn't available.",
  error: "Couldn't check that name. Please try again.",
}

// Asks the check_username database function: 'ok' or a USERNAME_MESSAGES key
async function checkUsername(supabase, name) {
  const { data, error } = await supabase.rpc('check_username', { name })
  if (error) console.log(error)
  return data === 'ok' || data in USERNAME_MESSAGES ? data : 'error'
}

export default function SignupPage() {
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
      setError('This app is for Oakland residents only. Please enter a valid Oakland zip code.')
      return
    }

    if (!agreed) {
      setError("Please confirm you're 18 or older to continue.")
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
      setError(USERNAME_MESSAGES[status])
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
        ? "That username isn't available. Try another."
        : signUpError.message)
      setLoading(false)
      // Tokens are single-use: get a fresh one for the next attempt
      turnstileRef.current?.reset()
      setCaptchaToken(null)
      return
    }

    // Email confirmation is on: no session until the user clicks the link
    if (!data.session) {
      setMessage('Check your email to confirm your account, then sign in.')
      setLoading(false)
      return
    }

    router.push('/')
  }

  return (
    <AuthShell title="Join Oakland Hub" subtitle="For Oakland residents only">
      {error && <ErrorNotice>{error}</ErrorNotice>}

      {message && <SuccessNotice>{message}</SuccessNotice>}

      {!message && (
        <form onSubmit={handleSignup} className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="username" className={labelClass}>Username</label>
            <input id="username" type="text" placeholder="Username" aria-label="Username" value={username}
              onChange={e => setUsername(e.target.value.toLowerCase())}
              autoCapitalize="none" autoCorrect="off" spellCheck={false}
              aria-describedby="username-hint username-status"
              aria-invalid={usernameStatus in USERNAME_MESSAGES && usernameStatus !== 'error'}
              className={inputClass} required />
            <p id="username-hint" className={helperClass}>{USERNAME_HINT}</p>
            <p id="username-status" role="status"
              className={`text-sm ${usernameStatus === 'ok' ? 'text-brand font-medium' : 'text-danger'}`}>
              {usernameStatus === 'ok' ? 'Available' : USERNAME_MESSAGES[usernameStatus]}
            </p>
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="email" className={labelClass}>Email</label>
            <input id="email" type="email" placeholder="Email" aria-label="Email" value={email}
              onChange={e => setEmail(e.target.value)}
              className={inputClass} required />
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="password" className={labelClass}>Password</label>
            <input id="password" type="password" placeholder="Password" aria-label="Password" value={password}
              onChange={e => setPassword(e.target.value)}
              aria-describedby="password-hint"
              minLength={8}
              className={inputClass} required />
            <p id="password-hint" className={helperClass}>
              At least 8 characters, with uppercase, lowercase, and a number.
            </p>
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="zip-code" className={labelClass}>Oakland zip code</label>
            <input id="zip-code" type="text" placeholder="Oakland zip code (e.g. 94601)" aria-label="Oakland zip code" value={zipCode}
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
              I&apos;m at least 18 and agree to the{' '}
              <Link href="/privacy" target="_blank" className={`${linkClass} inline-block py-3 -my-3`}>Privacy page</Link>
            </label>
          </div>
          <Turnstile
            ref={turnstileRef}
            siteKey={process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY}
            onSuccess={setCaptchaToken}
            onExpire={() => setCaptchaToken(null)}
            onError={() => setCaptchaToken(null)}
            options={{ theme: 'light' }}
          />
          <button type="submit" disabled={loading || !captchaToken}
            className={primaryButtonClass}>
            {loading ? 'Creating account...' : 'Create account'}
          </button>
        </form>
      )}

      <p className={`text-center ${helperClass} mt-6`}>
        Already have an account?{' '}
        <Link href="/login" className={linkClass}>Sign in</Link>
      </p>
      <p className="text-center text-sm mt-2">
        <Link href="/privacy" className={`inline-flex items-center min-h-11 px-3 ${linkClass}`}>Privacy</Link>
      </p>
    </AuthShell>
  )
}
