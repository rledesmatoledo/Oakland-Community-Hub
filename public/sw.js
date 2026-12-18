// Oakland Hub service worker. Its only job: make /rights-card open offline.
// Every other request goes straight to the network, untouched.
//
// The cache holds one copy of the /rights-card page plus the /_next/static files
// (scripts, styles, fonts) its HTML references, so the copy always matches its files.

const CACHE = 'rights-card-v1'
const PAGE = '/rights-card'
const NETWORK_TIMEOUT_MS = 4000

// Saves a fresh copy of the page and its files. The old copy stays until the new
// one is complete, so a failed refresh never leaves a broken page behind.
async function saveSnapshot(pageResponse) {
  const html = await pageResponse.clone().text()
  // Paths may sit inside escaped JSON in the HTML, so stop at quotes and backslashes
  const found = Array.from(html.matchAll(/\/_next\/static\/[^"'\s\\)<>]+/g), m => m[0])
  const cache = await caches.open(CACHE)

  // Hashed file names: an existing copy is current. Returns the file's response.
  async function save(url) {
    const hit = await cache.match(url)
    if (hit) return hit
    const res = await fetch(url)
    if (!res.ok) throw new Error(`${url}: ${res.status}`)
    await cache.put(url, res.clone())
    return res
  }

  // Stylesheets name more fonts with url(...), relative to the stylesheet
  const fromCss = await Promise.all([...new Set(found)].filter(url => /\.css(\?|$)/.test(url)).map(async url => {
    const css = await (await save(url)).text()
    return Array.from(css.matchAll(/url\(\s*["']?([^"')]+)["']?\s*\)/g), m => new URL(m[1], new URL(url, self.location.origin)))
      .filter(u => u.origin === self.location.origin && u.pathname.startsWith('/_next/static/'))
      .map(u => u.pathname + u.search)
  }))
  const assets = [...new Set([...found, ...fromCss.flat()])]
  await Promise.all(assets.map(save))
  await cache.put(PAGE, pageResponse)

  const keep = new Set([PAGE, ...assets].map(path => new URL(path, self.location.origin).href))
  for (const request of await cache.keys()) {
    if (!keep.has(request.url)) await cache.delete(request)
  }
}

async function refresh() {
  const res = await fetch(PAGE, { cache: 'no-store' })
  if (res.ok && !res.redirected) await saveSnapshot(res)
}

self.addEventListener('install', event => {
  // Offline at install time: the page gets cached on a later visit instead
  event.waitUntil(refresh().catch(() => {}).then(() => self.skipWaiting()))
})

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const name of await caches.keys()) {
      if (name !== CACHE) await caches.delete(name)
    }
    await self.clients.claim()
  })())
})

// Network first, so the page stays current; the saved copy when offline or slow.
async function servePage(event) {
  const network = fetch(event.request)
  // Registered now, while the event is active; clones before the page reads the body
  event.waitUntil(network
    .then(res => (res.ok && !res.redirected ? saveSnapshot(res.clone()) : null))
    .catch(() => {}))
  try {
    return await Promise.race([
      network,
      new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), NETWORK_TIMEOUT_MS)),
    ])
  } catch {
    // No saved copy yet: keep waiting for the network (or show its error)
    return (await caches.match(PAGE)) || network
  }
}

self.addEventListener('fetch', event => {
  const { request } = event
  if (request.method !== 'GET') return
  const url = new URL(request.url)
  if (url.origin !== self.location.origin) return

  if (request.mode === 'navigate' && url.pathname === PAGE) {
    event.respondWith(servePage(event))
  } else if (url.pathname.startsWith('/_next/static/')) {
    event.respondWith(caches.match(request).then(hit => hit || fetch(request)))
  }
})
