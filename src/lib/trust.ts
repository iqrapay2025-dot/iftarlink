export interface VerificationProof {
  imamName: string
  imamPhone: string
  treasurerName: string
  treasurerEmail: string
  regRef: string
  mapsUrl: string
  proofDoc: string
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
  'nigeria',
  'ltd',
  'limited',
  'plc',
  'inc',
])

function tokenize(text: string): string[] {
  const cleaned = text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 2 && !STOPWORDS.has(w))
  return Array.from(new Set(cleaned))
}

export function checkAccountNameMatch(
  orgName: string,
  accountName: string,
): { status: 'missing' | 'match' | 'mismatch'; label: string } {
  const o = orgName.trim()
  const a = accountName.trim()
  if (!o || !a) {
    return { status: 'missing', label: 'Account name not provided yet' }
  }

  const normOrg = o.toLowerCase().replace(/[^a-z0-9]/g, '')
  const normAcc = a.toLowerCase().replace(/[^a-z0-9]/g, '')
  if (normOrg && normAcc && (normAcc.includes(normOrg) || normOrg.includes(normAcc))) {
    return { status: 'match', label: 'Account name matches organisation' }
  }

  const orgTokens = tokenize(o)
  const accTokens = tokenize(a)
  const overlap = orgTokens.filter((t) => accTokens.some((at) => at === t || (t.length >= 4 && at.includes(t)) || (at.length >= 4 && t.includes(at))))

  if (overlap.length >= 1) {
    return { status: 'match', label: 'Account name matches organisation' }
  }

  return {
    status: 'mismatch',
    label: 'Account name differs from organisation name (verify before transferring)',
  }
}
