import crypto from 'node:crypto'
import '../server/email.mjs'
import { getSupabaseAdmin } from '../server/supabaseAdmin.mjs'

const MAX_BODY_BYTES = 1_000_000

export function getOrigin(req) {
  const canonical = String(process.env.APP_URL || process.env.SITE_URL || '').trim().replace(/\/+$/, '')
  if (canonical && /^https?:\/\//i.test(canonical)) return canonical
  const host = String(req.headers['x-forwarded-host'] || req.headers.host || '').split(',')[0].trim()
  const proto = String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim() || (host.includes('localhost') || host.startsWith('127.') ? 'http' : 'https')
  return host && /^https?$/i.test(proto) ? `${proto}://${host}` : ''
}

export async function parseBody(req) {
  if (req.body && typeof req.body === 'object') return req.body
  if (typeof req.body === 'string') {
    if (Buffer.byteLength(req.body, 'utf8') > MAX_BODY_BYTES) throw new Error('Payload too large')
    try {
      return req.body ? JSON.parse(req.body) : {}
    } catch {
      return {}
    }
  }
  const chunks = []
  let size = 0
  for await (const chunk of req) {
    size += chunk.length
    if (size > MAX_BODY_BYTES) throw new Error('Payload too large')
    chunks.push(chunk)
  }
  const raw = Buffer.concat(chunks).toString('utf8')
  if (!raw) return {}
  try {
    return JSON.parse(raw)
  } catch {
    return {}
  }
}

export function safeEqual(a, b) {
  const ba = Buffer.from(String(a || ''), 'utf8')
  const bb = Buffer.from(String(b || ''), 'utf8')
  if (ba.length === 0 || ba.length !== bb.length) return false
  return crypto.timingSafeEqual(ba, bb)
}

export async function requireSupabaseUser(req) {
  const sb = getSupabaseAdmin()
  if (!sb) return null
  const authHeader = String(req.headers.authorization || '')
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : ''
  if (!token) return null
  const { data, error } = await sb.auth.getUser(token)
  if (error || !data?.user) return null
  return data.user
}

export async function requireActiveOrgMember(req) {
  const user = await requireSupabaseUser(req)
  if (!user) return null
  const sb = getSupabaseAdmin()
  if (!sb) return null
  const { data: member } = await sb
    .from('organisation_members')
    .select('organisation_id, role_key, organisations(id, name, email, currency)')
    .eq('user_id', user.id)
    .eq('status', 'active')
    .limit(1)
    .maybeSingle()
  if (!member) return null
  return { user, member }
}

export async function isVercelAdmin(req) {
  const adminKey = String(process.env.ADMIN_ACCESS_KEY || '').trim()
  const rawEmails = String(process.env.ADMIN_EMAILS || '').trim()

  // Fail closed in production if no admin gate is configured
  if (!adminKey && !rawEmails) {
    return process.env.VERCEL !== '1' && process.env.NODE_ENV !== 'production'
  }

  if (adminKey && safeEqual(req.headers['x-admin-key'] || '', adminKey)) {
    return true
  }

  if (rawEmails) {
    const allowed = rawEmails.split(',').map((e) => e.trim().toLowerCase()).filter(Boolean)
    const user = await requireSupabaseUser(req)
    if (user?.email && allowed.includes(user.email.toLowerCase())) {
      return true
    }
  }

  return false
}

const localRateStore = new Map()

function getClientIp(req) {
  const fwd = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim()
  return fwd || String(req.headers['x-real-ip'] || req.socket?.remoteAddress || 'unknown')
}

/**
 * Distributed-ready rate limiter for Vercel serverless handlers.
 * Uses Upstash Redis REST API when configured; falls back cleanly to warm-instance windowing.
 */
export async function checkRateLimit(req, bucket, limit = 20, windowMs = 60_000) {
  const ip = getClientIp(req)
  const key = `rl:${bucket}:${ip}`
  const upstashUrl = String(process.env.UPSTASH_REDIS_REST_URL || '').trim().replace(/\/+$/, '')
  const upstashToken = String(process.env.UPSTASH_REDIS_REST_TOKEN || '').trim()

  if (upstashUrl && upstashToken) {
    try {
      const res = await fetch(`${upstashUrl}/pipeline`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${upstashToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify([
          ['INCR', key],
          ['PEXPIRE', key, String(windowMs), 'NX'],
        ]),
      })
      if (res.ok) {
        const data = await res.json().catch(() => null)
        const count = Number(data?.[0]?.result ?? 0)
        if (count > limit) return false
        return true
      }
    } catch {
      // Fallback safely to in-memory windowing if Redis is temporarily unreachable
    }
  }

  const now = Date.now()
  const cutoff = now - windowMs
  const list = (localRateStore.get(key) || []).filter((t) => t > cutoff)
  if (list.length >= limit) {
    localRateStore.set(key, list)
    return false
  }
  list.push(now)
  localRateStore.set(key, list)
  if (localRateStore.size > 5000) localRateStore.clear()
  return true
}
