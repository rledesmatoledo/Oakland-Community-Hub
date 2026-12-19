// Letter avatar: the first letter of a username on a color picked from the name,
// so the same person always gets the same color. Anonymous gets a gray circle
// with a person icon. Decorative (aria-hidden): the name is always shown beside it.

// Every color passes WCAG AA (4.5:1 or more) with white text.
const COLORS = [
  '#0f766e', // teal       5.5:1
  '#c2410c', // orange     5.2:1
  '#7a5a9e', // purple     5.6:1
  '#8a5300', // amber      6.3:1
  '#2c5da8', // blue       6.5:1
  '#be123c', // rose       6.3:1
  '#3e6f61', // green      5.8:1
  '#184a45', // brand      10:1
]
const ANONYMOUS = '#9A968E'

function colorFor(name) {
  let hash = 0
  for (const ch of name.toLowerCase()) hash = (hash * 31 + ch.codePointAt(0)) >>> 0
  return COLORS[hash % COLORS.length]
}

export default function Avatar({ name, anonymous = false, size = 30 }) {
  const style = { width: size, height: size }
  if (anonymous) {
    return (
      <span aria-hidden="true" style={{ ...style, background: ANONYMOUS }} className="flex-shrink-0 rounded-full flex items-center justify-center text-white">
        <svg width={size * 0.6} height={size * 0.6} viewBox="0 0 24 24" fill="currentColor">
          <circle cx="12" cy="8" r="4" />
          <path d="M4 20c0-4 3.6-6.5 8-6.5s8 2.5 8 6.5v1H4z" />
        </svg>
      </span>
    )
  }
  const letter = [...(name || '').trim()][0]?.toUpperCase()
  if (!letter) {
    // Still loading: an empty circle that holds the space
    return <span aria-hidden="true" style={style} className="flex-shrink-0 rounded-full bg-line-soft" />
  }
  return (
    <span
      aria-hidden="true"
      style={{ ...style, background: colorFor(name.trim()), fontSize: Math.round(size * 0.45) }}
      className="flex-shrink-0 rounded-full flex items-center justify-center text-white font-bold leading-none select-none"
    >
      {letter}
    </span>
  )
}
