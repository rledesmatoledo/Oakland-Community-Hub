import { useSyncExternalStore } from 'react'

// The current time, updated every minute while the page is visible (and right away
// when it comes back), so relative times stay current. One timer for the whole app.
const MINUTE_MS = 60_000
let now = 0
let timer = null
const listeners = new Set()

function tick() {
  now = Date.now()
  listeners.forEach(listener => listener())
}

function stop() {
  clearInterval(timer)
  timer = null
}

function start() {
  stop()
  tick()
  timer = setInterval(tick, MINUTE_MS)
}

function handleVisibility() {
  if (document.visibilityState === 'visible') start()
  else stop()
}

function subscribe(listener) {
  listeners.add(listener)
  if (listeners.size === 1) {
    document.addEventListener('visibilitychange', handleVisibility)
    if (document.visibilityState === 'visible') start()
  }
  return () => {
    listeners.delete(listener)
    if (listeners.size === 0) {
      document.removeEventListener('visibilitychange', handleVisibility)
      stop()
    }
  }
}

// The first read sets the time; after that it only changes on a tick
const getSnapshot = () => now || (now = Date.now())
const getServerSnapshot = () => 0

export function useNow() {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot)
}
