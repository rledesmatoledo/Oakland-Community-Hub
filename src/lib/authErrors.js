// Dictionary key for a Supabase auth error
const SAME_AS = {
  email_exists: 'user_already_exists',
  over_email_send_rate_limit: 'rate_limit',
  over_request_rate_limit: 'rate_limit',
}
const KNOWN = [
  'invalid_credentials', 'email_not_confirmed', 'user_already_exists', 'weak_password',
  'same_password', 'rate_limit', 'captcha_failed', 'email_address_invalid',
]

export function authErrorKey(error) {
  console.log(error)
  const code = SAME_AS[error?.code] || error?.code
  return `auth.error.${KNOWN.includes(code) ? code : 'unknown'}`
}
