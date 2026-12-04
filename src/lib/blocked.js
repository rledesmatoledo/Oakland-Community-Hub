// Supabase blocked-terms triggers raise errors whose message starts with "BLOCKED"
export function isBlocked(error) {
  return typeof error?.message === 'string' && error.message.startsWith('BLOCKED')
}
