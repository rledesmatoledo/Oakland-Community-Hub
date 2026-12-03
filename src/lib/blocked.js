// Supabase blocked-terms triggers raise errors whose message starts with "BLOCKED"
export const BLOCKED_MESSAGE =
  "That post includes language that isn't allowed here. Please rephrase it."

export function isBlocked(error) {
  return typeof error?.message === 'string' && error.message.startsWith('BLOCKED')
}
