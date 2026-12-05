import sources from '@/content/news-sources.json'

// Headlines only: title, link, date and outlet. Article text (description,
// content:encoded) is removed from each item unread and never stored.
export const revalidate = 1800

const MAX_HEADLINES = 20
const USER_AGENT = 'OaklandHub/1.0 (+https://theoaklandhub.org)'
const TRACKING_PARAM = /^(utm_|fbclid$|gclid$|mc_cid$|mc_eid$|_hs|mkt_tok$)/i

async function fetchFeed(url) {
  // Cached for 30 minutes on the server. Error responses are not cached.
  // A failed or blocked feed is skipped, never retried another way.
  const res = await fetch(url, {
    headers: { 'User-Agent': USER_AGENT, Accept: 'application/rss+xml, application/xml, text/xml' },
    next: { revalidate },
    signal: AbortSignal.timeout(8000),
  })
  if (!res.ok) throw new Error(`News feed ${url} returned ${res.status}`)
  return res.text()
}

function decode(text) {
  return text
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/<[^>]+>/g, '')
    .replace(/&#x([0-9a-f]+);/gi, (m, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (m, dec) => String.fromCodePoint(Number(dec)))
    .replace(/&(quot|apos|lt|gt|nbsp|amp);/g, (m, name) => (
      { quot: '"', apos: "'", lt: '<', gt: '>', nbsp: ' ', amp: '&' }[name]
    ))
    .replace(/\s+/g, ' ')
    .trim()
}

const field = (item, tag) => {
  const match = new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)</${tag}>`, 'i').exec(item)
  return match ? decode(match[1]) : ''
}

// Without tracking params or #fragment; null unless it's an http(s) link
function cleanLink(link) {
  try {
    const url = new URL(link)
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return null
    for (const key of [...url.searchParams.keys()]) {
      if (TRACKING_PARAM.test(key)) url.searchParams.delete(key)
    }
    url.hash = ''
    return url.toString()
  } catch {
    return null
  }
}

function parseFeed(xml, source) {
  return (xml.match(/<item[\s>][\s\S]*?<\/item>/gi) || []).map(raw => {
    // Drop article text before reading any field
    const item = raw.replace(/<(description|content:encoded)[\s>][\s\S]*?<\/\1>/gi, '')
    const published = Date.parse(field(item, 'pubDate'))
    return {
      title: field(item, 'title'),
      url: cleanLink(field(item, 'link')),
      publishedAt: Number.isNaN(published) ? null : new Date(published).toISOString(),
      source,
    }
  }).filter(h => h.title && h.url && h.publishedAt)
}

export async function GET() {
  const enabled = sources.filter(s => s.enabled)
  const results = await Promise.allSettled(enabled.map(async s => parseFeed(await fetchFeed(s.feed), s.name)))

  // Newest first, so the first copy kept is the newest. A story can appear twice
  // with different links, so the same outlet + headline also counts as a repeat.
  const seen = new Set()
  const isNew = h => {
    const keys = [h.url, `${h.source}\n${h.title.trim().toLowerCase()}`]
    if (keys.some(k => seen.has(k))) return false
    keys.forEach(k => seen.add(k))
    return true
  }
  const headlines = results
    .flatMap((r, i) => {
      if (r.status === 'fulfilled') return r.value
      console.log(`Skipping ${enabled[i].name}:`, r.reason?.message)
      return []
    })
    .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt))
    .filter(isNew)
    .slice(0, MAX_HEADLINES)
    .map(h => ({ ...h, id: h.url }))

  return Response.json({ headlines, sources: enabled.map(s => s.name) })
}
