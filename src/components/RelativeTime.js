'use client'
import { useLanguage } from '@/i18n/LanguageProvider'
import { useEffect, useRef, useState } from 'react'
import { fullDateTime, timeAgo } from '@/lib/timeAgo'
import { useNow } from '@/lib/useNow'

const LONG_PRESS_MS = 500
const SHOW_FULL_MS = 3000

// "12m" in a <time>. The full date and time is the title on hover, and shows
// in a small box on long-press on touch screens.
export default function RelativeTime({ datetime, className = '' }) {
  const { lang, t } = useLanguage()
  const now = useNow()
  const [showFull, setShowFull] = useState(false)
  const pressTimer = useRef(null)
  const hideTimer = useRef(null)
  const isTouch = useRef(false)

  useEffect(() => () => {
    clearTimeout(pressTimer.current)
    clearTimeout(hideTimer.current)
  }, [])

  const full = fullDateTime(datetime, lang)

  function cancelPress() {
    clearTimeout(pressTimer.current)
  }

  function handlePointerDown(e) {
    isTouch.current = e.pointerType === 'touch'
    if (!isTouch.current) return
    cancelPress()
    pressTimer.current = setTimeout(() => {
      setShowFull(true)
      clearTimeout(hideTimer.current)
      hideTimer.current = setTimeout(() => setShowFull(false), SHOW_FULL_MS)
    }, LONG_PRESS_MS)
  }

  return (
    <span className={`relative inline-block ${className}`}>
      <time
        dateTime={new Date(datetime).toISOString()}
        title={full}
        onPointerDown={handlePointerDown}
        onPointerUp={cancelPress}
        onPointerCancel={cancelPress}
        onPointerLeave={cancelPress}
        // A long-press would otherwise open the phone's text menu
        onContextMenu={e => isTouch.current && e.preventDefault()}
        className="select-none [-webkit-touch-callout:none]"
      >
        {timeAgo(datetime, now, lang, t)}
      </time>
      {showFull && (
        <span role="status" className="absolute right-0 top-full mt-1 z-10 whitespace-nowrap bg-surface border border-line rounded-[10px] px-2 py-1 text-sm text-ink">
          {full}
        </span>
      )}
    </span>
  )
}
