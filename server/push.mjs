import * as webpush from 'web-push'
import './email.mjs'
import { newToken } from './auth.mjs'
import { getSupabaseAdmin } from './supabaseAdmin.mjs'

let configuredVapid = false

function normalizeSubject(raw) {
  const s = String(raw || '').trim()
  const bracketMatch = s.match(/<([^>]+)>/)
  const addr = (bracketMatch ? bracketMatch[1] : s) || 'iftarlink@gmail.com'
  if (/^mailto:/i.test(addr) || /^https?:/i.test(addr)) return addr
  return `mailto:${addr}`
}

export function getPublicVapidKey() {
  return String(process.env.VAPID_PUBLIC_KEY || process.env.VITE_VAPID_PUBLIC_KEY || '').trim()
}

export function isPushConfigured() {
  const pub = getPublicVapidKey()
  const priv = String(process.env.VAPID_PRIVATE_KEY || '').trim()
  return Boolean(pub && priv)
}

function ensureVapidReady() {
  const pub = getPublicVapidKey()
  const priv = String(process.env.VAPID_PRIVATE_KEY || '').trim()
  if (!pub || !priv) return false
  if (!configuredVapid) {
    const subject = normalizeSubject(process.env.VAPID_SUBJECT || 'mailto:iftarlink@gmail.com')
    webpush.setVapidDetails(subject, pub, priv)
    configuredVapid = true
  }
  return true
}

function isMissingSupabaseSchema(error) {
  if (!error) return false
  const msg = `${error.code || ''} ${error.message || ''} ${error.details || ''}`.toLowerCase()
  return (
    msg.includes('42p01') ||
    msg.includes('42703') ||
    msg.includes('does not exist') ||
    msg.includes('schema cache') ||
    msg.includes('null value in column')
  )
}

function toWebPushSubscription(row) {
  return {
    endpoint: row.endpoint,
    keys: {
      p256dh: row.p256dh,
      auth: row.auth,
    },
  }
}

async function getLocalDb() {
  const { db } = await import('./db.mjs')
  return db
}

export async function savePushSubscription({
  audience = 'organiser',
  userId = null,
  orgId = null,
  endpoint,
  p256dh,
  auth,
  userAgent = '',
}) {
  const cleanAudience = ['organiser', 'community', 'admin'].includes(audience) ? audience : 'organiser'
  const cleanEndpoint = String(endpoint || '').trim()
  const cleanP256dh = String(p256dh || '').trim()
  const cleanAuth = String(auth || '').trim()
  if (!cleanEndpoint || !cleanP256dh || !cleanAuth) {
    throw new Error('Incomplete push subscription payload')
  }
  if (cleanAudience === 'organiser' && (!userId || !orgId)) {
    throw new Error('Organiser subscription requires user and organisation context')
  }

  const sb = getSupabaseAdmin()
  if (sb) {
    const { error } = await sb.from('push_subscriptions').upsert(
      {
        audience: cleanAudience,
        user_id: userId || null,
        organisation_id: orgId || null,
        endpoint: cleanEndpoint,
        p256dh: cleanP256dh,
        auth: cleanAuth,
        user_agent: String(userAgent || '').slice(0, 240),
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'endpoint' },
    )
    if (!error) return { backend: 'supabase' }
    if (!isMissingSupabaseSchema(error)) {
      throw new Error(error.message)
    }
  }

  const db = await getLocalDb()
  db.prepare(
    `INSERT INTO push_subscriptions (id, audience, user_id, org_id, endpoint, p256dh, auth, user_agent, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))
     ON CONFLICT(endpoint) DO UPDATE SET
       audience = excluded.audience,
       user_id = excluded.user_id,
       org_id = excluded.org_id,
       p256dh = excluded.p256dh,
       auth = excluded.auth,
       user_agent = excluded.user_agent,
       updated_at = datetime('now')`,
  ).run(
    'ps_' + newToken(6),
    cleanAudience,
    userId ? String(userId) : null,
    orgId ? String(orgId) : null,
    cleanEndpoint,
    cleanP256dh,
    cleanAuth,
    String(userAgent || '').slice(0, 240),
  )
  return { backend: 'sqlite' }
}

