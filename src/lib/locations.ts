export interface NigerianStateEntry {
  name: string
  aliases: string[]
  lat: number
  lng: number
}

export const NIGERIAN_STATES: NigerianStateEntry[] = [
  { name: 'Abia', aliases: ['abia state', 'umuahia', 'aba'], lat: 5.5249, lng: 7.4946 },
  { name: 'Abuja (FCT)', aliases: ['abuja', 'fct', 'fct abuja', 'federal capital territory', 'abuja fct'], lat: 9.0765, lng: 7.3986 },
  { name: 'Adamawa', aliases: ['adamawa state', 'yola'], lat: 9.2035, lng: 12.4954 },
  { name: 'Akwa Ibom', aliases: ['akwa ibom state', 'uyo'], lat: 5.0377, lng: 7.9128 },
  { name: 'Anambra', aliases: ['anambra state', 'awka', 'onitsha', 'nnewi'], lat: 6.2107, lng: 7.0741 },
  { name: 'Bauchi', aliases: ['bauchi state'], lat: 10.3158, lng: 9.8442 },
  { name: 'Bayelsa', aliases: ['bayelsa state', 'yenagoa'], lat: 4.9247, lng: 6.2642 },
  { name: 'Benue', aliases: ['benue state', 'makurdi'], lat: 7.7337, lng: 8.5214 },
  { name: 'Borno', aliases: ['borno state', 'maiduguri'], lat: 11.8333, lng: 13.15 },
  { name: 'Cross River', aliases: ['cross river state', 'calabar'], lat: 4.9757, lng: 8.3417 },
  { name: 'Delta', aliases: ['delta state', 'asaba', 'warri'], lat: 6.2059, lng: 6.6959 },
  { name: 'Ebonyi', aliases: ['ebonyi state', 'abakaliki'], lat: 6.3249, lng: 8.1137 },
  { name: 'Edo', aliases: ['edo state', 'benin', 'benin city'], lat: 6.335, lng: 5.6037 },
  { name: 'Ekiti', aliases: ['ekiti state', 'ado-ekiti', 'ado ekiti'], lat: 7.6211, lng: 5.2215 },
  { name: 'Enugu', aliases: ['enugu state', 'nsukka'], lat: 6.4584, lng: 7.5464 },
  { name: 'Gombe', aliases: ['gombe state'], lat: 10.2897, lng: 11.1673 },
  { name: 'Imo', aliases: ['imo state', 'owerri'], lat: 5.484, lng: 7.0351 },
  { name: 'Jigawa', aliases: ['jigawa state', 'dutse'], lat: 11.7592, lng: 9.3389 },
  { name: 'Kaduna', aliases: ['kaduna state', 'zaria'], lat: 10.5105, lng: 7.4165 },
  { name: 'Kano', aliases: ['kano state'], lat: 12.0022, lng: 8.592 },
  { name: 'Katsina', aliases: ['katsina state'], lat: 12.9908, lng: 7.6018 },
  { name: 'Kebbi', aliases: ['kebbi state', 'birnin kebbi'], lat: 12.4539, lng: 4.1975 },
  { name: 'Kogi', aliases: ['kogi state', 'lokoja'], lat: 7.7969, lng: 6.7405 },
  { name: 'Kwara', aliases: ['kwara state', 'ilorin'], lat: 8.4799, lng: 4.5418 },
  { name: 'Lagos', aliases: ['lagos state', 'ikeja', 'surulere', 'lekki', 'vi', 'victoria island', 'ikorodu', 'epe', 'badagry'], lat: 6.5244, lng: 3.3792 },
  { name: 'Nasarawa', aliases: ['nasarawa state', 'lafia'], lat: 8.4939, lng: 8.5153 },
  { name: 'Niger', aliases: ['niger state', 'minna', 'suleja'], lat: 9.6139, lng: 6.5569 },
  { name: 'Ogun', aliases: ['ogun state', 'abeokuta', 'ijebu ode', 'ijebu-ode', 'sagamu', 'ota'], lat: 7.1475, lng: 3.3619 },
  { name: 'Ondo', aliases: ['ondo state', 'akure'], lat: 7.2571, lng: 5.2058 },
  { name: 'Osun', aliases: ['osun state', 'osogbo', 'oshogbo', 'ile-ife', 'ile ife', 'ede'], lat: 7.7827, lng: 4.5418 },
  { name: 'Oyo', aliases: ['oyo state', 'ibadan', 'ogbomoso'], lat: 7.3775, lng: 3.947 },
  { name: 'Plateau', aliases: ['plateau state', 'jos'], lat: 9.8965, lng: 8.8583 },
  { name: 'Rivers', aliases: ['rivers state', 'port harcourt'], lat: 4.8156, lng: 7.0498 },
  { name: 'Sokoto', aliases: ['sokoto state'], lat: 13.0059, lng: 5.2476 },
  { name: 'Taraba', aliases: ['taraba state', 'jalingo'], lat: 8.8937, lng: 11.3596 },
  { name: 'Yobe', aliases: ['yobe state', 'damaturu'], lat: 11.747, lng: 11.9608 },
  { name: 'Zamfara', aliases: ['zamfara state', 'gusau'], lat: 12.1628, lng: 6.6614 },
]

