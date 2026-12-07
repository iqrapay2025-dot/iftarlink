import '../server/email.mjs'
import { getSupabaseAdmin } from '../server/supabaseAdmin.mjs'

export function getOrigin(req) {
  const host = req.headers['x-forwarded-host'] || req.headers.host || ''
  const proto = req.headers['x-forwarded-proto'] || (host.includes('localhost') || host.startsWith('127.') ? 'http' : 'https')
  return host ? `${proto}://${host}` : ''
}

export async function parseBody(req) {
  if (req.body && typeof req.body === 'object') return req.body
  if (typeof req.body === 'string') {
    try {
      return req.body ? JSON.parse(req.body) : {}
    } catch {
      return {}
    }
  }
  const chunks = []
  for await (const chunk of req) chunks.push(chunk)
  const raw = Buffer.concat(chunks).toString('utf8')
  if (!raw) return {}
  try {
    return JSON.parse(raw)
  } catch {
    return {}
  }
}

export async function isVercelAdmin(req) {
  const adminKey = String(process.env.ADMIN_ACCESS_KEY || '').trim()
  if (adminKey && String(req.headers['x-admin-key'] || '') === adminKey) {
    return true
  }

  const rawEmails = String(process.env.ADMIN_EMAILS || '').trim()
  if (rawEmails) {
    const allowed = rawEmails.split(',').map((e) => e.trim().toLowerCase()).filter(Boolean)
    const authHeader = String(req.headers.authorization || '')
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : ''
    if (!token) return false
    const sb = getSupabaseAdmin()
    if (!sb) return false
    const { data, error } = await sb.auth.getUser(token)
    if (error || !data?.user?.email) return false
    return allowed.includes(data.user.email.toLowerCase())
  }

  return true
}
