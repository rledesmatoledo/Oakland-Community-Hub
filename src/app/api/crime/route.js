const DATASET = 'https://data.oaklandca.gov/resource/ym6k-rx7a.json'

// Trend shown at the top of the Safety tab: all reported incidents, compared
// over two complete 28-day periods. The newest week is left out because the
// city keeps adding late reports to it for several days.
const TREND_LAG_DAYS = 7
const TREND_PERIOD_DAYS = 28

const CACHE = { next: { revalidate: 3600 } }

// "E 14TH ST" -> "E 14th St"
function titleCase(str) {
  return str.toLowerCase().replace(/\b[a-z]/g, c => c.toUpperCase())
}

// "2147 E 14TH ST" -> "2100 block of E 14th St"
function toBlock(address) {
  if (!address) return 'Unknown location'
  const cleaned = address.replace(/\s*\/\s*/, ' ').replace(/\s+/g, ' ').trim()
  const match = cleaned.match(/^(\d+)\s+(.+)$/)
  if (!match) return titleCase(cleaned) // intersections like "BIRDSALL AV & MADERA AV"
  const block = Math.floor(Number(match[1]) / 100) * 100
  const street = titleCase(match[2])
  return block === 0 ? `Unit block of ${street}` : `${block} block of ${street}`
}

async function query(params) {
  const res = await fetch(`${DATASET}?${new URLSearchParams(params)}`, CACHE)
  if (!res.ok) throw new Error(`City data API returned ${res.status}`)
  const rows = await res.json()
  if (!Array.isArray(rows)) throw new Error('Unexpected response from city data API')
  return rows
}

const pad = n => String(n).padStart(2, '0')

// Date.UTC handles overflow (month 0 -> December of the year before, day 32 -> next month)
function dateOnly(y, m, d) {
  const dt = new Date(Date.UTC(y, m - 1, d))
  return `${dt.getUTCFullYear()}-${pad(dt.getUTCMonth() + 1)}-${pad(dt.getUTCDate())}`
}

// Incidents of every type from start through end (inclusive dates)
async function countBetween({ start, end }) {
  const [y, m, d] = end.split('-').map(Number)
  const rows = await query({
    $select: 'count(*) as n',
    $where: `datetime >= '${start}T00:00:00' AND datetime < '${dateOnly(y, m, d + 1)}T00:00:00'`,
  })
  return Number(rows[0]?.n) || 0
}

// The 28 days ending a week before the newest record, and the 28 days before that
async function getTrend() {
  const [{ latest }] = await query({ $select: 'max(datetime) as latest' })
  const [y, m, d] = latest.slice(0, 10).split('-').map(Number)
  const endDay = d - TREND_LAG_DAYS
  // Inclusive date ranges, YYYY-MM-DD
  const current = { start: dateOnly(y, m, endDay - TREND_PERIOD_DAYS + 1), end: dateOnly(y, m, endDay) }
  const previous = {
    start: dateOnly(y, m, endDay - 2 * TREND_PERIOD_DAYS + 1),
    end: dateOnly(y, m, endDay - TREND_PERIOD_DAYS),
  }
  const [currentCount, previousCount] = await Promise.all([countBetween(current), countBetween(previous)])
  return {
    current: { ...current, count: currentCount },
    previous: { ...previous, count: previousCount },
  }
}

export async function GET() {
  try {
    const [rows, trend] = await Promise.all([
      query({ $limit: '100', $order: 'datetime DESC' }),
      // The incident list still works if the trend counts fail
      getTrend().catch(() => null),
    ])
    // Only send what the UI needs: no case numbers, no exact coordinates
    const incidents = rows.map(row => ({
      crimetype: row.crimetype,
      description: row.description,
      datetime: row.datetime,
      policebeat: row.policebeat,
      block: toBlock(row.address),
    }))
    return Response.json({ incidents, trend })
  } catch {
    return Response.json({ error: 'Failed to fetch crime data' }, { status: 502 })
  }
}