export const NIGERIAN_CITY_COORDS: Record<string, { lat: number; lng: number }> = {
  abuja: { lat: 9.0765, lng: 7.3986 },
  wuse: { lat: 9.0765, lng: 7.4795 },
  maitama: { lat: 9.0882, lng: 7.4934 },
  garki: { lat: 9.0319, lng: 7.4828 },
  gwarinpa: { lat: 9.1088, lng: 7.4044 },
  kubwa: { lat: 9.1538, lng: 7.322 },
  lagos: { lat: 6.5244, lng: 3.3792 },
  ikeja: { lat: 6.6018, lng: 3.3515 },
  surulere: { lat: 6.4969, lng: 3.3603 },
  lekki: { lat: 6.4698, lng: 3.5852 },
  'victoria island': { lat: 6.4281, lng: 3.4219 },
  yaba: { lat: 6.5095, lng: 3.3711 },
  ikorodu: { lat: 6.6194, lng: 3.5105 },
  badagry: { lat: 6.415, lng: 2.8813 },
  epe: { lat: 6.5841, lng: 3.9834 },
  ibadan: { lat: 7.3775, lng: 3.947 },
  ogbomoso: { lat: 8.1333, lng: 4.25 },
  kano: { lat: 12.0022, lng: 8.592 },
  kaduna: { lat: 10.5105, lng: 7.4165 },
  zaria: { lat: 11.1113, lng: 7.7227 },
  'port harcourt': { lat: 4.8156, lng: 7.0498 },
  ilorin: { lat: 8.4799, lng: 4.5418 },
  jos: { lat: 9.8965, lng: 8.8583 },
  abeokuta: { lat: 7.1475, lng: 3.3619 },
  'ijebu-ode': { lat: 6.8194, lng: 3.9173 },
  'ile-ife': { lat: 7.4905, lng: 4.5521 },
  osogbo: { lat: 7.7827, lng: 4.5418 },
  akure: { lat: 7.2571, lng: 5.2058 },
  'benin city': { lat: 6.335, lng: 5.6037 },
  enugu: { lat: 6.4584, lng: 7.5464 },
  nsukka: { lat: 6.8567, lng: 7.3958 },
  onitsha: { lat: 6.1498, lng: 6.7857 },
  owerri: { lat: 5.484, lng: 7.0351 },
  aba: { lat: 5.1066, lng: 7.3667 },
  sokoto: { lat: 13.0059, lng: 5.2476 },
  maiduguri: { lat: 11.8333, lng: 13.15 },
  bauchi: { lat: 10.3158, lng: 9.8442 },
  gombe: { lat: 10.2897, lng: 11.1673 },
  katsina: { lat: 12.9908, lng: 7.6018 },
  minna: { lat: 9.6139, lng: 6.5569 },
  suleja: { lat: 9.1806, lng: 7.1794 },
  lokoja: { lat: 7.7969, lng: 6.7405 },
  makurdi: { lat: 7.7337, lng: 8.5214 },
  yola: { lat: 9.2035, lng: 12.4954 },
  uyo: { lat: 5.0377, lng: 7.9128 },
  calabar: { lat: 4.9757, lng: 8.3417 },
  warri: { lat: 5.5167, lng: 5.75 },
  asaba: { lat: 6.2059, lng: 6.6959 },
}

