// Supabase rate-limit triggers raise errors whose message starts with "RATE_LIMIT"
export function isRateLimited(error) {
  return typeof error?.message === 'string' && error.message.startsWith('RATE_LIMIT')
}