export async function deletePushSubscription({ endpoint, userId }) {
  const cleanEndpoint = String(endpoint || '').trim()
  if (!cleanEndpoint) return

  const sb = getSupabaseAdmin()
  if (sb) {
    let q = sb.from('push_subscriptions').delete().eq('endpoint', cleanEndpoint)
    if (userId) q = q.eq('user_id', userId)
    const { error } = await q
    if (!error) return
    if (!isMissingSupabaseSchema(error)) {
      console.warn('[push delete supabase]', error.message)
    }
  }

  const db = await getLocalDb()
  if (userId) {
    db.prepare('DELETE FROM push_subscriptions WHERE endpoint = ? AND user_id = ?').run(cleanEndpoint, String(userId))
  } else {
    db.prepare('DELETE FROM push_subscriptions WHERE endpoint = ?').run(cleanEndpoint)
  }
}

async function listSubscriptionsByAudience(audience) {
  const sb = getSupabaseAdmin()
  if (sb) {
    const { data, error } = await sb
      .from('push_subscriptions')
      .select('endpoint, p256dh, auth, user_id')
      .eq('audience', audience)
    if (!error && Array.isArray(data)) return data
    if (error && !isMissingSupabaseSchema(error)) {
      console.warn(`[push list ${audience} supabase]`, error.message)
    }
  }
  const db = await getLocalDb()
  return db
    .prepare('SELECT endpoint, p256dh, auth, user_id FROM push_subscriptions WHERE audience = ?')
    .all(String(audience))
}

async function listSubscriptionsForOrg(orgId) {
  const sb = getSupabaseAdmin()
  if (sb) {
    const { data, error } = await sb
      .from('push_subscriptions')
      .select('endpoint, p256dh, auth, user_id')
      .eq('organisation_id', orgId)
      .eq('audience', 'organiser')
    if (!error && Array.isArray(data)) return data
    if (error && !isMissingSupabaseSchema(error)) {
      console.warn('[push list org supabase]', error.message)
    }
  }
  const db = await getLocalDb()
  return db
    .prepare("SELECT endpoint, p256dh, auth, user_id FROM push_subscriptions WHERE org_id = ? AND audience = 'organiser'")
    .all(String(orgId))
}

async function listSubscriptionsForUser(userId, orgId) {
  const sb = getSupabaseAdmin()
  if (sb) {
    let q = sb.from('push_subscriptions').select('endpoint, p256dh, auth, user_id').eq('user_id', userId)
    if (orgId) q = q.eq('organisation_id', orgId)
    const { data, error } = await q
    if (!error && Array.isArray(data)) return data
    if (error && !isMissingSupabaseSchema(error)) {
      console.warn('[push list user supabase]', error.message)
    }
  }
  const db = await getLocalDb()
  if (orgId) {
    return db
      .prepare('SELECT endpoint, p256dh, auth, user_id FROM push_subscriptions WHERE user_id = ? AND org_id = ?')
      .all(String(userId), String(orgId))
  }
  return db
    .prepare('SELECT endpoint, p256dh, auth, user_id FROM push_subscriptions WHERE user_id = ?')
    .all(String(userId))
}

async function findSubscriptionByEndpoint(endpoint, audience) {
  const clean = String(endpoint || '').trim()
  if (!clean) return []
  const sb = getSupabaseAdmin()
  if (sb) {
    let q = sb.from('push_subscriptions').select('endpoint, p256dh, auth, user_id').eq('endpoint', clean)
    if (audience) q = q.eq('audience', audience)
    const { data, error } = await q
    if (!error && Array.isArray(data)) return data
    if (error && !isMissingSupabaseSchema(error)) {
      console.warn('[push find endpoint supabase]', error.message)
    }
  }
  const db = await getLocalDb()
  if (audience) {
    return db.prepare('SELECT endpoint, p256dh, auth, user_id FROM push_subscriptions WHERE endpoint = ? AND audience = ?').all(clean, audience)
  }
  return db.prepare('SELECT endpoint, p256dh, auth, user_id FROM push_subscriptions WHERE endpoint = ?').all(clean)
}

export async function isOrgPrefEnabled(orgId, prefKey) {
  if (!prefKey) return true
  const sb = getSupabaseAdmin()
  if (sb) {
    const { data } = await sb.from('organisations').select('bank_details').eq('id', orgId).maybeSingle()
    const prefs = data?.bank_details?.notifPrefs
    if (prefs && typeof prefs === 'object' && prefs[prefKey] === false) return false
    if (data) return true
  }
  const db = await getLocalDb()
  const row = db.prepare('SELECT bank_json FROM organisations WHERE id = ?').get(String(orgId))
  if (!row) return true
  try {
    const prefs = JSON.parse(row.bank_json || '{}')?.notifPrefs
    if (prefs && typeof prefs === 'object' && prefs[prefKey] === false) return false
  } catch {
    // ignore malformed json
  }
  return true
}