export function normalizeNigerianState(raw?: string | null): string {
  const s = String(raw || '').trim().toLowerCase()
  if (!s) return ''
  const cleaned = s.replace(/\s+state$/i, '').trim()
  for (const st of NIGERIAN_STATES) {
    if (st.name.toLowerCase() === s || st.name.toLowerCase() === cleaned) return st.name
    if (st.aliases.some((a) => a === s || a === cleaned)) return st.name
  }
  return ''
}

export function parseCoordsFromMapsUrl(raw?: string | null): { lat: number; lng: number } | null {
  const s = String(raw || '').trim()
  if (!s) return null
  const m = s.match(/(-?\d{1,3}\.\d+)\s*,\s*(-?\d{1,3}\.\d+)/)
  if (!m) return null
  const lat = Number(m[1])
  const lng = Number(m[2])
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || (lat === 0 && lng === 0)) return null
  if (Math.abs(lat) > 90 || Math.abs(lng) > 180) return null
  return { lat, lng }
}

export function resolveOrgCoords(input: {
  lat?: number | null
  lng?: number | null
  mapsUrl?: string | null
  city?: string | null
  state?: string | null
  country?: string | null
}): { lat: number; lng: number; precision: 'exact' | 'area' } | null {
  if (typeof input.lat === 'number' && typeof input.lng === 'number' && Number.isFinite(input.lat) && Number.isFinite(input.lng) && (input.lat !== 0 || input.lng !== 0)) {
    return { lat: input.lat, lng: input.lng, precision: 'exact' }
  }
  const parsed = parseCoordsFromMapsUrl(input.mapsUrl)
  if (parsed) return { ...parsed, precision: 'exact' }

  const cityKey = String(input.city || '').trim().toLowerCase()
  if (cityKey && NIGERIAN_CITY_COORDS[cityKey]) {
    return { ...NIGERIAN_CITY_COORDS[cityKey], precision: 'area' }
  }

  const normState = normalizeNigerianState(input.state) || normalizeNigerianState(input.city)
  if (normState) {
    const found = NIGERIAN_STATES.find((s) => s.name === normState)
    if (found) return { lat: found.lat, lng: found.lng, precision: 'area' }
  }

  return null
}

export function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180
  const R = 6371
  const dLat = toRad(lat2 - lat1)
  const dLng = toRad(lng2 - lng1)
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
}

export function formatDistanceLabel(km: number, precision: 'exact' | 'area', areaLabel: string): string {
  if (precision === 'exact') {
    if (km < 1) return `${Math.max(50, Math.round(km * 1000))} m away`
    if (km < 10) return `${km.toFixed(1)} km away`
    return `${Math.round(km)} km away`
  }
  const cleanArea = areaLabel.trim()
  if (km <= 18 && cleanArea) {
    const formattedArea = cleanArea.charAt(0).toUpperCase() + cleanArea.slice(1)
    return `In ${formattedArea}`
  }
  return `~${Math.round(km)} km away`
}

export interface AddressSuggestion {
  label: string
  address: string
  city: string
  state: string
  lat: number
  lng: number
  mapsUrl: string
}

export async function fetchAddressSuggestions(query: string, country = 'Nigeria'): Promise<AddressSuggestion[]> {
  const q = query.trim()
  if (q.length < 3) return []
  try {
    const params = new URLSearchParams({ q, country })
    const res = await fetch(`/api/public/geocode?${params.toString()}`)
    if (!res.ok) return []
    const json = (await res.json()) as { results?: AddressSuggestion[] }
    return Array.isArray(json?.results) ? json.results : []
  } catch {
    return []
  }
}

export async function geocodeAddressOnce(
  address: string,
  cityOrState: string,
  country = 'Nigeria',
): Promise<AddressSuggestion | null> {
  const q = [address.trim(), cityOrState.trim()].filter(Boolean).join(', ')
  if (q.length < 3) return null
  const results = await fetchAddressSuggestions(q, country)
  return results[0] || null
}
