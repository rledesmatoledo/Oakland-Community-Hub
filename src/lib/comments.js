// The top-level comment a comment belongs to (itself if it is top-level).
// If its parent isn't loaded (hidden after reports), that's the missing parent's id.
// Threads are one level deep, so replying to a reply uses this as parent_id.
export function topLevelId(comment, comments) {
  const seen = new Set()
  let current = comment
  while (current.parent_id && !seen.has(current.id)) {
    seen.add(current.id)
    const parent = comments.find(c => c.id === current.parent_id)
    if (!parent) return current.parent_id
    current = parent
  }
  return current.id
}
