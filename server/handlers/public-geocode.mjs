import { checkRateLimit } from './_auth.mjs'

const CACHE_TTL_MS = 15 * 60_000
const cache = new Map()

function cleanCountryCode(country) {
  const c = String(country || '').trim().toLowerCase()
  if (c === 'nigeria' || c === 'ng') return 'ng'
  if (c === 'ghana' || c === 'gh') return 'gh'
  if (c === 'united kingdom' || c === 'uk' || c === 'gb') return 'gb'
  return ''
}

function mapsUrlFor(lat, lng) {
  return `https://www.google.com/maps/search/?api=1&query=${Number(lat).toFixed(6)},${Number(lng).toFixed(6)}`
}

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' })
  }

  try {
    if (!(await checkRateLimit(req, 'public_geocode', 30, 60_000))) {
      return res.status(429).json({ error: 'Too many searches. Please wait a moment.' })
    }

    const url = new URL(req.url || '/', 'http://localhost')
    const q = String(req.query?.q || url.searchParams.get('q') || '').trim()
    const country = String(req.query?.country || url.searchParams.get('country') || '').trim()
    if (q.length < 3) {
      return res.status(200).json({ results: [] })
    }

    const cc = cleanCountryCode(country)
    const cacheKey = `${cc}|${q.toLowerCase()}`
    const hit = cache.get(cacheKey)
    if (hit && hit.expiresAt > Date.now()) {
      return res.status(200).json({ results: hit.results })
    }

    const qs = new URLSearchParams({
      q: country && !q.toLowerCase().includes(country.toLowerCase()) ? `${q}, ${country}` : q,
      format: 'jsonv2',
      addressdetails: '1',
      limit: '5',
      ...(cc ? { countrycodes: cc } : {}),
    })

    const upstream = await fetch(`https://nominatim.openstreetmap.org/search?${qs.toString()}`, {
      headers: {
        'User-Agent': 'IftarLink/1.0 (https://iftarlink.vercel.app; contact: iftarlink@gmail.com)',
        'Accept-Language': 'en',
      },
      signal: AbortSignal.timeout(5000),
    })

    if (!upstream.ok) {
      return res.status(200).json({ results: [] })
    }

    const raw = await upstream.json().catch(() => [])
    const results = (Array.isArray(raw) ? raw : [])
      .map((item) => {
        const lat = Number(item.lat)
        const lng = Number(item.lon)
        if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null
        const addr = item.address && typeof item.address === 'object' ? item.address : {}
        const roadPart = [addr.house_number, addr.road].filter(Boolean).join(' ')
        const placePart = item.name || addr.amenity || addr.mosque || roadPart || addr.suburb || addr.neighbourhood || ''
        const areaPart = addr.suburb || addr.neighbourhood || addr.town || addr.city_district || ''
        const city = addr.city || addr.town || addr.village || addr.county || addr.state_district || areaPart || ''
        const state = addr.state || ''
        const streetLine = [placePart, areaPart && areaPart !== placePart ? areaPart : ''].filter(Boolean).join(', ')
        const label = String(item.display_name || '').split(',').slice(0, 4).join(', ').trim() || streetLine || q
        return {
          label,
          address: streetLine || label,
          city,
          state,
          lat,
          lng,
          mapsUrl: mapsUrlFor(lat, lng),
        }
      })
      .filter(Boolean)

    cache.set(cacheKey, { results, expiresAt: Date.now() + CACHE_TTL_MS })
    if (cache.size > 500) cache.clear()

    return res.status(200).json({ results })
  } catch {
    return res.status(200).json({ results: [] })
  }
}
