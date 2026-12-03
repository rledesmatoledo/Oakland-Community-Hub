// Decides whether the install card shows, and remembers the browser's install event.
// The listeners start when this file loads (see InstallListener in layout.js):
// Chrome can fire beforeinstallprompt on /login, before the feed exists.
const SNOOZE_KEY = 'installPromptSnoozedUntil'
const COUNT_KEY = 'installPromptDismissCount'
const SNOOZE_MS = 7 * 24 * 60 * 60 * 1000
const MAX_DISMISSALS = 3

const STANDALONE_QUERY = '(display-mode: standalone)'
const PHONE_QUERY = '(max-width: 639px)'

let installEvent = null
let hidden = false   // hidden until the next page load, even if storage fails
const listeners = new Set()

function notify() {
  listeners.forEach(listener => listener())
}

// Missing, unreadable or invalid values count as 0
function readNumber(key) {
  try {
    return Number(window.localStorage.getItem(key)) || 0
  } catch {
    return 0
  }
}

function writeNumber(key, value) {
  try {
    window.localStorage.setItem(key, String(value))
  } catch {
    // Storage unavailable: the card just isn't remembered
  }
}

function hide() {
  hidden = true
  notify()
}

export function snoozeInstallPrompt() {
  writeNumber(SNOOZE_KEY, Date.now() + SNOOZE_MS)
  writeNumber(COUNT_KEY, readNumber(COUNT_KEY) + 1)
  hide()
}

// Opens the browser's install dialog. The event only works once.
export async function runInstallPrompt() {
  const event = installEvent
  if (!event) return
  installEvent = null
  try {
    event.prompt()
    const { outcome } = await event.userChoice
    if (outcome === 'dismissed') snoozeInstallPrompt()
    else hide()
  } catch (error) {
    console.log(error)
    hide()
  }
}

// 'install' (browser can install), 'ios' (show instructions) or null (no card)
export function getInstallPromptMode() {
  if (hidden) return null
  if (!window.matchMedia(PHONE_QUERY).matches) return null
  if (window.matchMedia(STANDALONE_QUERY).matches || window.navigator.standalone) return null
  if (readNumber(COUNT_KEY) >= MAX_DISMISSALS) return null
  if (Date.now() <= readNumber(SNOOZE_KEY)) return null
  if (installEvent) return 'install'
  if (/iPhone|iPod|iPad/.test(window.navigator.userAgent)) return 'ios'
  return null
}

export function subscribeInstallPrompt(listener) {
  const queries = [PHONE_QUERY, STANDALONE_QUERY].map(q => window.matchMedia(q))
  listeners.add(listener)
  queries.forEach(q => q.addEventListener('change', listener))
  return () => {
    listeners.delete(listener)
    queries.forEach(q => q.removeEventListener('change', listener))
  }
}

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', event => {
    event.preventDefault()
    installEvent = event
    notify()
  })
  window.addEventListener('appinstalled', () => {
    installEvent = null
    writeNumber(COUNT_KEY, MAX_DISMISSALS)
    hide()
  })
}
