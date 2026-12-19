import { useEffect, useState } from 'react'

const REFRESH_THROTTLE_MS = 10_000   // focus and visibility often fire together
const REFRESH_INTERVAL_MS = 60_000   // while the page is visible

// Unread notifications for the bell: loaded on mount, when the app comes back
// (focus or visibility), and every minute while visible. Only while `enabled`
// (signed in). Errors keep the last count.
export function useUnreadNotifications(supabase, enabled) {
  const [count, setCount] = useState(0)

  useEffect(() => {
    if (!enabled) return
    let ignore = false
    let timer = null
    let lastLoadAt = 0

    async function load() {
      lastLoadAt = Date.now()
      const { data, error } = await supabase.rpc('unread_notification_count')
      if (ignore) return
      if (error) {
        console.log(error)
        return
      }
      setCount(data ?? 0)
    }
    function loadIfDue() {
      if (document.visibilityState !== 'visible') return
      if (Date.now() - lastLoadAt < REFRESH_THROTTLE_MS) return
      load()
    }
    function stopTimer() {
      clearInterval(timer)
      timer = null
    }
    function startTimer() {
      stopTimer()
      timer = setInterval(loadIfDue, REFRESH_INTERVAL_MS)
    }
    function handleVisibility() {
      if (document.visibilityState === 'visible') {
        loadIfDue()
        startTimer()
      } else {
        stopTimer()
      }
    }

    load()
    if (document.visibilityState === 'visible') startTimer()
    document.addEventListener('visibilitychange', handleVisibility)
    window.addEventListener('focus', loadIfDue)
    return () => {
      ignore = true
      stopTimer()
      document.removeEventListener('visibilitychange', handleVisibility)
      window.removeEventListener('focus', loadIfDue)
    }
  }, [supabase, enabled])

  return count
}