async function sendToSubscriptions(rows, payload) {
  if (!rows.length) return { attempted: 0, sent: 0, removed: 0, errors: [] }
  if (!ensureVapidReady()) {
    return { attempted: rows.length, sent: 0, removed: 0, errors: ['Push notifications not configured on server'] }
  }

  const body = JSON.stringify({
    title: String(payload.title || 'IftarLink').slice(0, 80),
    body: String(payload.body || '').slice(0, 180),
    url: String(payload.url || '/app'),
    icon: String(payload.icon || '/notification-icon.png'),
    tag: String(payload.tag || 'iftarlink-notification'),
  })

  let sent = 0
  let removed = 0
  const errors = []

  await Promise.allSettled(
    rows.map(async (row) => {
      try {
        await webpush.sendNotification(toWebPushSubscription(row), body, { TTL: 86_400 })
        sent += 1
      } catch (err) {
        const status = Number(err?.statusCode || 0)
        if (status === 404 || status === 410) {
          removed += 1
          await deletePushSubscription({ endpoint: row.endpoint }).catch(() => null)
          return
        }
        if (status === 400 || status === 401 || status === 403) {
          console.error('[push vapid key/auth error]', status, err?.body || err?.message)
          errors.push(`VAPID key/auth error (${status}) — verify VAPID_PUBLIC_KEY and VAPID_PRIVATE_KEY match`)
          return
        }
        console.warn('[push send error]', status || 'network', err?.message || err)
        errors.push(err?.message || `Push failed (${status || 'error'})`)
      }
    }),
  )

  return { attempted: rows.length, sent, removed, errors }
}

export async function sendPushToUser({ userId, orgId, endpoint, title, body, url = '/app', tag = 'iftarlink-test' }) {
  const rows = endpoint
    ? (await listSubscriptionsForUser(userId, orgId)).filter((r) => r.endpoint === endpoint)
    : await listSubscriptionsForUser(userId, orgId)
  return sendToSubscriptions(rows, { title, body, url, tag })
}

export async function sendPushToOrg(orgId, { prefKey, title, body, url = '/app', tag = 'iftarlink-org' }) {
  try {
    if (!orgId || !isPushConfigured()) return { attempted: 0, sent: 0, removed: 0, errors: [] }
    if (!(await isOrgPrefEnabled(orgId, prefKey))) {
      return { attempted: 0, sent: 0, removed: 0, errors: [] }
    }
    const rows = await listSubscriptionsForOrg(orgId)
    return await sendToSubscriptions(rows, { title, body, url, tag })
  } catch (err) {
    console.warn('[sendPushToOrg]', err?.message || err)
    return { attempted: 0, sent: 0, removed: 0, errors: [err?.message || 'Push failed'] }
  }
}

export async function sendPushToCommunity({ title, body, url = '/explore', tag = 'iftarlink-community' }) {
  try {
    if (!isPushConfigured()) return { attempted: 0, sent: 0, removed: 0, errors: [] }
    const rows = await listSubscriptionsByAudience('community')
    return await sendToSubscriptions(rows, { title, body, url, tag })
  } catch (err) {
    console.warn('[sendPushToCommunity]', err?.message || err)
    return { attempted: 0, sent: 0, removed: 0, errors: [err?.message || 'Push failed'] }
  }
}

export async function sendPushToAdmins({ endpoint, title, body, url = '/admin', tag = 'iftarlink-admin' }) {
  try {
    if (!isPushConfigured()) return { attempted: 0, sent: 0, removed: 0, errors: [] }
    const rows = endpoint
      ? await findSubscriptionByEndpoint(endpoint, 'admin')
      : await listSubscriptionsByAudience('admin')
    return await sendToSubscriptions(rows, { title, body, url, tag })
  } catch (err) {
    console.warn('[sendPushToAdmins]', err?.message || err)
    return { attempted: 0, sent: 0, removed: 0, errors: [err?.message || 'Push failed'] }
  }
}
