import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto'

export const SESSION_COOKIE = 'iftarlink_session'
const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 14 // 14 days

export function hashPassword(password) {
  const salt = randomBytes(16).toString('hex')
  const derived = scryptSync(password, salt, 64).toString('hex')
  return `${salt}:${derived}`
}

export function verifyPassword(password, stored) {
  const parts = String(stored || '').split(':')
  if (parts.length !== 2) return false
  const [salt, expectedHex] = parts
  const derived = scryptSync(password, salt, 64)
  const expected = Buffer.from(expectedHex, 'hex')
  if (derived.length !== expected.length) return false
  return timingSafeEqual(derived, expected)
}

export function newToken(bytes = 24) {
  return randomBytes(bytes).toString('hex')
}

export function sessionExpiryIso() {
  return new Date(Date.now() + SESSION_TTL_MS).toISOString()
}

export function parseCookies(req) {
  const header = req.headers.cookie || ''
  const out = {}
  for (const part of header.split(';')) {
    const idx = part.indexOf('=')
    if (idx === -1) continue
    const k = part.slice(0, idx).trim()
    const v = part.slice(idx + 1).trim()
    if (k) out[k] = decodeURIComponent(v)
  }
  return out
}

export function serializeSessionCookie(token, clear = false) {
  const maxAge = clear ? 0 : Math.floor(SESSION_TTL_MS / 1000)
  return `${SESSION_COOKIE}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}`
}

const buckets = new Map()
export function allowRequest(ip, key, max = 30, windowMs = 60_000) {
  const now = Date.now()
  const id = `${key}:${ip || 'local'}`
  const rec = buckets.get(id)
  if (!rec || rec.resetAt <= now) {
    buckets.set(id, { count: 1, resetAt: now + windowMs })
    return true
  }
  if (rec.count >= max) return false
  rec.count += 1
  return true
}
