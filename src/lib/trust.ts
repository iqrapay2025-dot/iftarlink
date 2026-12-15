export interface VerificationProof {
  imamName: string
  imamPhone: string
  treasurerName: string
  treasurerEmail: string
  regRef: string
  mapsUrl: string
  proofDoc: string
  state?: string
  lat?: number
  lng?: number
  submittedAt?: string
}

export const EMPTY_VERIFICATION_PROOF: VerificationProof = {
  imamName: '',
  imamPhone: '',
  treasurerName: '',
  treasurerEmail: '',
  regRef: '',
  mapsUrl: '',
  proofDoc: '',
}

const STOPWORDS = new Set([
  'the',
  'of',
  'and',
  'for',
  'in',
  'at',
  'to',
  'a',
  'an',
  'ramadan',
  'iftar',
  'fund',
  'funds',
  'foundation',
  'committee',
  'account',
  'charity',
  'donation',
  'donations',
  'project',
  'mosque',
  'masjid',
  'islamic',
  'centre',
  'center',
  'central',
  'muslim',
  'community',
  'society',
  'association',
  'nigeria',
  'lagos',
  'abuja',
  'msa',
  'ltd',
  'limited',
  'plc',
  'inc',
])

const GRAMMAR_STOPWORDS = new Set(['the', 'of', 'and', 'for', 'in', 'at', 'to', 'a', 'an', 'account', 'ltd', 'limited', 'plc', 'inc'])

function tokenize(text: string, wordsSet: Set<string>): string[] {
  const cleaned = text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 2 && !wordsSet.has(w))
  return Array.from(new Set(cleaned))
}

export function checkAccountNameMatch(
  orgName: string,
  accountName: string,
): { status: 'missing' | 'match' | 'mismatch'; label: string; organiserMessage: string } {
  const o = orgName.trim()
  const a = accountName.trim()
  if (!a) {
    return {
      status: 'missing',
      label: 'Account name not provided yet',
      organiserMessage: 'Enter your organisation’s official receiving account name.',
    }
  }
  if (!o) {
    return {
      status: 'missing',
      label: 'Add your organisation name to verify account name match',
      organiserMessage: 'Add your organisation name above to compare with the bank account name.',
    }
  }

  const normOrg = o.toLowerCase().replace(/[^a-z0-9]/g, '')
  const normAcc = a.toLowerCase().replace(/[^a-z0-9]/g, '')
  if (normOrg && normAcc && (normAcc.includes(normOrg) || normOrg.includes(normAcc))) {
    return {
      status: 'match',
      label: 'Account name matches organisation',
      organiserMessage: 'Account name matches your organisation.',
    }
  }

  let orgTokens = tokenize(o, STOPWORDS)
  let accTokens = tokenize(a, STOPWORDS)
  if (orgTokens.length === 0 || accTokens.length === 0) {
    orgTokens = tokenize(o, GRAMMAR_STOPWORDS)
    accTokens = tokenize(a, GRAMMAR_STOPWORDS)
  }

  const matchedTokens = orgTokens.filter((t) =>
    accTokens.some((at) => at === t || (t.length >= 4 && at.includes(t)) || (at.length >= 4 && t.includes(at))),
  )

  const needed = orgTokens.length >= 2 ? Math.ceil(orgTokens.length / 2) : 1
  if (orgTokens.length > 0 && matchedTokens.length >= needed) {
    return {
      status: 'match',
      label: 'Account name matches organisation',
      organiserMessage: 'Account name matches your organisation.',
    }
  }

  return {
    status: 'mismatch',
    label: 'Account name differs from organisation name (verify before transferring)',
    organiserMessage:
      'This account name differs from your organisation name. Organisation-named accounts build the most donor trust; if this is a trustee or committee account, our team will confirm it during review.',
  }
}

export function safeHttpUrl(raw?: string | null): string {
  const s = String(raw || '').trim()
  if (!s) return ''
  try {
    const parsed = new URL(s)
    return parsed.protocol === 'https:' || parsed.protocol === 'http:' ? parsed.toString() : ''
  } catch {
    return ''
  }
}

export function safeImageSrc(raw?: string | null): string {
  const s = String(raw || '').trim()
  if (!s) return ''
  if (/^data:image\/(png|jpeg|jpg|webp);base64,[a-z0-9+/=]+$/i.test(s)) return s
  return safeHttpUrl(s)
}

export function mapsPinFromCoords(lat: number, lng: number): string {
  return `https://www.google.com/maps/search/?api=1&query=${lat.toFixed(6)},${lng.toFixed(6)}`
}

export function buildDirectionsUrl(mapsUrl?: string | null, addressParts: (string | undefined | null)[] = []): string {
  const direct = safeHttpUrl(mapsUrl)
  if (direct) return direct
  const query = addressParts
    .map((p) => String(p || '').trim())
    .filter(Boolean)
    .join(', ')
  if (!query) return ''
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`
}
