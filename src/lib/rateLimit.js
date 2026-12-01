// Supabase rate-limit triggers raise errors whose message starts with "RATE_LIMIT"
export const RATE_LIMIT_MESSAGE =
  "You're posting a lot. Take a breather and try again in a few minutes."

export function isRateLimited(error) {
  return typeof error?.message === 'string' && error.message.startsWith('RATE_LIMIT')
}
