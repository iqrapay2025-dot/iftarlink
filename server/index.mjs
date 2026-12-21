import crypto from 'node:crypto'
import http from 'node:http'
import { allowRequest, hashPassword, newToken, parseCookies, serializeSessionCookie, SESSION_COOKIE, sessionExpiryIso, verifyPassword } from './auth.mjs'
import { appendActivity, db, getDefaultOrgId, getWorkspaceState, seedIfEmpty, TODAY, withTx } from './db.mjs'
import { isEmailConfigured, sendAdminOrgNotificationEmail, sendCommitteeInviteEmail, sendContactFormEmail, sendDonorThankYouEmail, sendFinancialNotificationEmail, sendLeadershipEndorsementEmail, sendPasswordResetEmail, sendPledgeNotificationEmail, sendVerificationDecisionEmail, sendVolunteerNotificationEmail, sendWelcomeEmail } from './email.mjs'
import { computeFundingSummary } from './fundingSummary.mjs'
import { getOrgNotificationRecipients } from './orgRecipients.mjs'
import { deletePushSubscription, isOrgPrefEnabled, isPushConfigured, savePushSubscription, sendPushToAdmins, sendPushToCommunity, sendPushToOrg, sendPushToUser } from './push.mjs'
import { getSupabaseAdmin, isSupabaseAdminConfigured } from './supabaseAdmin.mjs'
import membersEmailHandler from './handlers/members.mjs'
import contributionsEmailHandler from './handlers/contributions.mjs'
import financialsEmailHandler from './handlers/financials.mjs'
import volunteerSignupsEmailHandler from './handlers/volunteer-signups.mjs'
import verificationEndorsementEmailHandler from './handlers/verification-endorsement.mjs'
import adminNotifyEmailHandler from './handlers/admin-notify.mjs'
import donorNotifyHandler from './handlers/donor-notify.mjs'
import eventPublishedNotifyHandler from './handlers/event-published-notify.mjs'
import sharePreviewHandler, { handlePublicFlyer } from './handlers/share-preview.mjs'
import publicGeocodeHandler from './handlers/public-geocode.mjs'
import pushPublicKeyHandler from './handlers/push-public-key.mjs'
import pushSubscribeHandler from './handlers/push-subscribe.mjs'
import pushUnsubscribeHandler from './handlers/push-unsubscribe.mjs'
import pushTestHandler from './handlers/push-test.mjs'
import pushCommunitySubscribeHandler from './handlers/push-community-subscribe.mjs'
import pushCommunityUnsubscribeHandler from './handlers/push-community-unsubscribe.mjs'
import pushAdminHandler from './handlers/push-admin.mjs'
import { MODULES } from './seed.mjs'

function extractCoordsFromVp(vp) {
  const lat = Number(vp?.lat)
  const lng = Number(vp?.lng)
  if (Number.isFinite(lat) && Number.isFinite(lng) && (lat !== 0 || lng !== 0)) return { lat, lng }
  const m = String(vp?.mapsUrl || '').match(/(-?\d{1,3}\.\d+)\s*,\s*(-?\d{1,3}\.\d+)/)
  if (m) {
    const pLat = Number(m[1])
    const pLng = Number(m[2])
    if (Number.isFinite(pLat) && Number.isFinite(pLng)) return { lat: pLat, lng: pLng }
  }
  return { lat: null, lng: null }
}

const SUPABASE_EMAIL_HANDLERS = {
  '/api/members': membersEmailHandler,
  '/api/contributions': contributionsEmailHandler,
  '/api/financials': financialsEmailHandler,
  '/api/volunteer-signups': volunteerSignupsEmailHandler,
  '/api/verification-endorsement': verificationEndorsementEmailHandler,
  '/api/admin-notify': adminNotifyEmailHandler,
  '/api/donor-notify': donorNotifyHandler,
  '/api/event-published-notify': eventPublishedNotifyHandler,
}

function runVercelHandler(handler, req, res) {
  const adapterRes = {
    status(code) {
      return {
        json(data) {
          sendJson(res, code, data)
        },
      }
    },
  }
  return handler(req, adapterRes)
}

if (process.env.IFTARLINK_SEED_DEMO === '1' || process.env.IFTARLINK_DB_PATH) {
  seedIfEmpty()
}

const DEMO_ORG_ID = 'org_alhuda'

function getRequestOrigin(req) {
  const host = req.headers['x-forwarded-host'] || req.headers.host
  const proto = req.headers['x-forwarded-proto'] || 'http'
  return host ? `${proto}://${host}` : ''
}

const PORT = Number(process.env.API_PORT || 8787)
const STRICT_AUTH = process.env.IFTARLINK_STRICT_AUTH === '1'

const SEC_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
}

function sendJson(res, status, data, headers = {}) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', ...SEC_HEADERS, ...headers })
  res.end(JSON.stringify(data))
}

function readJson(req) {
  return new Promise((resolve, reject) => {
    let raw = ''
    req.on('data', (chunk) => {
      raw += chunk
      if (raw.length > 1_000_000) {
        reject(new Error('Payload too large'))
        req.destroy()
      }
    })
    req.on('end', () => {
      if (!raw) return resolve({})
      try {
        resolve(JSON.parse(raw))
      } catch {
        reject(new Error('Invalid JSON body'))
      }
    })
    req.on('error', reject)
  })
}

function getSession(req) {
  const cookies = parseCookies(req)
  const token = cookies[SESSION_COOKIE]
  if (!token) return null
  const row = db
    .prepare(
      `SELECT s.token, s.org_id, s.expires_at, p.id AS user_id, p.full_name, p.email, p.role_id
       FROM sessions s
       JOIN profiles p ON p.id = s.user_id
       WHERE s.token = ?`,
    )
    .get(token)
  if (!row) return null
  if (new Date(row.expires_at).getTime() < Date.now()) {
    db.prepare('DELETE FROM sessions WHERE token = ?').run(token)
    return null
  }
  return row
}

function checkPermission(req, moduleName, requiredLevel = 'manage') {
  const session = getSession(req)
  if (!session) return true // Prototype demo mode allows workspace exploration when unauthenticated; authenticated sessions enforce RBAC
  if (session.role_id === 'owner') return true
  const roleRow = db.prepare('SELECT perms_json FROM roles WHERE id = ? AND org_id = ?').get(session.role_id, session.org_id)
  if (!roleRow) return false
  const perms = JSON.parse(roleRow.perms_json)
  const level = perms[moduleName] || 'none'
  if (requiredLevel === 'view') return level === 'view' || level === 'manage'
  return level === 'manage'
}

function safeEqual(a, b) {
  const ba = Buffer.from(String(a || ''), 'utf8')
  const bb = Buffer.from(String(b || ''), 'utf8')
  if (ba.length === 0 || ba.length !== bb.length) return false
  return crypto.timingSafeEqual(ba, bb)
}

async function isPlatformAdmin(req) {
  const adminKey = String(process.env.ADMIN_ACCESS_KEY || '').trim()
  const rawEmails = String(process.env.ADMIN_EMAILS || '').trim()

  if (!adminKey && !rawEmails) {
    return !STRICT_AUTH && process.env.NODE_ENV !== 'production'
  }

  if (adminKey && safeEqual(req.headers['x-admin-key'] || '', adminKey)) return true

  if (rawEmails) {
    const allowed = rawEmails.split(',').map((e) => e.trim().toLowerCase()).filter(Boolean)
    const session = getSession(req)
    if (session?.email && allowed.includes(session.email.toLowerCase())) return true
    const authHeader = String(req.headers.authorization || '')
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : ''
    if (token) {
      const sb = getSupabaseAdmin()
      if (sb) {
        const { data, error } = await sb.auth.getUser(token)
        if (!error && data?.user?.email && allowed.includes(data.user.email.toLowerCase())) return true
      }
    }
  }

  return false
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`)
  const pathname = url.pathname
  const method = req.method || 'GET'
  const ip = req.socket.remoteAddress || 'local'

  try {
    if (pathname === '/api/health' && method === 'GET') {
      return sendJson(res, 200, { ok: true, db: 'sqlite', emailConfigured: isEmailConfigured(), pushConfigured: isPushConfigured(), timestamp: new Date().toISOString() })
    }

    if (pathname === '/api/public/geocode' && method === 'GET') {
      return await runVercelHandler(publicGeocodeHandler, req, res)
    }

    if (pathname === '/api/push/public-key' && method === 'GET') {
      return await runVercelHandler(pushPublicKeyHandler, req, res)
    }

    if (pathname === '/api/push/subscribe' && method === 'POST') {
      if (isSupabaseAdminConfigured() && String(req.headers.authorization || '').startsWith('Bearer ') && !getSession(req)) {
        return await runVercelHandler(pushSubscribeHandler, req, res)
      }
      const sess = getSession(req)
      const uid = sess?.user_id || 'local_demo'
      const oid = sess?.org_id || getDefaultOrgId()
      if (!isPushConfigured()) return sendJson(res, 503, { error: 'Web push is not configured on this server yet' })
      const b = await readJson(req)
      await savePushSubscription({
        userId: uid,
        orgId: oid,
        endpoint: b?.endpoint,
        p256dh: b?.keys?.p256dh || b?.p256dh,
        auth: b?.keys?.auth || b?.auth,
        userAgent: req.headers['user-agent'] || '',
      })
      return sendJson(res, 201, { ok: true })
    }

    if (pathname === '/api/push/unsubscribe' && method === 'POST') {
      if (isSupabaseAdminConfigured() && String(req.headers.authorization || '').startsWith('Bearer ') && !getSession(req)) {
        return await runVercelHandler(pushUnsubscribeHandler, req, res)
      }
      const sess = getSession(req)
      const b = await readJson(req)
      if (!b?.endpoint) return sendJson(res, 400, { error: 'Subscription endpoint is required' })
      await deletePushSubscription({ endpoint: b.endpoint, userId: sess?.user_id })
      return sendJson(res, 200, { ok: true })
    }

    if (pathname === '/api/push/test' && method === 'POST') {
      if (isSupabaseAdminConfigured() && String(req.headers.authorization || '').startsWith('Bearer ') && !getSession(req)) {
        return await runVercelHandler(pushTestHandler, req, res)
      }
      const sess = getSession(req)
      const uid = sess?.user_id || 'local_demo'
      const oid = sess?.org_id || getDefaultOrgId()
      const b = await readJson(req).catch(() => ({}))
      const result = await sendPushToUser({
        userId: uid,
        orgId: oid,
        endpoint: typeof b?.endpoint === 'string' ? b.endpoint.trim() : undefined,
        title: 'IftarLink test notification',
        body: 'Push notifications are working for this device.',
        url: '/app/settings?tab=notif',
        tag: 'iftarlink-test',
      })
      if (result.attempted === 0) return sendJson(res, 400, { error: 'This device is not subscribed yet. Turn on the switch first.' })
      if (result.sent === 0) return sendJson(res, 502, { error: result.errors?.[0] || 'Push delivery failed', ...result })
      return sendJson(res, 200, { ok: true, ...result })
    }

    if (pathname === '/api/push/community/subscribe' && method === 'POST') {
      return await runVercelHandler(pushCommunitySubscribeHandler, req, res)
    }

    if (pathname === '/api/push/community/unsubscribe' && method === 'POST') {
      return await runVercelHandler(pushCommunityUnsubscribeHandler, req, res)
    }

    const adminPushMatch = method === 'POST' ? pathname.match(/^\/api\/push\/admin\/(subscribe|unsubscribe|test)$/) : null
    if (adminPushMatch) {
      if (!(await isPlatformAdmin(req))) {
        return sendJson(res, 403, { error: 'Admin access required' })
      }
      req.query = { ...(req.query || {}), action: adminPushMatch[1] }
      return await runVercelHandler(pushAdminHandler, req, res)
    }

    const shareMatch = method === 'GET' ? pathname.match(/^\/(?:api\/)?share\/(o|e)\/([^/]+)$/) : null
    if (shareMatch) {
      req.query = { ...(req.query || {}), kind: shareMatch[1], id: decodeURIComponent(shareMatch[2]) }
      return await sharePreviewHandler(req, res)
    }

    const flyerMatch = method === 'GET' ? pathname.match(/^\/api\/public\/flyer\/(o|e)\/([^/]+)$/) : null
    if (flyerMatch) {
      req.query = { ...(req.query || {}), kind: flyerMatch[1], id: decodeURIComponent(flyerMatch[2]) }
      return await handlePublicFlyer(req, res)
    }

    if (pathname === '/api/public/discover' && method === 'GET') {
      const todayInTz = (tz = 'Africa/Lagos') => {
        try {
          const s = new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date())
          if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s
        } catch {
          // ignore
        }
        return new Date().toISOString().slice(0, 10)
      }
      const safeUrl = (raw) => {
        const s = String(raw || '').trim()
        if (!s) return ''
        try {
          const u = new URL(s)
          return u.protocol === 'https:' || u.protocol === 'http:' ? u.toString() : ''
        } catch {
          return ''
        }
      }

      const sb = getSupabaseAdmin()
      if (sb) {
        const [{ data: orgs }, { data: events }, { data: reqs }, { data: contribs }, { data: progs }] = await Promise.all([
          sb.from('organisations').select('id, name, address, city, country, phone, email, timezone, currency, verification_status, bank_details'),
          sb.from('iftar_events').select('id, organisation_id, programme_id, name, day_number, event_date, serve_time, venue, expected_guests, status').in('status', ['published', 'completed']),
          sb.from('food_requirements').select('id, event_id, item, required_qty, unit'),
          sb.from('contributions').select('organisation_id, event_id, requirement_id, kind, pledged_qty, received_qty, amount_ngn, status'),
          sb.from('ramadan_programmes').select('id, organisation_id, name, start_date, end_date, status'),
        ])
        if (orgs && events) {
          const orgMap = new Map(orgs.map((o) => [o.id, o]))
          const reqsByEvent = new Map()
          for (const r of reqs || []) {
            if (!reqsByEvent.has(r.event_id)) reqsByEvent.set(r.event_id, [])
            reqsByEvent.get(r.event_id).push(r)
          }
          const itemContribsByReq = new Map()
          const finByEventId = new Map()
          for (const c of contribs || []) {
            if (c.kind === 'item' && c.requirement_id) {
              if (!itemContribsByReq.has(c.requirement_id)) itemContribsByReq.set(c.requirement_id, [])
              itemContribsByReq.get(c.requirement_id).push(c)
            } else if (c.kind === 'financial' && c.event_id) {
              if (!finByEventId.has(c.event_id)) finByEventId.set(c.event_id, [])
              finByEventId.get(c.event_id).push(c)
            }
          }
          const allEvsByOrg = new Map()
          for (const ev of events) {
            if (!allEvsByOrg.has(ev.organisation_id)) allEvsByOrg.set(ev.organisation_id, [])
            allEvsByOrg.get(ev.organisation_id).push(ev)
          }

          const appeals = []
          const iftars = []
          const citySet = new Set()
          const orgsWithEventAppeal = new Set()
          const progsByOrg = new Map()
          for (const p of progs || []) {
            if (!progsByOrg.has(p.organisation_id)) progsByOrg.set(p.organisation_id, [])
            progsByOrg.get(p.organisation_id).push(p)
          }

          for (const ev of events) {
            const org = orgMap.get(ev.organisation_id)
            if (!org) continue
            const bd = org.bank_details && typeof org.bank_details === 'object' ? org.bank_details : {}
            const evFund = bd.eventFunding && typeof bd.eventFunding === 'object' ? bd.eventFunding : {}
            const progFund = bd.programmeFunding && typeof bd.programmeFunding === 'object' ? bd.programmeFunding : {}
            const vp = bd.verificationProof && typeof bd.verificationProof === 'object' ? bd.verificationProof : {}
            const today = todayInTz(org.timezone || 'Africa/Lagos')
            const isToday = ev.event_date === today
            const city = String(org.city || '').trim()
            if (city) citySet.add(city)

            const evReqs = reqsByEvent.get(ev.id) || []
            const itemSums = evReqs.map((r) => {
              const cs = itemContribsByReq.get(r.id) || []
              const pRaw = cs.filter((c) => !['withdrawn', 'cancelled'].includes(c.status)).reduce((a, c) => a + Number(c.pledged_qty || 0), 0)
              const recv = cs.reduce((a, c) => a + Number(c.received_qty || 0), 0)
              const p = Math.max(pRaw, recv)
              const reqQ = Number(r.required_qty || 0)
              return { item: r.item, unit: r.unit, required: reqQ, pledged: p, received: recv, stillNeeded: Math.max(reqQ - p, 0) }
            })
            const topItems = itemSums.filter((x) => x.stillNeeded > 0).sort((a, b) => b.stillNeeded / Math.max(b.required, 1) - a.stillNeeded / Math.max(a.required, 1)).slice(0, 3)
            const itemsCoveredPct = itemSums.length ? Math.round((itemSums.reduce((a, x) => a + Math.min(x.pledged / Math.max(x.required, 1), 1), 0) / itemSums.length) * 100) : 0
            const itemsReceivedPct = itemSums.length ? Math.round((itemSums.reduce((a, x) => a + Math.min(x.received / Math.max(x.required, 1), 1), 0) / itemSums.length) * 100) : 0
            const itemsPledgedOnlyPct = Math.max(itemsCoveredPct - itemsReceivedPct, 0)
            const itemsNeededPct = Math.max(100 - itemsCoveredPct, 0)
            const itemsCount = itemSums.length
            const flyerUrl = String(bd.eventFlyers?.[ev.id] || bd.flyerUrl || '')

            if (org.verification_status === 'verified') {
              if (ev.status === 'published') {
                iftars.push({
                  eventId: ev.id,
                  eventName: ev.name,
                  day: ev.day_number,
                  date: ev.event_date,
                  time: ev.serve_time,
                  venue: ev.venue,
                  address: org.address || '',
                  city,
                  country: org.country || 'Nigeria',
                  expected: ev.expected_guests,
                  orgName: org.name,
                  logoUrl: bd.logoUrl || '',
                  verification: org.verification_status || 'in_review',
                  mapsUrl: safeUrl(vp.mapsUrl),
                  state: String(vp.state || '').trim(),
                  ...extractCoordsFromVp(vp),
                  isToday,
                  todayIso: today,
                  hasOpenNeeds: topItems.length > 0 || Number(evFund[ev.id]?.target || 0) > 0,
                })
              }

              let cfg = evFund[ev.id]
              let fRows = finByEventId.get(ev.id) || []
              if ((!cfg || !(Number(cfg.target) > 0)) && progFund[ev.programme_id] && Number(progFund[ev.programme_id].target) > 0) {
                cfg = progFund[ev.programme_id]
                const pEvIds = new Set((allEvsByOrg.get(org.id) || []).filter((pe) => pe.programme_id === ev.programme_id).map((pe) => pe.id))
                fRows = (contribs || []).filter((c) => c.kind === 'financial' && c.organisation_id === org.id && (!c.event_id || pEvIds.has(c.event_id)))
              }
              const funding = computeFundingSummary(cfg, fRows)
              const moneyDone = funding.target > 0 ? funding.stillNeeded <= 0 : false
              const itemsDone = itemSums.length > 0 ? topItems.length === 0 : false
              const completed =
                ev.status === 'completed' ||
                (funding.target > 0 && moneyDone && (itemSums.length === 0 || itemsDone)) ||
                (funding.target === 0 && itemSums.length > 0 && itemsDone)
              orgsWithEventAppeal.add(org.id)
              appeals.push({
                appealType: 'event',
                eventId: ev.id,
                eventName: ev.name,
                day: ev.day_number,
                date: ev.event_date,
                time: ev.serve_time,
                venue: ev.venue,
                orgName: org.name,
                city,
                state: String(vp.state || '').trim(),
                country: org.country || 'Nigeria',
                mapsUrl: safeUrl(vp.mapsUrl),
                ...extractCoordsFromVp(vp),
                currency: org.currency || 'NGN',
                logoUrl: bd.logoUrl || '',
                flyerUrl,
                verification: 'verified',
                bank: { bank: bd.bank || '', name: bd.name || '', number: bd.number || '' },
                funding,
                topItems,
                itemsCoveredPct,
                itemsReceivedPct,
                itemsPledgedOnlyPct,
                itemsNeededPct,
                itemsCount,
                completed,
                isToday,
              })
            }
          }

          for (const org of orgs) {
            if (org.verification_status !== 'verified' || orgsWithEventAppeal.has(org.id)) continue
            const bd = org.bank_details && typeof org.bank_details === 'object' ? org.bank_details : {}
            const progFund = bd.programmeFunding && typeof bd.programmeFunding === 'object' ? bd.programmeFunding : {}
            const vp = bd.verificationProof && typeof bd.verificationProof === 'object' ? bd.verificationProof : {}
            const orgProgs = progsByOrg.get(org.id) || []
            const activeProg = orgProgs.find((p) => p.status === 'active') || orgProgs[0] || null
            const progCfg = activeProg ? progFund[activeProg.id] : Object.values(progFund).find((c) => Number(c?.target) > 0)
            const hasBank = Boolean(bd.bank || bd.number || bd.name)
            const hasProgTarget = Number(progCfg?.target || 0) > 0
            if (!activeProg && !hasBank && !hasProgTarget) continue

            const today = todayInTz(org.timezone || 'Africa/Lagos')
            const city = String(org.city || '').trim()
            if (city) citySet.add(city)
            const orgFinRows = (contribs || []).filter((c) => c.kind === 'financial' && c.organisation_id === org.id)
            const funding = computeFundingSummary(progCfg, orgFinRows)
            const completed = funding.target > 0 && funding.stillNeeded <= 0

            appeals.push({
              appealType: 'programme',
              eventId: `org-${org.id}`,
              eventName: activeProg?.name || 'Ramadan Iftar Appeal',
              day: 0,
              date: activeProg?.start_date || today,
              endDate: activeProg?.end_date || '',
              time: 'Ramadan programme',
              venue: org.address || city,
              orgName: org.name,
              city,
              state: String(vp.state || '').trim(),
              country: org.country || 'Nigeria',
              phone: org.phone || '',
              email: org.email || '',
              mapsUrl: safeUrl(vp.mapsUrl),
              ...extractCoordsFromVp(vp),
              currency: org.currency || 'NGN',
              logoUrl: bd.logoUrl || '',
              flyerUrl: String(bd.flyerUrl || ''),
              verification: 'verified',
              bank: { bank: bd.bank || '', name: bd.name || '', number: bd.number || '' },
              funding,
              topItems: [],
              itemsCoveredPct: 0,
              itemsReceivedPct: 0,
              itemsPledgedOnlyPct: 0,
              itemsNeededPct: 0,
              itemsCount: 0,
              completed,
              isToday: false,
            })
          }

          appeals.sort((a, b) => (a.completed !== b.completed ? (a.completed ? 1 : -1) : a.isToday !== b.isToday ? (a.isToday ? -1 : 1) : String(a.date).localeCompare(String(b.date))))
          iftars.sort((a, b) => {
            if (a.isToday !== b.isToday) return a.isToday ? -1 : 1
            const ap = a.date < a.todayIso
            const bp = b.date < b.todayIso
            if (ap !== bp) return ap ? 1 : -1
            return String(a.date).localeCompare(String(b.date))
          })
          return sendJson(res, 200, { appeals, iftars, cities: Array.from(citySet).sort((a, b) => a.localeCompare(b)) })
        }
      }

      // SQLite local branch
      const orgRows = db.prepare('SELECT id, name, address, city, country, phone, email, timezone, currency, verification, bank_json FROM organisations').all()
      const orgMap = new Map(orgRows.map((o) => [o.id, o]))
      const evRows = db
        .prepare("SELECT id, org_id, programme_id, name, day, date, time, venue, expected, status FROM iftar_events WHERE status IN ('published', 'completed')")
        .all()
      const progRows = db.prepare('SELECT id, org_id, name, start_date, end_date, status FROM ramadan_programmes').all()
      const progsByOrgSqlite = new Map()
      for (const p of progRows) {
        if (!progsByOrgSqlite.has(p.org_id)) progsByOrgSqlite.set(p.org_id, [])
        progsByOrgSqlite.get(p.org_id).push(p)
      }
      const appeals = []
      const iftars = []
      const citySet = new Set()
      const orgsWithEventAppealSqlite = new Set()

      for (const ev of evRows) {
        const org = orgMap.get(ev.org_id)
        if (!org) continue
        let bd = {}
        try {
          bd = JSON.parse(org.bank_json || '{}')
        } catch {
          bd = {}
        }
        const evFund = bd.eventFunding && typeof bd.eventFunding === 'object' ? bd.eventFunding : {}
        const progFund = bd.programmeFunding && typeof bd.programmeFunding === 'object' ? bd.programmeFunding : {}
        const vp = bd.verificationProof && typeof bd.verificationProof === 'object' ? bd.verificationProof : {}
        const today = todayInTz(org.timezone || 'Africa/Lagos')
        const isToday = ev.date === today
        const city = String(org.city || '').trim()
        if (city) citySet.add(city)

        const reqs = db.prepare('SELECT id, item, required, unit FROM food_requirements WHERE event_id = ?').all(ev.id)
        const itemSums = reqs.map((r) => {
          const agg = db
            .prepare("SELECT COALESCE(SUM(CASE WHEN status NOT IN ('withdrawn', 'cancelled') THEN qty ELSE 0 END), 0) AS pledged, COALESCE(SUM(received), 0) AS received FROM contributions WHERE req_id = ?")
            .get(r.id)
          const recv = agg?.received || 0
          const pledged = Math.max(agg?.pledged || 0, recv)
          return { item: r.item, unit: r.unit, required: r.required, pledged, received: recv, stillNeeded: Math.max(r.required - pledged, 0) }
        })
        const topItems = itemSums.filter((x) => x.stillNeeded > 0).sort((a, b) => b.stillNeeded / Math.max(b.required, 1) - a.stillNeeded / Math.max(a.required, 1)).slice(0, 3)
        const itemsCoveredPct = itemSums.length ? Math.round((itemSums.reduce((a, x) => a + Math.min(x.pledged / Math.max(x.required, 1), 1), 0) / itemSums.length) * 100) : 0
        const itemsReceivedPct = itemSums.length ? Math.round((itemSums.reduce((a, x) => a + Math.min(x.received / Math.max(x.required, 1), 1), 0) / itemSums.length) * 100) : 0
        const itemsPledgedOnlyPct = Math.max(itemsCoveredPct - itemsReceivedPct, 0)
        const itemsNeededPct = Math.max(100 - itemsCoveredPct, 0)
        const itemsCount = itemSums.length
        const flyerUrl = String(bd.eventFlyers?.[ev.id] || bd.flyerUrl || '')

        if (org.verification === 'verified') {
          if (ev.status === 'published') {
            iftars.push({
              eventId: ev.id,
              eventName: ev.name,
              day: ev.day,
              date: ev.date,
              time: ev.time,
              venue: ev.venue,
              address: org.address || '',
              city,
              country: org.country || 'Nigeria',
              expected: ev.expected,
              orgName: org.name,
              logoUrl: bd.logoUrl || '',
              verification: org.verification || 'in_review',
              mapsUrl: safeUrl(vp.mapsUrl),
              state: String(vp.state || '').trim(),
              ...extractCoordsFromVp(vp),
              isToday,
              todayIso: today,
              hasOpenNeeds: topItems.length > 0 || Number(evFund[ev.id]?.target || 0) > 0,
            })
          }

          let cfg = evFund[ev.id]
          let finRows = db.prepare('SELECT amount, status FROM financial_records WHERE org_id = ? AND event_id = ?').all(ev.org_id, ev.id)
          if ((!cfg || !(Number(cfg.target) > 0)) && progFund[ev.programme_id] && Number(progFund[ev.programme_id].target) > 0) {
            cfg = progFund[ev.programme_id]
            finRows = db.prepare('SELECT amount, status FROM financial_records WHERE org_id = ?').all(ev.org_id)
          }
          const funding = computeFundingSummary(cfg, finRows)
          const moneyDone = funding.target > 0 ? funding.stillNeeded <= 0 : false
          const itemsDone = itemSums.length > 0 ? topItems.length === 0 : false
          const completed =
            ev.status === 'completed' ||
            (funding.target > 0 && moneyDone && (itemSums.length === 0 || itemsDone)) ||
            (funding.target === 0 && itemSums.length > 0 && itemsDone)
          orgsWithEventAppealSqlite.add(org.id)
          appeals.push({
            appealType: 'event',
            eventId: ev.id,
            eventName: ev.name,
            day: ev.day,
            date: ev.date,
            time: ev.time,
            venue: ev.venue,
            orgName: org.name,
            city,
            state: String(vp.state || '').trim(),
            country: org.country || 'Nigeria',
            mapsUrl: safeUrl(vp.mapsUrl),
            ...extractCoordsFromVp(vp),
            currency: org.currency || 'NGN',
            logoUrl: bd.logoUrl || '',
            flyerUrl,
            verification: 'verified',
            bank: { bank: bd.bank || '', name: bd.name || '', number: bd.number || '' },
            funding,
            topItems,
            itemsCoveredPct,
            itemsReceivedPct,
            itemsPledgedOnlyPct,
            itemsNeededPct,
            itemsCount,
            completed,
            isToday,
          })
        }
      }

      for (const org of orgRows) {
        if (org.verification !== 'verified' || orgsWithEventAppealSqlite.has(org.id)) continue
        let bd = {}
        try {
          bd = JSON.parse(org.bank_json || '{}')
        } catch {
          bd = {}
        }
        const progFund = bd.programmeFunding && typeof bd.programmeFunding === 'object' ? bd.programmeFunding : {}
        const vp = bd.verificationProof && typeof bd.verificationProof === 'object' ? bd.verificationProof : {}
        const orgProgs = progsByOrgSqlite.get(org.id) || []
        const activeProg = orgProgs.find((p) => p.status === 'active') || orgProgs[0] || null
        const progCfg = activeProg ? progFund[activeProg.id] : Object.values(progFund).find((c) => Number(c?.target) > 0)
        const hasBank = Boolean(bd.bank || bd.number || bd.name)
        const hasProgTarget = Number(progCfg?.target || 0) > 0
        if (!activeProg && !hasBank && !hasProgTarget) continue

        const today = todayInTz(org.timezone || 'Africa/Lagos')
        const city = String(org.city || '').trim()
        if (city) citySet.add(city)
        const finRows = db.prepare('SELECT amount, status FROM financial_records WHERE org_id = ?').all(org.id)
        const funding = computeFundingSummary(progCfg, finRows)
        const completed = funding.target > 0 && funding.stillNeeded <= 0

        appeals.push({
          appealType: 'programme',
          eventId: `org-${org.id}`,
          eventName: activeProg?.name || 'Ramadan Iftar Appeal',
          day: 0,
          date: activeProg?.start_date || today,
          endDate: activeProg?.end_date || '',
          time: 'Ramadan programme',
          venue: org.address || city,
          orgName: org.name,
          city,
          state: String(vp.state || '').trim(),
          country: org.country || 'Nigeria',
          phone: org.phone || '',
          email: org.email || '',
          mapsUrl: safeUrl(vp.mapsUrl),
          ...extractCoordsFromVp(vp),
          currency: org.currency || 'NGN',
          logoUrl: bd.logoUrl || '',
          flyerUrl: String(bd.flyerUrl || ''),
          verification: 'verified',
          bank: { bank: bd.bank || '', name: bd.name || '', number: bd.number || '' },
          funding,
          topItems: [],
          itemsCoveredPct: 0,
          itemsReceivedPct: 0,
          itemsPledgedOnlyPct: 0,
          itemsNeededPct: 0,
          itemsCount: 0,
          completed,
          isToday: false,
        })
      }

      appeals.sort((a, b) => (a.completed !== b.completed ? (a.completed ? 1 : -1) : a.isToday !== b.isToday ? (a.isToday ? -1 : 1) : String(a.date).localeCompare(String(b.date))))
      iftars.sort((a, b) => {
        if (a.isToday !== b.isToday) return a.isToday ? -1 : 1
        const ap = a.date < a.todayIso
        const bp = b.date < b.todayIso
        if (ap !== bp) return ap ? 1 : -1
        return String(a.date).localeCompare(String(b.date))
      })
      return sendJson(res, 200, { appeals, iftars, cities: Array.from(citySet).sort((a, b) => a.localeCompare(b)) })
    }

    // ---------------- Authentication ----------------
    if (pathname === '/api/auth/me' && method === 'GET') {
      const session = getSession(req)
      if (!session) return sendJson(res, 200, { authenticated: false, user: null })
      return sendJson(res, 200, {
        authenticated: true,
        user: { id: session.user_id, name: session.full_name, email: session.email, orgId: session.org_id, roleId: session.role_id },
      })
    }

    if (pathname === '/api/auth/signup' && method === 'POST') {
      if (!allowRequest(ip, 'auth', 20, 60_000)) return sendJson(res, 429, { error: 'Too many requests' })
      const body = await readJson(req)
      const name = String(body.name || '').trim()
      const email = String(body.email || '').trim().toLowerCase()
      const password = String(body.password || '')
      if (name.length < 2 || !/^\S+@\S+\.\S+$/.test(email) || password.length < 8) {
        return sendJson(res, 400, { error: 'Provide full name, valid email and an 8+ character password' })
      }
      const existing = db.prepare('SELECT id FROM profiles WHERE email = ?').get(email)
      if (existing) return sendJson(res, 409, { error: 'An account with that email already exists' })

      let orgId = getDefaultOrgId()
      const userId = 'u_' + newToken(6)
      const token = newToken(24)
      withTx(() => {
        if (!orgId) {
          orgId = 'org_' + newToken(4)
          db.prepare(
            `INSERT INTO organisations (id, name, slug, city, country, email, plan_json, verification, bank_json)
             VALUES (?, ?, ?, 'Lagos', 'Nigeria', ?, '{"tier":"free","status":"active"}', 'in_review', '{}')`,
          ).run(orgId, `${name.split(/\s+/)[0] || 'My'}'s Organisation`, `org-${newToken(4)}`, email)
        }
        db.prepare('INSERT INTO profiles (id, full_name, email, password_hash, org_id, role_id) VALUES (?, ?, ?, ?, ?, ?)').run(
          userId,
          name,
          email,
          hashPassword(password),
          orgId,
          'owner',
        )
        db.prepare('INSERT INTO sessions (token, user_id, org_id, expires_at) VALUES (?, ?, ?, ?)').run(
          token,
          userId,
          orgId,
          sessionExpiryIso(),
        )
      })
      const org = db.prepare('SELECT name FROM organisations WHERE id = ?').get(orgId)
      void sendWelcomeEmail({ toEmail: email, toName: name, orgName: org?.name || 'IftarLink', appUrl: String(body.appUrl || getRequestOrigin(req)) })
      return sendJson(
        res,
        201,
        { user: { id: userId, name, email, orgId, roleId: 'owner' } },
        { 'Set-Cookie': serializeSessionCookie(token) },
      )
    }

    if (pathname === '/api/auth/signin' && method === 'POST') {
      if (!allowRequest(ip, 'auth', 25, 60_000)) return sendJson(res, 429, { error: 'Too many requests' })
      const body = await readJson(req)
      const email = String(body.email || '').trim().toLowerCase()
      const password = String(body.password || '')
      if (!/^\S+@\S+\.\S+$/.test(email) || password.length < 6) {
        return sendJson(res, 400, { error: 'Enter a valid email and 6+ character password' })
      }
      const user = db.prepare('SELECT * FROM profiles WHERE email = ?').get(email)
      if (!user || !verifyPassword(password, user.password_hash)) {
        return sendJson(res, 401, { error: 'Invalid email or password' })
      }

      const orgId = user.org_id
      const userId = user.id
      const token = newToken(24)
      db.prepare('INSERT INTO sessions (token, user_id, org_id, expires_at) VALUES (?, ?, ?, ?)').run(
        token,
        userId,
        orgId,
        sessionExpiryIso(),
      )
      return sendJson(
        res,
        200,
        { user: { id: userId, name: user.full_name, email, orgId, roleId: user.role_id || 'owner' } },
        { 'Set-Cookie': serializeSessionCookie(token) },
      )
    }

    if (pathname === '/api/auth/signout' && method === 'POST') {
      const session = getSession(req)
      if (session) db.prepare('DELETE FROM sessions WHERE token = ?').run(session.token)
      return sendJson(res, 200, { ok: true }, { 'Set-Cookie': serializeSessionCookie('', true) })
    }

    if (pathname === '/api/auth/forgot-password' && method === 'POST') {
      const body = await readJson(req)
      const email = String(body.email || '').trim().toLowerCase()
      if (!/^\S+@\S+\.\S+$/.test(email)) return sendJson(res, 400, { error: 'Valid email is required' })
      void sendPasswordResetEmail({ toEmail: email, appUrl: String(body.appUrl || getRequestOrigin(req)) })
      return sendJson(res, 200, { ok: true })
    }

    if (pathname === '/api/contact' && method === 'POST') {
      if (!allowRequest(ip, 'contact', 10, 60_000)) return sendJson(res, 429, { error: 'Too many requests' })
      const body = await readJson(req)
      const name = String(body.name || '').trim()
      const email = String(body.email || '').trim()
      const message = String(body.message || '').trim()
      const org = String(body.org || '').trim()
      if (!name || !/^\S+@\S+\.\S+$/.test(email) || message.length < 10) {
        return sendJson(res, 400, { error: 'Provide your name, a valid email, and a short message' })
      }
      const emailRes = await sendContactFormEmail({ name, org, email, message, appUrl: getRequestOrigin(req) })
      return sendJson(res, 200, { ok: true, emailSent: emailRes.sent })
    }

    // ---------------- Public Endpoints (Zero-Login, Privacy-by-Default) ----------------
    let m
    if ((m = pathname.match(/^\/api\/public\/events\/([^/]+)$/)) && method === 'GET') {
      const eventId = decodeURIComponent(m[1])
      const ev = db.prepare('SELECT * FROM iftar_events WHERE id = ?').get(eventId)
      if (!ev || ev.status === 'draft') {
        const sb = getSupabaseAdmin()
        if (sb) {
          const { data: sbEv } = await sb.from('iftar_events').select('*').eq('id', eventId).maybeSingle()
          if (sbEv && sbEv.status !== 'draft') {
            const [{ data: sbOrg }, { data: sbProg }, { data: sbReqs }, { data: sbContribs }, { data: sbFinContribs }, { data: sbRoles }] = await Promise.all([
              sb.from('organisations').select('name, address, city, country, phone, email, timezone, currency, verification_status, bank_details').eq('id', sbEv.organisation_id).maybeSingle(),
              sb.from('ramadan_programmes').select('name').eq('id', sbEv.programme_id).maybeSingle(),
              sb.from('food_requirements').select('id, item, category, required_qty, unit, notes').eq('event_id', eventId),
              sb.from('contributions').select('requirement_id, pledged_qty, received_qty, status').eq('event_id', eventId).eq('kind', 'item'),
              sb.from('contributions').select('amount_ngn, status').eq('event_id', eventId).eq('kind', 'financial'),
              sb.from('volunteer_roles').select('id, name, description, shift_window, required_headcount, location').eq('event_id', eventId),
            ])
            const sbRoleIds = (sbRoles || []).map((r) => r.id).filter(Boolean)
            const { data: sbSigs } = sbRoleIds.length
              ? await sb.from('volunteer_signups').select('role_id, status').in('role_id', sbRoleIds)
              : { data: [] }
            const bd = sbOrg?.bank_details && typeof sbOrg.bank_details === 'object' ? sbOrg.bank_details : {}
            const eventFlyers = bd.eventFlyers && typeof bd.eventFlyers === 'object' ? bd.eventFlyers : {}
            const eventFunding = bd.eventFunding && typeof bd.eventFunding === 'object' ? bd.eventFunding : {}
            const vp = bd.verificationProof && typeof bd.verificationProof === 'object' ? bd.verificationProof : {}
            const funding = computeFundingSummary(eventFunding[eventId], sbFinContribs || [])
            const items = (sbReqs || []).map((r) => {
              const cs = (sbContribs || []).filter((c) => c.requirement_id === r.id)
              const pledged = cs.filter((c) => !['withdrawn', 'cancelled'].includes(c.status)).reduce((a, c) => a + Number(c.pledged_qty || 0), 0)
              const received = cs.reduce((a, c) => a + Number(c.received_qty || 0), 0)
              const p = Math.max(pledged, received)
              return { id: r.id, item: r.item, category: r.category, required: Number(r.required_qty), unit: r.unit, notes: r.notes || '', pledged: p, received, stillNeeded: Math.max(Number(r.required_qty) - p, 0) }
            })
            const roles = (sbRoles || []).map((vr) => {
              const confirmed = (sbSigs || []).filter((sg) => sg.role_id === vr.id && ['confirmed', 'attended'].includes(sg.status)).length
              return { id: vr.id, name: vr.name, desc: vr.description || '', shift: vr.shift_window, needed: vr.required_headcount, location: vr.location || '', confirmed, gap: Math.max(vr.required_headcount - confirmed, 0) }
            })
            return sendJson(res, 200, {
              organisation: {
                name: sbOrg?.name || '',
                address: sbOrg?.address || '',
                city: sbOrg?.city || '',
                country: sbOrg?.country || '',
                phone: sbOrg?.phone || '',
                email: sbOrg?.email || '',
                timezone: sbOrg?.timezone || 'Africa/Lagos',
                currency: sbOrg?.currency || 'NGN',
                logoUrl: bd.logoUrl || '',
                flyerUrl: eventFlyers[eventId] || bd.flyerUrl || '',
                verification: sbOrg?.verification_status || 'in_review',
                bank: { bank: bd.bank || '', name: bd.name || '', number: bd.number || '' },
                trustSignals: { mapsUrl: vp.mapsUrl || '', imamName: vp.imamName || '', treasurerName: vp.treasurerName || '' },
              },
              event: {
                id: sbEv.id,
                name: sbEv.name,
                programmeName: sbProg?.name || '',
                day: sbEv.day_number,
                date: sbEv.event_date,
                time: sbEv.serve_time,
                venue: sbEv.venue,
                expected: sbEv.expected_guests,
                deadline: sbEv.deadline || '',
                contact: sbEv.contact || '',
                status: sbEv.status,
              },
              requirements: items,
              volunteerRoles: roles,
              funding,
            })
          }
        }
        return sendJson(res, 404, { error: 'Public event not found' })
      }
      const org = db.prepare('SELECT name, slug, address, city, country, phone, email, timezone, currency, verification, bank_json FROM organisations WHERE id = ?').get(ev.org_id)
      const prog = db.prepare('SELECT name FROM ramadan_programmes WHERE id = ?').get(ev.programme_id)
      const reqs = db.prepare('SELECT id, item, category, required, unit, notes FROM food_requirements WHERE event_id = ?').all(eventId)

      // Strip all private contributor & volunteer PII: return only aggregate pledged/received numbers
      const items = reqs.map((r) => {
        const contribAgg = db
          .prepare(
            `SELECT
              COALESCE(SUM(CASE WHEN status NOT IN ('withdrawn', 'cancelled') THEN qty ELSE 0 END), 0) AS pledged,
              COALESCE(SUM(received), 0) AS received
             FROM contributions WHERE req_id = ?`,
          )
          .get(r.id)
        const spAgg = db
          .prepare(
            `SELECT
              COALESCE(SUM(CASE WHEN cd.status NOT IN ('cancelled', 'missed') THEN cd.qty ELSE 0 END), 0) AS pledged,
              COALESCE(SUM(COALESCE(cd.actual, 0)), 0) AS received
             FROM contribution_deliveries cd
             JOIN sponsorships s ON s.id = cd.sponsorship_id
             WHERE cd.event_id = ? AND s.item = ?`,
          )
          .get(eventId, r.item)
        const received = (contribAgg?.received || 0) + (spAgg?.received || 0)
        const pledged = Math.max((contribAgg?.pledged || 0) + (spAgg?.pledged || 0), received)
        return { ...r, pledged, received, stillNeeded: Math.max(r.required - pledged, 0) }
      })

      const roles = db
        .prepare('SELECT id, name, desc, shift, needed, location FROM volunteer_roles WHERE event_id = ?')
        .all(eventId)
        .map((vr) => {
          const filled = db
            .prepare(`SELECT COUNT(*) AS count FROM volunteer_signups WHERE role_id = ? AND status IN ('confirmed', 'attended')`)
            .get(vr.id)
          return { ...vr, confirmed: filled?.count || 0, gap: Math.max(vr.needed - (filled?.count || 0), 0) }
        })

      let rawBank = {}
      try {
        rawBank = JSON.parse(org.bank_json || '{}')
      } catch {
        rawBank = {}
      }
      const eventFlyers = rawBank.eventFlyers && typeof rawBank.eventFlyers === 'object' ? rawBank.eventFlyers : {}
      const eventFunding = rawBank.eventFunding && typeof rawBank.eventFunding === 'object' ? rawBank.eventFunding : {}
      const vp = rawBank.verificationProof && typeof rawBank.verificationProof === 'object' ? rawBank.verificationProof : {}
      const finRows = db
        .prepare('SELECT amount, status FROM financial_records WHERE org_id = ? AND event_id = ?')
        .all(ev.org_id, eventId)
      const funding = computeFundingSummary(eventFunding[eventId], finRows)

      return sendJson(res, 200, {
        organisation: {
          name: org.name,
          address: org.address || '',
          city: org.city,
          country: org.country,
          phone: org.phone || '',
          email: org.email || '',
          timezone: org.timezone || 'Africa/Lagos',
          currency: org.currency || 'NGN',
          logoUrl: rawBank.logoUrl || '',
          flyerUrl: eventFlyers[eventId] || rawBank.flyerUrl || '',
          verification: org.verification,
          bank: { bank: rawBank.bank || '', name: rawBank.name || '', number: rawBank.number || '' },
          trustSignals: { mapsUrl: vp.mapsUrl || '', imamName: vp.imamName || '', treasurerName: vp.treasurerName || '' },
        },
        event: {
          id: ev.id,
          name: ev.name,
          programmeName: prog?.name || '',
          day: ev.day,
          date: ev.date,
          time: ev.time,
          venue: ev.venue,
          expected: ev.expected,
          deadline: ev.deadline,
          contact: ev.contact,
          status: ev.status,
        },
        requirements: items,
        volunteerRoles: roles,
        funding,
      })
    }

    if ((m = pathname.match(/^\/api\/public\/events\/([^/]+)\/donate$/)) && method === 'POST') {
      if (!allowRequest(ip, 'public_write', 30, 60_000)) return sendJson(res, 429, { error: 'Too many requests' })
      const eventId = decodeURIComponent(m[1])
      const body = await readJson(req)
      const amount = Number(body.amount)
      const methodVal = body.method === 'cash' ? 'cash' : 'bank'
      const anonymous = Boolean(body.anonymous)
      const rawName = String(body.who || '').trim()
      const who = rawName || 'Anonymous contributor'
      const phone = String(body.phone || '').trim()
      const email = String(body.email || '').trim()
      const ref = String(body.ref || '').trim().slice(0, 80)
      const transferState = body.transferState === 'pledged' ? 'pledged' : 'sent'
      const userNote = String(body.note || '').trim().slice(0, 300)

      if (!eventId || !Number.isFinite(amount) || amount <= 0 || amount > 1_000_000_000) {
        return sendJson(res, 400, { error: 'Enter a valid donation amount greater than zero' })
      }
      if (email && !/^\S+@\S+\.\S+$/.test(email)) {
        return sendJson(res, 400, { error: 'Enter a valid email address' })
      }

      const stateTag = transferState === 'sent' ? 'Donor marked as already sent — confirm in account' : 'Donor pledged to send'
      const notes = [stateTag, userNote].filter(Boolean).join(' · ')

      const sb = getSupabaseAdmin()
      if (sb) {
        const { data: evRow } = await sb.from('iftar_events').select('*').eq('id', eventId).maybeSingle()
        if (evRow) {
          if (evRow.status !== 'published') return sendJson(res, 404, { error: 'Open event not found' })
          const { data: inserted, error: insErr } = await sb
            .from('contributions')
            .insert({
              organisation_id: evRow.organisation_id,
              requirement_id: null,
              event_id: eventId,
              kind: 'financial',
              contributor_name: who,
              contributor_phone: phone || email,
              contributor_email: email,
              pledged_qty: 0,
              received_qty: 0,
              amount_ngn: amount,
              payment_method: methodVal,
              reference_code: ref,
              status: 'expected',
              source: 'public',
              is_anonymous: anonymous,
              notes,
            })
            .select('id')
            .single()
          if (insErr) return sendJson(res, 500, { error: insErr.message })
          try {
            await sb.from('activity_logs').insert({
              organisation_id: evRow.organisation_id,
              kind: 'money',
              action_summary: `Public monetary ${transferState === 'sent' ? 'transfer reported' : 'pledge'} (${amount.toLocaleString()}) for ${evRow.name}`,
              affected_record_type: 'financial',
              affected_record_id: inserted.id,
            })
          } catch {
            // Activity log failure should not block response
          }
          const [{ data: org }, { data: finContribs }] = await Promise.all([
            sb.from('organisations').select('name, email, currency, bank_details').eq('id', evRow.organisation_id).maybeSingle(),
            sb.from('contributions').select('amount_ngn, status').eq('event_id', eventId).eq('kind', 'financial'),
          ])
          const bd = org?.bank_details && typeof org.bank_details === 'object' ? org.bank_details : {}
          const eventFunding = bd.eventFunding && typeof bd.eventFunding === 'object' ? bd.eventFunding : {}
          const funding = computeFundingSummary(eventFunding[eventId], finContribs || [])
          const appUrl = getRequestOrigin(req)
          const eventUrl = `${appUrl.replace(/\/+$/, '')}/e/${encodeURIComponent(eventId)}`
          void isOrgPrefEnabled(evRow.organisation_id, 'pledge').then(async (allowed) => {
            if (!allowed) return
            const recipients = await getOrgNotificationRecipients(evRow.organisation_id, org?.email)
            return sendFinancialNotificationEmail({
              orgEmail: recipients,
              orgName: org?.name,
              amount,
              currency: org?.currency || 'NGN',
              method: methodVal,
              status: 'expected',
              donorName: who,
              note: notes,
              appUrl,
            })
          })
          if (email) {
            void sendDonorThankYouEmail({
              toEmail: email,
              donorName: who,
              orgName: org?.name,
              eventName: evRow.name,
              kind: 'financial',
              summary: `${org?.currency || 'NGN'} ${amount.toLocaleString()} (${methodVal === 'cash' ? 'Cash' : 'Bank transfer'})`,
              appUrl: eventUrl,
            })
          }
          void sendPushToOrg(evRow.organisation_id, {
            prefKey: 'pledge',
            title: `New donation logged · ${evRow.name}`,
            body: `${org?.currency || 'NGN'} ${amount.toLocaleString()} awaiting confirmation`,
            url: '/app/contributions?tab=money',
            tag: `donate-${inserted.id}`,
          })
          return sendJson(res, 201, { id: inserted.id, funding })
        }
      }

      const ev = db.prepare('SELECT * FROM iftar_events WHERE id = ?').get(eventId)
      if (!ev || ev.status !== 'published') return sendJson(res, 404, { error: 'Open event not found' })

      const newId = 'f' + newToken(4)
      withTx(() => {
        db.prepare(
          'INSERT INTO financial_records (id, org_id, date, amount, method, status, event_id, who, ref, note) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
        ).run(newId, ev.org_id, TODAY, amount, methodVal, 'expected', eventId, who, ref, notes)
        appendActivity(ev.org_id, `Public monetary ${transferState === 'sent' ? 'transfer reported' : 'pledge'}: ₦${amount.toLocaleString()} for ${ev.name}`, 'money')
      })

      const org = db.prepare('SELECT name, email, currency, bank_json FROM organisations WHERE id = ?').get(ev.org_id)
      let rawB = {}
      try {
        rawB = JSON.parse(org?.bank_json || '{}')
      } catch {
        rawB = {}
      }
      const evFund = rawB.eventFunding && typeof rawB.eventFunding === 'object' ? rawB.eventFunding : {}
      const finRows = db.prepare('SELECT amount, status FROM financial_records WHERE org_id = ? AND event_id = ?').all(ev.org_id, eventId)
      const funding = computeFundingSummary(evFund[eventId], finRows)
      const appUrl = getRequestOrigin(req)
      const eventUrl = `${appUrl.replace(/\/+$/, '')}/e/${encodeURIComponent(eventId)}`

      void isOrgPrefEnabled(ev.org_id, 'pledge').then(async (allowed) => {
        if (!allowed) return
        const recipients = await getOrgNotificationRecipients(ev.org_id, org?.email)
        return sendFinancialNotificationEmail({
          orgEmail: recipients,
          orgName: org?.name,
          amount,
          currency: org?.currency || 'NGN',
          method: methodVal,
          status: 'expected',
          donorName: who,
          note: notes,
          appUrl,
        })
      })
      if (email) {
        void sendDonorThankYouEmail({
          toEmail: email,
          donorName: who,
          orgName: org?.name,
          eventName: ev.name,
          kind: 'financial',
          summary: `${org?.currency || 'NGN'} ${amount.toLocaleString()} (${methodVal === 'cash' ? 'Cash' : 'Bank transfer'})`,
          appUrl: eventUrl,
        })
      }

      return sendJson(res, 201, { id: newId, funding })
    }

    if ((m = pathname.match(/^\/api\/public\/events\/([^/]+)\/pledge$/)) && method === 'POST') {
      if (!allowRequest(ip, 'public_write', 30, 60_000)) return sendJson(res, 429, { error: 'Too many requests' })
      const eventId = decodeURIComponent(m[1])
      const body = await readJson(req)
      const reqId = String(body.reqId || '').trim()
      const qty = Number(body.qty)
      const who = String(body.who || '').trim() || (body.anonymous ? 'Anonymous contributor' : '')
      const phone = String(body.phone || '').trim()
      const email = String(body.email || '').trim()
      if (!reqId || !Number.isFinite(qty) || qty <= 0 || !who || (!phone && !email)) {
        return sendJson(res, 400, { error: 'Missing required pledge details' })
      }
      const delivery = String(body.delivery || 'Drop-off at the centre')

      const sb = getSupabaseAdmin()
      if (sb) {
        const [{ data: reqRow }, { data: evRow }] = await Promise.all([
          sb.from('food_requirements').select('*').eq('id', reqId).eq('event_id', eventId).maybeSingle(),
          sb.from('iftar_events').select('*').eq('id', eventId).maybeSingle(),
        ])
        if (reqRow && evRow) {
          if (evRow.status !== 'published') return sendJson(res, 404, { error: 'Open event requirement not found' })
          const { data: inserted, error: insErr } = await sb
            .from('contributions')
            .insert({
              organisation_id: reqRow.organisation_id,
              requirement_id: reqId,
              event_id: eventId,
              kind: 'item',
              contributor_name: who,
              contributor_phone: phone || email,
              contributor_email: email,
              pledged_qty: qty,
              received_qty: 0,
              status: 'submitted',
              source: 'public',
              delivery_preference: delivery,
              is_anonymous: Boolean(body.anonymous),
            })
            .select('id, manage_token')
            .single()
          if (insErr) return sendJson(res, 500, { error: insErr.message })
          try {
            await sb.from('activity_logs').insert({
              organisation_id: reqRow.organisation_id,
              kind: 'pledge',
              action_summary: `New public pledge: ${qty} ${reqRow.unit} of ${reqRow.item} for ${evRow.name}`,
              affected_record_type: 'contribution',
              affected_record_id: inserted.id,
            })
          } catch {
            // Activity log failure should not block pledge response
          }
          const { data: org } = await sb.from('organisations').select('name, email').eq('id', reqRow.organisation_id).maybeSingle()
          const appUrl = getRequestOrigin(req)
          const eventUrl = `${appUrl.replace(/\/+$/, '')}/e/${encodeURIComponent(eventId)}`
          void isOrgPrefEnabled(reqRow.organisation_id, 'pledge').then(async (allowed) => {
            if (!allowed) return
            const recipients = await getOrgNotificationRecipients(reqRow.organisation_id, org?.email)
            return sendPledgeNotificationEmail({
              orgEmail: recipients,
              orgName: org?.name,
              eventName: evRow.name,
              item: reqRow.item,
              qty,
              unit: reqRow.unit,
              donorName: who,
              donorPhone: phone || email,
              delivery,
              source: 'public',
              appUrl,
            })
          })
          if (email) {
            void sendDonorThankYouEmail({
              toEmail: email,
              donorName: who,
              orgName: org?.name,
              eventName: evRow.name,
              kind: 'item',
              summary: `${qty} ${reqRow.unit} of ${reqRow.item} (${delivery})`,
              appUrl: eventUrl,
            })
          }
          void sendPushToOrg(reqRow.organisation_id, {
            prefKey: 'pledge',
            title: `New food pledge · ${evRow.name}`,
            body: `${qty} ${reqRow.unit} of ${reqRow.item} pledged`,
            url: '/app/contributions',
            tag: `pledge-${inserted.id}`,
          })
          return sendJson(res, 201, { id: inserted.id, manageToken: inserted.manage_token })
        }
      }

      const result = withTx(() => {
        const reqRow = db.prepare('SELECT * FROM food_requirements WHERE id = ? AND event_id = ?').get(reqId, eventId)
        const evRow = db.prepare('SELECT * FROM iftar_events WHERE id = ?').get(eventId)
        if (!reqRow || !evRow || evRow.status !== 'published') return null
        const newId = 'c' + newToken(4)
        db.prepare(
          `INSERT INTO contributions (id, org_id, req_id, event_id, who, phone, qty, received, status, source, created, note, delivery, anonymous)
           VALUES (?, ?, ?, ?, ?, ?, ?, 0, 'submitted', 'public', ?, '', ?, ?)`,
        ).run(newId, reqRow.org_id, reqId, eventId, who, phone || email, qty, TODAY, delivery, body.anonymous ? 1 : 0)
        appendActivity(reqRow.org_id, `New public pledge: ${qty} ${reqRow.unit} of ${reqRow.item} for ${evRow.name}`, 'pledge')
        return { id: newId, orgId: reqRow.org_id, eventName: evRow.name, item: reqRow.item, unit: reqRow.unit, delivery }
      })
      if (!result) return sendJson(res, 404, { error: 'Open event requirement not found' })
      const org = db.prepare('SELECT name, email FROM organisations WHERE id = ?').get(result.orgId)
      const appUrl = getRequestOrigin(req)
      const eventUrl = `${appUrl.replace(/\/+$/, '')}/e/${encodeURIComponent(eventId)}`
      void isOrgPrefEnabled(result.orgId, 'pledge').then(async (allowed) => {
        if (!allowed) return
        const recipients = await getOrgNotificationRecipients(result.orgId, org?.email)
        return sendPledgeNotificationEmail({
          orgEmail: recipients,
          orgName: org?.name,
          eventName: result.eventName,
          item: result.item,
          qty,
          unit: result.unit,
          donorName: who,
          donorPhone: phone || email,
          delivery: result.delivery,
          source: 'public',
          appUrl,
        })
      })
      if (email) {
        void sendDonorThankYouEmail({
          toEmail: email,
          donorName: who,
          orgName: org?.name,
          eventName: result.eventName,
          kind: 'item',
          summary: `${qty} ${result.unit} of ${result.item} (${result.delivery})`,
          appUrl: eventUrl,
        })
      }
      return sendJson(res, 201, { id: result.id })
    }

    if ((m = pathname.match(/^\/api\/public\/events\/([^/]+)\/volunteer$/)) && method === 'POST') {
      if (!allowRequest(ip, 'public_write', 30, 60_000)) return sendJson(res, 429, { error: 'Too many requests' })
      const eventId = decodeURIComponent(m[1])
      const body = await readJson(req)
      const name = String(body.name || '').trim()
      const phone = String(body.phone || '').trim()
      const roleIds = Array.isArray(body.roleIds) ? body.roleIds : []
      if (!name || !phone || !roleIds.length) return sendJson(res, 400, { error: 'Name, phone and at least one shift are required' })
      const volunteerEmail = String(body.email || '').trim()

      const sb = getSupabaseAdmin()
      if (sb) {
        const { data: evRow } = await sb.from('iftar_events').select('*').eq('id', eventId).maybeSingle()
        if (evRow) {
          if (evRow.status !== 'published') return sendJson(res, 404, { error: 'Open event not found' })
          const { data: validRoles } = await sb
            .from('volunteer_roles')
            .select('id, name, organisation_id')
            .eq('event_id', eventId)
            .in('id', roleIds)
          if (!validRoles || !validRoles.length) return sendJson(res, 404, { error: 'Volunteer role not found' })
          const availability = Array.isArray(body.availability) && body.availability.length ? body.availability : ['Any evening']
          const { error: sigErr } = await sb.from('volunteer_signups').insert(
            validRoles.map((vr) => ({
              organisation_id: vr.organisation_id,
              role_id: vr.id,
              volunteer_name: name,
              volunteer_phone: phone,
              volunteer_email: volunteerEmail,
              availability,
              status: 'submitted',
            })),
          )
          if (sigErr) return sendJson(res, 500, { error: sigErr.message })
          try {
            await sb.from('activity_logs').insert({
              organisation_id: evRow.organisation_id,
              kind: 'volunteer',
              action_summary: `${name} registered interest in volunteering`,
              affected_record_type: 'volunteer_signup',
            })
          } catch {
            // Activity log failure should not block signup response
          }
          const { data: org } = await sb.from('organisations').select('name, email').eq('id', evRow.organisation_id).maybeSingle()
          void isOrgPrefEnabled(evRow.organisation_id, 'volunteer').then(async (orgAllowed) => {
            const recipients = orgAllowed ? await getOrgNotificationRecipients(evRow.organisation_id, org?.email) : []
            if (!orgAllowed && !volunteerEmail) return
            return sendVolunteerNotificationEmail({
              orgEmail: recipients,
              orgName: org?.name,
              volunteerName: name,
              volunteerPhone: phone,
              volunteerEmail,
              roleNames: validRoles.map((vr) => vr.name),
              appUrl: getRequestOrigin(req),
            })
          })
          void sendPushToOrg(evRow.organisation_id, {
            prefKey: 'volunteer',
            title: 'New volunteer sign-up',
            body: `${name} applied for ${validRoles.map((vr) => vr.name).join(', ')}`,
            url: '/app/volunteers',
            tag: `volunteer-${eventId}`,
          })
          return sendJson(res, 201, { ok: true })
        }
      }

      const evRow = db.prepare('SELECT * FROM iftar_events WHERE id = ?').get(eventId)
      if (!evRow || evRow.status !== 'published') return sendJson(res, 404, { error: 'Open event not found' })

      withTx(() => {
        let vol = db.prepare('SELECT id FROM volunteers WHERE org_id = ? AND phone = ?').get(evRow.org_id, phone)
        if (!vol) {
          const vid = 'u' + newToken(4)
          db.prepare(
            `INSERT INTO volunteers (id, org_id, name, phone, email, area, availability_json, prefs_json, joined)
             VALUES (?, ?, ?, ?, ?, 'Lagos', ?, '[]', ?)`,
          ).run(vid, evRow.org_id, name, phone, volunteerEmail, JSON.stringify(body.availability || ['Any evening']), TODAY)
          vol = { id: vid }
        }
        const insSig = db.prepare(`INSERT INTO volunteer_signups (id, org_id, role_id, volunteer_id, status) VALUES (?, ?, ?, ?, 'submitted')`)
        for (const roleId of roleIds) insSig.run('s' + newToken(4), evRow.org_id, roleId, vol.id)
        appendActivity(evRow.org_id, `${name} registered interest in volunteering`, 'volunteer')
      })
      const org = db.prepare('SELECT name, email FROM organisations WHERE id = ?').get(evRow.org_id)
      const roleNames = roleIds
        .map((rid) => db.prepare('SELECT name FROM volunteer_roles WHERE id = ?').get(rid)?.name)
        .filter(Boolean)
      void isOrgPrefEnabled(evRow.org_id, 'volunteer').then(async (orgAllowed) => {
        const recipients = orgAllowed ? await getOrgNotificationRecipients(evRow.org_id, org?.email) : []
        if (!orgAllowed && !volunteerEmail) return
        return sendVolunteerNotificationEmail({
          orgEmail: recipients,
          orgName: org?.name,
          volunteerName: name,
          volunteerPhone: phone,
          volunteerEmail,
          roleNames,
          appUrl: getRequestOrigin(req),
        })
      })
      return sendJson(res, 201, { ok: true })
    }

    if ((m = pathname.match(/^\/api\/public\/events\/([^/]+)\/report$/)) && method === 'POST') {
      if (!allowRequest(ip, 'public_report', 15, 60_000)) return sendJson(res, 429, { error: 'Too many requests' })
      const eventId = decodeURIComponent(m[1])
      const body = await readJson(req)
      const reason = String(body.reason || '').trim()
      if (!reason) return sendJson(res, 400, { error: 'Reason is required' })
      const detail = String(body.detail || '').trim()
      db.prepare('INSERT INTO page_reports (id, event_id, reason, detail) VALUES (?, ?, ?, ?)').run(
        'rep_' + newToken(6),
        eventId,
        reason,
        detail,
      )
      void sendPushToAdmins({
        title: 'Public page reported',
        body: `Reason: ${reason}${detail ? ` — ${detail}` : ''}`,
        url: '/admin',
        tag: `report-${eventId}`,
      })
      return sendJson(res, 201, { ok: true })
    }

    if ((m = pathname.match(/^\/api\/public\/pledges\/([^/]+)$/)) && (method === 'GET' || method === 'PATCH')) {
      const token = decodeURIComponent(m[1])
      const sb = getSupabaseAdmin()
      if (sb) {
        const { data: row } = await sb
          .from('contributions')
          .select('id, event_id, requirement_id, pledged_qty, received_qty, status, organisations(name), iftar_events(name), food_requirements(item, unit)')
          .or(`manage_token.eq.${token},id.eq.${token}`)
          .maybeSingle()
        if (row) {
          if (method === 'GET') {
            return sendJson(res, 200, {
              id: row.id,
              eventId: row.event_id,
              eventName: row.iftar_events?.name || 'Iftar event',
              orgName: row.organisations?.name || 'Organiser',
              item: row.food_requirements?.item || 'Food item',
              unit: row.food_requirements?.unit || 'units',
              qty: Number(row.pledged_qty || 0),
              received: Number(row.received_qty || 0),
              status: row.status,
            })
          }
          const body = await readJson(req)
          const mode = String(body.mode || '')
          const note = String(body.note || '').trim()
          if (!['change', 'postpone', 'withdraw'].includes(mode)) return sendJson(res, 400, { error: 'Invalid action' })
          const nextStatus = mode === 'withdraw' ? 'withdrawn' : 'changed'
          const { error: updErr } = await sb
            .from('contributions')
            .update({ status: nextStatus, notes: `Contributor asked to ${mode}. ${note}`.trim() })
            .eq('id', row.id)
          if (updErr) return sendJson(res, 500, { error: updErr.message })
          return sendJson(res, 200, { ok: true, status: nextStatus })
        }
      }

      const row = db
        .prepare(
          `SELECT c.*, e.name AS event_name, o.name AS org_name, r.item, r.unit
           FROM contributions c
           JOIN iftar_events e ON e.id = c.event_id
           JOIN organisations o ON o.id = c.org_id
           JOIN food_requirements r ON r.id = c.req_id
           WHERE c.id = ?`,
        )
        .get(token)
      if (!row) return sendJson(res, 404, { error: 'Pledge not found' })
      if (method === 'GET') {
        return sendJson(res, 200, {
          id: row.id,
          eventId: row.event_id,
          eventName: row.event_name || 'Iftar event',
          orgName: row.org_name || 'Organiser',
          item: row.item || 'Food item',
          unit: row.unit || 'units',
          qty: Number(row.qty || 0),
          received: Number(row.received || 0),
          status: row.status,
        })
      }
      const body = await readJson(req)
      const mode = String(body.mode || '')
      const note = String(body.note || '').trim()
      if (!['change', 'postpone', 'withdraw'].includes(mode)) return sendJson(res, 400, { error: 'Invalid action' })
      const nextStatus = mode === 'withdraw' ? 'withdrawn' : 'changed'
      db.prepare('UPDATE contributions SET status = ?, note = ? WHERE id = ?').run(
        nextStatus,
        `Contributor asked to ${mode}. ${note}`.trim(),
        row.id,
      )
      return sendJson(res, 200, { ok: true, status: nextStatus })
    }

    // ---------------- Platform Admin APIs ----------------
    if (pathname.startsWith('/api/admin/')) {
      if (!(await isPlatformAdmin(req))) {
        return sendJson(res, 403, { error: 'Admin access required' })
      }

      if (pathname === '/api/admin/overview' && method === 'GET') {
        const sb = getSupabaseAdmin()
        if (sb) {
          const [{ data: sbOrgs, error: orgErr }, { data: sbEvents, error: evErr }, { data: sbContribs }] = await Promise.all([
            sb.from('organisations').select('*').order('created_at', { ascending: false }),
            sb.from('iftar_events').select('id, organisation_id, name, event_date, status, venue, expected_guests').order('event_date', { ascending: false }),
            sb.from('contributions').select('organisation_id'),
          ])
          if (orgErr) return sendJson(res, 500, { error: orgErr.message, hint: orgErr.hint || undefined })
          if (evErr) return sendJson(res, 500, { error: evErr.message, hint: evErr.hint || undefined })

          const orgMap = new Map()
          const eventCountByOrg = new Map()
          const pledgeCountByOrg = new Map()

          for (const ev of sbEvents || []) {
            eventCountByOrg.set(ev.organisation_id, (eventCountByOrg.get(ev.organisation_id) || 0) + 1)
          }
          for (const c of sbContribs || []) {
            pledgeCountByOrg.set(c.organisation_id, (pledgeCountByOrg.get(c.organisation_id) || 0) + 1)
          }

          const organisations = await Promise.all(
            (sbOrgs || []).map(async (o) => {
              orgMap.set(o.id, o)
              const bankRaw = o.bank_details && typeof o.bank_details === 'object' ? structuredClone(o.bank_details) : {}
              const proofDoc = bankRaw?.verificationProof?.proofDoc
              if (typeof proofDoc === 'string' && proofDoc.startsWith('storage://verification-docs/')) {
                const objPath = proofDoc.slice('storage://verification-docs/'.length)
                const { data: signed } = await sb.storage.from('verification-docs').createSignedUrl(objPath, 3600).catch(() => ({ data: null }))
                if (signed?.signedUrl) {
                  bankRaw.verificationProof.proofDoc = signed.signedUrl
                }
              }
              return {
                id: o.id,
                name: o.name,
                slug: o.slug,
                address: o.address || '',
                city: o.city || '',
                country: o.country || '',
                phone: o.phone || '',
                email: o.email,
                verification: o.verification_status || 'in_review',
                bank: bankRaw,
                eventCount: eventCountByOrg.get(o.id) || 0,
                pledgeCount: pledgeCountByOrg.get(o.id) || 0,
                createdAt: o.created_at,
              }
            }),
          )

          const evMap = new Map()
          const events = (sbEvents || []).map((e) => {
            const ownerOrg = orgMap.get(e.organisation_id)
            const mapped = {
              id: e.id,
              name: e.name,
              date: e.event_date,
              status: e.status,
              venue: e.venue,
              expected: e.expected_guests,
              org_name: ownerOrg?.name || null,
              org_verification: ownerOrg?.verification_status || null,
            }
            evMap.set(e.id, mapped)
            return mapped
          })

          const rawReports = db
            .prepare(
              `SELECT r.id, r.event_id, r.reason, r.detail, r.created_at, e.org_id AS local_org_id
               FROM page_reports r
               LEFT JOIN iftar_events e ON e.id = r.event_id
               WHERE COALESCE(e.org_id, '') != ?
               ORDER BY r.created_at DESC`,
            )
            .all(DEMO_ORG_ID)

          const reports = rawReports.map((r) => {
            const sbEv = evMap.get(r.event_id)
            return {
              id: r.id,
              event_id: r.event_id,
              reason: r.reason,
              detail: r.detail,
              created_at: r.created_at,
              event_name: sbEv?.name || null,
              event_status: sbEv?.status || null,
              org_name: sbEv?.org_name || null,
            }
          })

          const stats = {
            pendingReview: organisations.filter((o) => o.verification === 'in_review').length,
            verifiedOrgs: organisations.filter((o) => o.verification === 'verified').length,
            publishedEvents: events.filter((e) => e.status === 'published').length,
            openReports: reports.length,
          }

          return sendJson(res, 200, {
            stats,
            organisations,
            reports,
            events,
            dataSource: 'supabase',
            adminProtected: Boolean(process.env.ADMIN_EMAILS || process.env.ADMIN_ACCESS_KEY),
          })
        }

        const orgRows = db.prepare('SELECT * FROM organisations WHERE id != ? ORDER BY created_at DESC').all(DEMO_ORG_ID)
        const organisations = orgRows.map((o) => {
          const evCount = db.prepare('SELECT COUNT(*) AS count FROM iftar_events WHERE org_id = ?').get(o.id)?.count || 0
          const pledgeCount = db.prepare('SELECT COUNT(*) AS count FROM contributions WHERE org_id = ?').get(o.id)?.count || 0
          let bank = {}
          try {
            bank = JSON.parse(o.bank_json || '{}')
          } catch {
            bank = {}
          }
          return {
            id: o.id,
            name: o.name,
            slug: o.slug,
            address: o.address,
            city: o.city,
            country: o.country,
            phone: o.phone,
            email: o.email,
            verification: o.verification,
            bank,
            eventCount: evCount,
            pledgeCount: pledgeCount,
            createdAt: o.created_at,
          }
        })

        const reports = db
          .prepare(
            `SELECT r.id, r.event_id, r.reason, r.detail, r.created_at, e.name AS event_name, e.status AS event_status, o.name AS org_name
             FROM page_reports r
             LEFT JOIN iftar_events e ON e.id = r.event_id
             LEFT JOIN organisations o ON o.id = e.org_id
             WHERE COALESCE(e.org_id, '') != ?
             ORDER BY r.created_at DESC`,
          )
          .all(DEMO_ORG_ID)

        const events = db
          .prepare(
            `SELECT e.id, e.name, e.date, e.status, e.venue, e.expected, o.name AS org_name, o.verification AS org_verification
             FROM iftar_events e
             LEFT JOIN organisations o ON o.id = e.org_id
             WHERE e.org_id != ?
             ORDER BY e.date DESC`,
          )
          .all(DEMO_ORG_ID)

        const stats = {
          pendingReview: organisations.filter((o) => o.verification === 'in_review').length,
          verifiedOrgs: organisations.filter((o) => o.verification === 'verified').length,
          publishedEvents: events.filter((e) => e.status === 'published').length,
          openReports: reports.length,
        }

        return sendJson(res, 200, {
          stats,
          organisations,
          reports,
          events,
          dataSource: 'sqlite',
          adminProtected: Boolean(process.env.ADMIN_EMAILS || process.env.ADMIN_ACCESS_KEY),
        })
      }

      if ((m = pathname.match(/^\/api\/admin\/organisations\/([^/]+)\/verification$/)) && method === 'POST') {
        const targetOrgId = decodeURIComponent(m[1])
        const b = await readJson(req)
        const nextStatus = String(b.status || '')
        if (!['verified', 'unverified', 'in_review'].includes(nextStatus)) {
          return sendJson(res, 400, { error: 'Status must be verified, unverified, or in_review' })
        }
        const reason = String(b.reason || '').trim()
        const sb = getSupabaseAdmin()

        if (sb) {
          const { data: cur, error: fetchErr } = await sb
            .from('organisations')
            .select('id, name, email, city, bank_details')
            .eq('id', targetOrgId)
            .maybeSingle()
          if (fetchErr) throw fetchErr
          if (!cur) return sendJson(res, 404, { error: 'Organisation not found' })

          const { error: updErr } = await sb
            .from('organisations')
            .update({ verification_status: nextStatus })
            .eq('id', targetOrgId)
          if (updErr) return sendJson(res, 500, { error: updErr.message || 'Could not update verification status' })

          let emailSent = false
          if (nextStatus === 'verified' || nextStatus === 'unverified') {
            const recipients = await getOrgNotificationRecipients(targetOrgId, cur.email)
            const emailRes = await sendVerificationDecisionEmail({
              toEmail: recipients,
              orgName: cur.name,
              decision: nextStatus,
              reason,
              appUrl: String(b.appUrl || getRequestOrigin(req)),
            })
            emailSent = emailRes.sent
            void sendPushToOrg(targetOrgId, {
              title: nextStatus === 'verified' ? 'Organisation verified' : 'Verification needs update',
              body: nextStatus === 'verified' ? `${cur.name} is now listed in Seeking support.` : reason || 'Please review your verification details in Settings.',
              url: '/app/settings?tab=verify',
              tag: `verify-${targetOrgId}`,
            })
            if (nextStatus === 'verified') {
              const { data: pubEv } = await sb
                .from('iftar_events')
                .select('id, name, venue, event_date')
                .eq('organisation_id', targetOrgId)
                .eq('status', 'published')
                .order('event_date', { ascending: true })
                .limit(1)
                .maybeSingle()
              const city = String(cur.city || cur.bank_details?.verificationProof?.state || '').trim()
              const where = [pubEv?.venue, city].filter(Boolean).join(', ')
              void sendPushToCommunity({
                title: `🌙 New Iftar Approved${city ? ` in ${city}` : ''}!`,
                body: `${cur.name} is live! Tap to donate for the reward — or come feed your belly${where ? ` at ${where}` : ''} 🍽️`,
                url: pubEv?.id ? `/e/${pubEv.id}` : '/explore',
                tag: `approved-iftar-${targetOrgId}`,
              })
            }
          }
          return sendJson(res, 200, { ok: true, id: targetOrgId, verification: nextStatus, emailSent })
        }

        const cur = db.prepare('SELECT id, name, email, city, bank_json FROM organisations WHERE id = ?').get(targetOrgId)
        if (!cur) return sendJson(res, 404, { error: 'Organisation not found' })

        db.prepare('UPDATE organisations SET verification = ? WHERE id = ?').run(nextStatus, targetOrgId)
        appendActivity(
          targetOrgId,
          nextStatus === 'verified'
            ? 'Organisation verified by IftarLink platform review'
            : nextStatus === 'unverified'
              ? `Verification update requested${reason ? `: ${reason}` : ''}`
              : 'Verification status moved back to In Review',
          'team',
        )

        let emailSent = false
        if (nextStatus === 'verified' || nextStatus === 'unverified') {
          const recipients = await getOrgNotificationRecipients(targetOrgId, cur.email)
          const emailRes = await sendVerificationDecisionEmail({
            toEmail: recipients,
            orgName: cur.name,
            decision: nextStatus,
            reason,
            appUrl: String(b.appUrl || getRequestOrigin(req)),
          })
          emailSent = emailRes.sent
          if (nextStatus === 'verified') {
            const pubEv = db
              .prepare("SELECT id, name, venue, date FROM iftar_events WHERE org_id = ? AND status = 'published' ORDER BY date ASC LIMIT 1")
              .get(targetOrgId)
            const city = String(cur.city || '').trim()
            const where = [pubEv?.venue, city].filter(Boolean).join(', ')
            void sendPushToCommunity({
              title: `🌙 New Iftar Approved${city ? ` in ${city}` : ''}!`,
              body: `${cur.name} is live! Tap to donate for the reward — or come feed your belly${where ? ` at ${where}` : ''} 🍽️`,
              url: pubEv?.id ? `/e/${pubEv.id}` : '/explore',
              tag: `approved-iftar-${targetOrgId}`,
            })
          }
        }

        return sendJson(res, 200, { ok: true, id: targetOrgId, verification: nextStatus, emailSent })
      }

      if ((m = pathname.match(/^\/api\/admin\/events\/([^/]+)\/unpublish$/)) && method === 'POST') {
        const eventId = decodeURIComponent(m[1])
        const sb = getSupabaseAdmin()
        if (sb) {
          const { data: updated, error: updErr } = await sb
            .from('iftar_events')
            .update({ status: 'draft' })
            .eq('id', eventId)
            .select('id')
            .maybeSingle()
          if (updErr) throw updErr
          if (!updated) return sendJson(res, 404, { error: 'Event not found' })
          return sendJson(res, 200, { ok: true, id: eventId })
        }

        const cur = db.prepare('SELECT id, org_id, name FROM iftar_events WHERE id = ?').get(eventId)
        if (!cur) return sendJson(res, 404, { error: 'Event not found' })
        db.prepare(`UPDATE iftar_events SET status = 'draft' WHERE id = ?`).run(eventId)
        appendActivity(cur.org_id, `Event “${cur.name}” unpublished by platform moderation`, 'event')
        return sendJson(res, 200, { ok: true, id: eventId })
      }

      if ((m = pathname.match(/^\/api\/admin\/reports\/([^/]+)$/)) && method === 'DELETE') {
        const reportId = decodeURIComponent(m[1])
        const resDel = db.prepare('DELETE FROM page_reports WHERE id = ?').run(reportId)
        if (!resDel.changes) return sendJson(res, 404, { error: 'Report not found' })
        return sendJson(res, 200, { ok: true })
      }

      return sendJson(res, 404, { error: 'Admin endpoint not found' })
    }

    const sbEmailHandler = method === 'POST' ? SUPABASE_EMAIL_HANDLERS[pathname] : undefined
    if (sbEmailHandler && isSupabaseAdminConfigured() && String(req.headers.authorization || '').startsWith('Bearer ') && !getSession(req)) {
      return await runVercelHandler(sbEmailHandler, req, res)
    }

    // ---------------- Workspace APIs ----------------
    const session = getSession(req)
    if (STRICT_AUTH && !session) {
      return sendJson(res, 401, { error: 'Authentication required' })
    }
    const orgId = session?.org_id || getDefaultOrgId()
    if (!orgId) {
      return sendJson(res, 400, { error: 'No local workspace organisation configured yet' })
    }

    if (pathname === '/api/workspace' && method === 'GET') {
      if (!checkPermission(req, 'Programmes & events', 'view')) return sendJson(res, 403, { error: 'Forbidden' })
      const state = getWorkspaceState(orgId)
      return sendJson(res, 200, state)
    }

    if (pathname === '/api/export' && method === 'GET') {
      if (!checkPermission(req, 'Organisation settings', 'manage')) return sendJson(res, 403, { error: 'Forbidden' })
      // PRD Section 21.3 safeguard: data export is never paywalled
      const state = getWorkspaceState(orgId)
      return sendJson(res, 200, { exportedAt: new Date().toISOString(), ...state })
    }

    if (pathname === '/api/org' && method === 'PATCH') {
      if (!checkPermission(req, 'Organisation settings', 'manage')) return sendJson(res, 403, { error: 'Forbidden' })
      const body = await readJson(req)
      const current = db.prepare('SELECT * FROM organisations WHERE id = ?').get(orgId)
      if (!current) return sendJson(res, 404, { error: 'Organisation not found' })
      let nextBank = {}
      try {
        nextBank = JSON.parse(current.bank_json || '{}')
      } catch {
        nextBank = {}
      }
      if (body.bank && typeof body.bank === 'object') nextBank = { ...nextBank, ...body.bank }
      if (body.logoUrl !== undefined) nextBank.logoUrl = body.logoUrl
      if (body.flyerUrl !== undefined) nextBank.flyerUrl = body.flyerUrl
      if (body.eventFlyers && typeof body.eventFlyers === 'object') {
        nextBank.eventFlyers = { ...(nextBank.eventFlyers || {}), ...body.eventFlyers }
      }
      if (body.eventFunding && typeof body.eventFunding === 'object') {
        const mergedFunding = { ...(nextBank.eventFunding || {}), ...body.eventFunding }
        for (const [k, v] of Object.entries(mergedFunding)) {
          if (!v || !(Number(v.target) > 0)) delete mergedFunding[k]
        }
        nextBank.eventFunding = mergedFunding
      }
      if (body.programmeFunding && typeof body.programmeFunding === 'object') {
        const mergedProg = { ...(nextBank.programmeFunding || {}), ...body.programmeFunding }
        for (const [k, v] of Object.entries(mergedProg)) {
          if (!v || !(Number(v.target) > 0)) delete mergedProg[k]
        }
        nextBank.programmeFunding = mergedProg
      }
      if (body.verificationProof && typeof body.verificationProof === 'object') {
        nextBank.verificationProof = body.verificationProof
      }
      const nextVerification = body.verification === 'in_review' ? 'in_review' : current.verification
      db.prepare(
        `UPDATE organisations
         SET name = ?, address = ?, city = ?, country = ?, phone = ?, email = ?, timezone = ?, currency = ?, locale = ?,
             plan_json = ?, bank_json = ?, verification = ?
         WHERE id = ?`,
      ).run(
        body.name ?? current.name,
        body.address ?? current.address,
        body.city ?? current.city,
        body.country ?? current.country,
        body.phone ?? current.phone,
        body.email ?? current.email,
        body.timezone ?? current.timezone,
        body.currency ?? current.currency,
        body.locale ?? current.locale,
        body.plan ? JSON.stringify(body.plan) : current.plan_json,
        JSON.stringify(nextBank),
        nextVerification,
        orgId,
      )
      appendActivity(orgId, 'Organisation profile updated', 'team')
      return sendJson(res, 200, { ok: true })
    }

    if (pathname === '/api/verification-endorsement' && method === 'POST') {
      if (!checkPermission(req, 'Organisation settings', 'manage')) return sendJson(res, 403, { error: 'Forbidden' })
      const b = await readJson(req)
      const emailRes = await sendLeadershipEndorsementEmail({
        toEmail: b.treasurerEmail,
        toName: b.treasurerName,
        orgName: b.orgName,
        imamName: b.imamName,
        imamPhone: b.imamPhone,
        regRef: b.regRef,
        bankSummary: b.bankSummary,
        appUrl: b.appUrl || getRequestOrigin(req),
      })
      return sendJson(res, 200, { ok: true, emailSent: emailRes.sent })
    }

    if (pathname === '/api/programmes' && method === 'POST') {
      if (!checkPermission(req, 'Programmes & events', 'manage')) return sendJson(res, 403, { error: 'Forbidden' })
      const b = await readJson(req)
      const id = b.id || 'p' + newToken(3)
      db.prepare(
        `INSERT INTO ramadan_programmes (id, org_id, name, season, start_date, end_date, status, notes) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      ).run(id, orgId, b.name, b.season || '1448 AH', b.start, b.end, b.status || 'active', b.notes || '')
      appendActivity(orgId, `Programme created: ${b.name}`, 'event')
      return sendJson(res, 201, { id })
    }

    if ((m = pathname.match(/^\/api\/programmes\/([^/]+)$/)) && method === 'PATCH') {
      if (!checkPermission(req, 'Programmes & events', 'manage')) return sendJson(res, 403, { error: 'Forbidden' })
      const id = decodeURIComponent(m[1])
      const b = await readJson(req)
      const cur = db.prepare('SELECT * FROM ramadan_programmes WHERE id = ? AND org_id = ?').get(id, orgId)
      if (!cur) return sendJson(res, 404, { error: 'Not found' })
      db.prepare(
        `UPDATE ramadan_programmes SET name = ?, season = ?, start_date = ?, end_date = ?, status = ?, notes = ? WHERE id = ? AND org_id = ?`,
      ).run(b.name ?? cur.name, b.season ?? cur.season, b.start ?? cur.start_date, b.end ?? cur.end_date, b.status ?? cur.status, b.notes ?? cur.notes, id, orgId)
      appendActivity(orgId, `Programme updated: ${b.name ?? cur.name}`, 'event')
      return sendJson(res, 200, { ok: true })
    }

    if (pathname === '/api/events' && method === 'POST') {
      if (!checkPermission(req, 'Programmes & events', 'manage')) return sendJson(res, 403, { error: 'Forbidden' })
      const b = await readJson(req)
      const e = b.event || b
      const id = e.id || 'e' + newToken(4)
      withTx(() => {
        db.prepare(
          `INSERT INTO iftar_events (id, org_id, programme_id, name, day, date, time, venue, expected, status, deadline, contact, notes, pattern)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        ).run(id, orgId, e.programmeId, e.name, e.day ?? 1, e.date, e.time, e.venue, e.expected ?? 100, e.status || 'draft', e.deadline || '', e.contact || '', e.notes || '', e.pattern || 'custom')
        if (b.copyFrom && b.copyReqs) {
          const reqs = db.prepare('SELECT * FROM food_requirements WHERE event_id = ? AND org_id = ?').all(b.copyFrom, orgId)
          const ins = db.prepare('INSERT INTO food_requirements (id, org_id, event_id, item, category, required, unit, notes) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
          for (const r of reqs) ins.run('r' + newToken(4), orgId, id, r.item, r.category, r.required, r.unit, r.notes)
        }
        if (b.copyFrom && b.copyRoles) {
          const roles = db.prepare('SELECT * FROM volunteer_roles WHERE event_id = ? AND org_id = ?').all(b.copyFrom, orgId)
          const ins = db.prepare('INSERT INTO volunteer_roles (id, org_id, event_id, name, desc, shift, needed, location) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
          for (const vr of roles) ins.run('v' + newToken(4), orgId, id, vr.name, vr.desc, vr.shift, vr.needed, vr.location)
        }
        appendActivity(orgId, `Event created: ${e.name}`, 'event')
      })
      return sendJson(res, 201, { id })
    }

    if ((m = pathname.match(/^\/api\/events\/([^/]+)$/)) && method === 'PATCH') {
      if (!checkPermission(req, 'Programmes & events', 'manage')) return sendJson(res, 403, { error: 'Forbidden' })
      const id = decodeURIComponent(m[1])
      const b = await readJson(req)
      const cur = db.prepare('SELECT * FROM iftar_events WHERE id = ? AND org_id = ?').get(id, orgId)
      if (!cur) return sendJson(res, 404, { error: 'Not found' })
      db.prepare(
        `UPDATE iftar_events SET name = ?, day = ?, date = ?, time = ?, venue = ?, expected = ?, status = ?, deadline = ?, contact = ?, notes = ?, pattern = ? WHERE id = ? AND org_id = ?`,
      ).run(b.name ?? cur.name, b.day ?? cur.day, b.date ?? cur.date, b.time ?? cur.time, b.venue ?? cur.venue, b.expected ?? cur.expected, b.status ?? cur.status, b.deadline ?? cur.deadline, b.contact ?? cur.contact, b.notes ?? cur.notes, b.pattern ?? cur.pattern, id, orgId)
      appendActivity(orgId, `${cur.name} updated`, 'event')
      return sendJson(res, 200, { ok: true })
    }

    if (pathname === '/api/requirements' && method === 'POST') {
      if (!checkPermission(req, 'Programmes & events', 'manage')) return sendJson(res, 403, { error: 'Forbidden' })
      const b = await readJson(req)
      const reqQty = Number(b.required)
      if (!b.eventId || !String(b.item || '').trim() || !String(b.unit || '').trim() || !Number.isFinite(reqQty) || reqQty <= 0) {
        return sendJson(res, 400, { error: 'Valid item, unit and positive quantity are required' })
      }
      const id = b.id || 'r' + newToken(4)
      db.prepare('INSERT INTO food_requirements (id, org_id, event_id, item, category, required, unit, notes) VALUES (?, ?, ?, ?, ?, ?, ?, ?)').run(
        id,
        orgId,
        b.eventId,
        String(b.item).trim(),
        b.category || 'Staples',
        reqQty,
        String(b.unit).trim(),
        b.notes || '',
      )
      appendActivity(orgId, `Added requirement: ${reqQty} ${b.unit} of ${b.item}`, 'event')
      return sendJson(res, 201, { id })
    }

    if ((m = pathname.match(/^\/api\/requirements\/([^/]+)$/)) && method === 'PATCH') {
      if (!checkPermission(req, 'Programmes & events', 'manage')) return sendJson(res, 403, { error: 'Forbidden' })
      const id = decodeURIComponent(m[1])
      const b = await readJson(req)
      const cur = db.prepare('SELECT * FROM food_requirements WHERE id = ? AND org_id = ?').get(id, orgId)
      if (!cur) return sendJson(res, 404, { error: 'Not found' })
      db.prepare('UPDATE food_requirements SET item = ?, category = ?, required = ?, unit = ?, notes = ? WHERE id = ? AND org_id = ?').run(
        b.item ?? cur.item,
        b.category ?? cur.category,
        b.required ?? cur.required,
        b.unit ?? cur.unit,
        b.notes ?? cur.notes,
        id,
        orgId,
      )
      appendActivity(orgId, `${cur.item} requirement updated`, 'event')
      return sendJson(res, 200, { ok: true })
    }

    if ((m = pathname.match(/^\/api\/requirements\/([^/]+)$/)) && method === 'DELETE') {
      if (!checkPermission(req, 'Programmes & events', 'manage')) return sendJson(res, 403, { error: 'Forbidden' })
      const id = decodeURIComponent(m[1])
      db.prepare('DELETE FROM food_requirements WHERE id = ? AND org_id = ?').run(id, orgId)
      return sendJson(res, 200, { ok: true })
    }

    if (pathname === '/api/contributions' && method === 'POST') {
      if (!checkPermission(req, 'Contributions', 'manage')) return sendJson(res, 403, { error: 'Forbidden' })
      const b = await readJson(req)
      const qty = Number(b.qty)
      if (!b.reqId || !String(b.who || '').trim() || !Number.isFinite(qty) || qty <= 0) {
        return sendJson(res, 400, { error: 'Contributor name, requirement and positive quantity are required' })
      }
      const id = b.id || 'c' + newToken(4)
      const reqRow = db.prepare('SELECT * FROM food_requirements WHERE id = ? AND org_id = ?').get(b.reqId, orgId)
      if (!reqRow) return sendJson(res, 404, { error: 'Requirement not found' })
      db.prepare(
        `INSERT INTO contributions (id, org_id, req_id, event_id, who, phone, qty, received, status, source, created, note, delivery, anonymous)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      ).run(
        id,
        orgId,
        b.reqId,
        reqRow.event_id,
        String(b.who).trim(),
        b.phone || '',
        qty,
        b.received ?? 0,
        b.autoConfirm ? 'confirmed' : 'submitted',
        b.source || 'organiser',
        TODAY,
        b.note || '',
        b.delivery || 'Drop-off at the centre',
        b.anonymous ? 1 : 0,
      )
      appendActivity(orgId, `New pledge: ${qty} ${reqRow.unit} of ${reqRow.item}`, 'pledge')
      const org = db.prepare('SELECT name, email FROM organisations WHERE id = ?').get(orgId)
      const evRow = db.prepare('SELECT name FROM iftar_events WHERE id = ?').get(reqRow.event_id)
      void isOrgPrefEnabled(orgId, 'pledge').then(async (allowed) => {
        if (!allowed) return
        const recipients = await getOrgNotificationRecipients(orgId, b.orgEmail || org?.email)
        return sendPledgeNotificationEmail({
          orgEmail: recipients,
          orgName: b.orgName || org?.name,
          eventName: b.eventName || evRow?.name || 'Iftar event',
          item: b.item || reqRow.item,
          qty,
          unit: b.unit || reqRow.unit,
          donorName: String(b.who || '').trim() || 'Anonymous contributor',
          donorPhone: b.phone || '',
          delivery: b.delivery || 'Drop-off at the centre',
          source: b.source || 'organiser',
          appUrl: b.appUrl || getRequestOrigin(req),
        })
      })
      return sendJson(res, 201, { id })
    }

    if ((m = pathname.match(/^\/api\/contributions\/([^/]+)$/)) && method === 'PATCH') {
      if (!checkPermission(req, 'Contributions', 'manage')) return sendJson(res, 403, { error: 'Forbidden' })
      const id = decodeURIComponent(m[1])
      const b = await readJson(req)
      const cur = db.prepare('SELECT * FROM contributions WHERE id = ? AND org_id = ?').get(id, orgId)
      if (!cur) return sendJson(res, 404, { error: 'Not found' })
      db.prepare('UPDATE contributions SET qty = ?, received = ?, status = ?, note = ?, delivery = ? WHERE id = ? AND org_id = ?').run(
        b.qty ?? cur.qty,
        b.received ?? cur.received,
        b.status ?? cur.status,
        b.note ?? cur.note,
        b.delivery ?? cur.delivery,
        id,
        orgId,
      )
      if (b.activityText) appendActivity(orgId, b.activityText, 'receipt')
      return sendJson(res, 200, { ok: true })
    }

    if ((m = pathname.match(/^\/api\/contributions\/([^/]+)\/receipt$/)) && method === 'POST') {
      if (!checkPermission(req, 'Contributions', 'manage')) return sendJson(res, 403, { error: 'Forbidden' })
      const id = decodeURIComponent(m[1])
      const b = await readJson(req)
      const qty = Number(b.qty)
      if (!Number.isFinite(qty) || qty <= 0) return sendJson(res, 400, { error: 'Valid positive quantity required' })
      const ok = withTx(() => {
        const cur = db.prepare('SELECT * FROM contributions WHERE id = ? AND org_id = ?').get(id, orgId)
        if (!cur) return false
        const newRec = cur.received + qty
        const newQty = Math.max(cur.qty, newRec)
        const newStatus = cur.status === 'submitted' ? 'confirmed' : cur.status
        db.prepare('UPDATE contributions SET received = ?, qty = ?, status = ? WHERE id = ? AND org_id = ?').run(newRec, newQty, newStatus, id, orgId)
        appendActivity(orgId, `Recorded receipt of ${qty} units for contribution ${id}`, 'receipt')
        return true
      })
      if (!ok) return sendJson(res, 404, { error: 'Not found' })
      return sendJson(res, 200, { ok: true })
    }

    if (pathname === '/api/financials' && method === 'POST') {
      if (!checkPermission(req, 'Financial records', 'manage')) return sendJson(res, 403, { error: 'Forbidden' })
      const b = await readJson(req)
      const amount = Number(b.amount)
      if (!Number.isFinite(amount) || amount <= 0 || !String(b.who || '').trim() || !['bank', 'cash'].includes(b.method)) {
        return sendJson(res, 400, { error: 'Valid positive amount, method (bank/cash) and contributor name are required' })
      }
      const id = b.id || 'f' + newToken(4)
      db.prepare('INSERT INTO financial_records (id, org_id, date, amount, method, status, event_id, who, ref, note) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)').run(
        id,
        orgId,
        b.date || TODAY,
        amount,
        b.method,
        b.status || 'received',
        b.eventId || 'all',
        String(b.who).trim(),
        b.ref || '',
        b.note || '',
      )
      appendActivity(orgId, `Financial record (${b.status || 'received'}): ₦${amount.toLocaleString()}`, 'money')
      const org = db.prepare('SELECT name, email, currency FROM organisations WHERE id = ?').get(orgId)
      void isOrgPrefEnabled(orgId, 'pledge').then(async (allowed) => {
        if (!allowed) return
        const recipients = await getOrgNotificationRecipients(orgId, b.orgEmail || org?.email)
        return sendFinancialNotificationEmail({
          orgEmail: recipients,
          orgName: b.orgName || org?.name,
          amount,
          currency: b.currency || org?.currency || '₦',
          method: b.method,
          status: b.status || 'received',
          donorName: String(b.who).trim(),
          note: b.note || '',
          appUrl: b.appUrl || getRequestOrigin(req),
        })
      })
      return sendJson(res, 201, { id })
    }

    if ((m = pathname.match(/^\/api\/financials\/([^/]+)$/)) && method === 'PATCH') {
      if (!checkPermission(req, 'Financial records', 'manage')) return sendJson(res, 403, { error: 'Forbidden' })
      const id = decodeURIComponent(m[1])
      const b = await readJson(req)
      const cur = db.prepare('SELECT * FROM financial_records WHERE id = ? AND org_id = ?').get(id, orgId)
      if (!cur) return sendJson(res, 404, { error: 'Not found' })
      db.prepare('UPDATE financial_records SET status = ?, ref = ?, note = ? WHERE id = ? AND org_id = ?').run(
        b.status ?? cur.status,
        b.ref ?? cur.ref,
        b.note ?? cur.note,
        id,
        orgId,
      )
      if (b.status === 'received') appendActivity(orgId, 'Expected contribution confirmed as received', 'money')
      return sendJson(res, 200, { ok: true })
    }

    if (pathname === '/api/sponsorships' && method === 'POST') {
      if (!checkPermission(req, 'Sponsorships', 'manage')) return sendJson(res, 403, { error: 'Forbidden' })
      const b = await readJson(req)
      const id = b.id || 's' + newToken(4)
      withTx(() => {
        db.prepare(
          `INSERT INTO sponsorships (id, org_id, sponsor, phone, email, item, unit, category, arrangement, status, changes_json, note)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        ).run(id, orgId, b.sponsor, b.phone || '', b.email || '', b.item, b.unit, b.category, b.arrangement, b.status || 'active', JSON.stringify(b.changes || []), b.note || '')
        const insDel = db.prepare(
          `INSERT INTO contribution_deliveries (id, org_id, sponsorship_id, event_id, qty, actual, status, batch) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        )
        ;(b.entries || []).forEach((en, idx) => {
          insDel.run(`${id}_${en.eventId}_${idx}`, orgId, id, en.eventId, en.qty, en.actual, en.status, en.batch)
        })
        appendActivity(orgId, `New recurring sponsorship: ${b.item} from ${b.sponsor}`, 'pledge')
      })
      return sendJson(res, 201, { id })
    }

    if ((m = pathname.match(/^\/api\/sponsorships\/([^/]+)\/deliveries$/)) && method === 'POST') {
      if (!checkPermission(req, 'Sponsorships', 'manage')) return sendJson(res, 403, { error: 'Forbidden' })
      const spId = decodeURIComponent(m[1])
      const b = await readJson(req)
      const sp = db.prepare('SELECT * FROM sponsorships WHERE id = ? AND org_id = ?').get(spId, orgId)
      if (!sp) return sendJson(res, 404, { error: 'Not found' })
      const rows = db.prepare(`SELECT * FROM contribution_deliveries WHERE sponsorship_id = ? AND batch = ? AND status <> 'cancelled'`).all(spId, b.batch)
      const exp = rows.reduce((a, r) => a + r.qty, 0)
      const status = b.actualTotal === 0 ? 'missed' : b.actualTotal < exp ? 'partial' : 'received'
      let rem = b.actualTotal
      const upd = db.prepare('UPDATE contribution_deliveries SET actual = ?, status = ? WHERE id = ?')
      withTx(() => {
        for (const r of rows) {
          const share = Math.min(r.qty, rem)
          rem = Math.max(0, rem - share)
          upd.run(share, status, r.id)
        }
        if (b.note) {
          const changes = JSON.parse(sp.changes_json)
          changes.push({ date: TODAY, text: b.note })
          db.prepare('UPDATE sponsorships SET changes_json = ? WHERE id = ?').run(JSON.stringify(changes), spId)
        }
        appendActivity(orgId, `Sponsor delivery recorded for ${sp.sponsor}: ${b.actualTotal} ${sp.unit} of ${sp.item}`, 'receipt')
      })
      return sendJson(res, 200, { ok: true })
    }

    if (pathname === '/api/volunteer-roles' && method === 'POST') {
      if (!checkPermission(req, 'Volunteers', 'manage')) return sendJson(res, 403, { error: 'Forbidden' })
      const b = await readJson(req)
      const needed = Number(b.needed)
      if (!b.eventId || !String(b.name || '').trim() || !String(b.shift || '').trim() || !Number.isFinite(needed) || needed < 1) {
        return sendJson(res, 400, { error: 'Valid role name, shift and positive headcount are required' })
      }
      const id = b.id || 'v' + newToken(4)
      db.prepare('INSERT INTO volunteer_roles (id, org_id, event_id, name, desc, shift, needed, location) VALUES (?, ?, ?, ?, ?, ?, ?, ?)').run(
        id,
        orgId,
        b.eventId,
        String(b.name).trim(),
        b.desc || '',
        String(b.shift).trim(),
        needed,
        b.location || '',
      )
      appendActivity(orgId, `Volunteer role published: ${b.name}`, 'volunteer')
      return sendJson(res, 201, { id })
    }

    if (pathname === '/api/volunteers' && method === 'POST') {
      if (!checkPermission(req, 'Volunteers', 'manage')) return sendJson(res, 403, { error: 'Forbidden' })
      const b = await readJson(req)
      const id = b.id || 'u' + newToken(4)
      db.prepare(
        'INSERT INTO volunteers (id, org_id, name, phone, email, area, availability_json, prefs_json, joined) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
      ).run(id, orgId, b.name, b.phone, b.email || '', b.area || 'Lagos', JSON.stringify(b.availability || []), JSON.stringify(b.prefs || []), TODAY)
      appendActivity(orgId, `${b.name} added to the volunteer directory`, 'volunteer')
      return sendJson(res, 201, { id })
    }

    if (pathname === '/api/volunteer-signups' && method === 'POST') {
      const b = await readJson(req)
      withTx(() => {
        let vol = db.prepare('SELECT id FROM volunteers WHERE org_id = ? AND phone = ?').get(orgId, b.phone)
        if (!vol) {
          const vid = 'u' + newToken(4)
          db.prepare(
            `INSERT INTO volunteers (id, org_id, name, phone, email, area, availability_json, prefs_json, joined) VALUES (?, ?, ?, ?, ?, 'Lagos', ?, '[]', ?)`,
          ).run(vid, orgId, b.name, b.phone, b.email || '', JSON.stringify(b.availability || ['Any evening']), TODAY)
          vol = { id: vid }
        }
        const ins = db.prepare(`INSERT INTO volunteer_signups (id, org_id, role_id, volunteer_id, status) VALUES (?, ?, ?, ?, 'submitted')`)
        for (const roleId of b.roleIds || []) ins.run('s' + newToken(4), orgId, roleId, vol.id)
        appendActivity(orgId, `${b.name} registered interest in volunteering`, 'volunteer')
      })
      const org = db.prepare('SELECT name, email FROM organisations WHERE id = ?').get(orgId)
      const roleNames = Array.isArray(b.roleNames) && b.roleNames.length
        ? b.roleNames
        : (b.roleIds || []).map((rid) => db.prepare('SELECT name FROM volunteer_roles WHERE id = ?').get(rid)?.name).filter(Boolean)
      void isOrgPrefEnabled(orgId, 'volunteer').then(async (orgAllowed) => {
        const recipients = orgAllowed ? await getOrgNotificationRecipients(orgId, b.orgEmail || org?.email) : []
        if (!orgAllowed && !b.email) return
        return sendVolunteerNotificationEmail({
          orgEmail: recipients,
          orgName: b.orgName || org?.name,
          volunteerName: b.name || '',
          volunteerPhone: b.phone || '',
          volunteerEmail: b.email || '',
          roleNames,
          appUrl: b.appUrl || getRequestOrigin(req),
        })
      })
      return sendJson(res, 201, { ok: true })
    }

    if (pathname === '/api/donor-notify' && method === 'POST') {
      req.localOrgId = orgId
      return runVercelHandler(donorNotifyHandler, req, res)
    }

    if (pathname === '/api/event-published-notify' && method === 'POST') {
      req.localOrgId = orgId
      return runVercelHandler(eventPublishedNotifyHandler, req, res)
    }

    if ((m = pathname.match(/^\/api\/volunteer-signups\/([^/]+)$/)) && method === 'PATCH') {
      if (!checkPermission(req, 'Volunteers', 'manage')) return sendJson(res, 403, { error: 'Forbidden' })
      const id = decodeURIComponent(m[1])
      const b = await readJson(req)
      db.prepare('UPDATE volunteer_signups SET status = ? WHERE id = ? AND org_id = ?').run(b.status, id, orgId)
      return sendJson(res, 200, { ok: true })
    }

    if (pathname === '/api/volunteer-assign' && method === 'POST') {
      if (!checkPermission(req, 'Volunteers', 'manage')) return sendJson(res, 403, { error: 'Forbidden' })
      const b = await readJson(req)
      withTx(() => {
        db.prepare('DELETE FROM volunteer_signups WHERE org_id = ? AND role_id = ? AND volunteer_id = ?').run(orgId, b.roleId, b.volunteerId)
        db.prepare(`INSERT INTO volunteer_signups (id, org_id, role_id, volunteer_id, status) VALUES (?, ?, ?, ?, 'confirmed')`).run(
          's' + newToken(4),
          orgId,
          b.roleId,
          b.volunteerId,
        )
        const v = db.prepare('SELECT name FROM volunteers WHERE id = ?').get(b.volunteerId)
        appendActivity(orgId, `${v?.name || 'Volunteer'} assigned to a volunteer role`, 'volunteer')
      })
      return sendJson(res, 200, { ok: true })
    }

    if (pathname === '/api/logistics' && method === 'POST') {
      if (!checkPermission(req, 'Logistics', 'manage')) return sendJson(res, 403, { error: 'Forbidden' })
      const b = await readJson(req)
      const id = b.id || 't' + newToken(4)
      db.prepare('INSERT INTO logistics_tasks (id, org_id, event_id, items, from_loc, to_loc, due, assignee, status, notes) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)').run(
        id,
        orgId,
        b.eventId,
        b.items,
        b.from,
        b.to,
        b.due || '',
        b.assignee || '',
        b.status || 'unassigned',
        b.notes || '',
      )
      appendActivity(orgId, `Logistics task created: ${b.items}`, 'logistics')
      return sendJson(res, 201, { id })
    }

    if ((m = pathname.match(/^\/api\/logistics\/([^/]+)$/)) && method === 'PATCH') {
      if (!checkPermission(req, 'Logistics', 'manage')) return sendJson(res, 403, { error: 'Forbidden' })
      const id = decodeURIComponent(m[1])
      const b = await readJson(req)
      const cur = db.prepare('SELECT * FROM logistics_tasks WHERE id = ? AND org_id = ?').get(id, orgId)
      if (!cur) return sendJson(res, 404, { error: 'Not found' })
      db.prepare('UPDATE logistics_tasks SET event_id = ?, items = ?, from_loc = ?, to_loc = ?, due = ?, assignee = ?, status = ?, notes = ? WHERE id = ? AND org_id = ?').run(
        b.eventId ?? cur.event_id,
        b.items ?? cur.items,
        b.from ?? cur.from_loc,
        b.to ?? cur.to_loc,
        b.due ?? cur.due,
        b.assignee ?? cur.assignee,
        b.status ?? cur.status,
        b.notes ?? cur.notes,
        id,
        orgId,
      )
      if (b.status) appendActivity(orgId, `Task “${cur.items}” updated to ${b.status}`, 'logistics')
      return sendJson(res, 200, { ok: true })
    }

    if (pathname === '/api/members' && method === 'POST') {
      if (!checkPermission(req, 'Organisation settings', 'manage')) return sendJson(res, 403, { error: 'Forbidden' })
      const b = await readJson(req)
      const id = b.id || 'm' + newToken(4)
      db.prepare('INSERT INTO organisation_members (id, org_id, name, email, role_id, status, modules_json) VALUES (?, ?, ?, ?, ?, ?, ?)').run(
        id,
        orgId,
        b.name || '',
        b.email,
        b.roleId,
        b.status || 'invited',
        JSON.stringify(b.modules || []),
      )
      appendActivity(orgId, `${b.name || b.email} invited to the workspace`, 'team')
      const org = db.prepare('SELECT name FROM organisations WHERE id = ?').get(orgId)
      const role = db.prepare('SELECT name FROM roles WHERE id = ? AND org_id = ?').get(b.roleId, orgId)
      const emailRes = await sendCommitteeInviteEmail({
        toEmail: b.email,
        toName: b.name || '',
        orgName: b.orgName || org?.name,
        roleName: b.roleName || role?.name || b.roleId,
        inviterName: b.inviterName,
        appUrl: b.appUrl || getRequestOrigin(req),
      })
      return sendJson(res, 201, { id, emailSent: emailRes.sent })
    }

    if ((m = pathname.match(/^\/api\/members\/([^/]+)$/)) && method === 'PATCH') {
      if (!checkPermission(req, 'Organisation settings', 'manage')) return sendJson(res, 403, { error: 'Forbidden' })
      const id = decodeURIComponent(m[1])
      const b = await readJson(req)
      const cur = db.prepare('SELECT * FROM organisation_members WHERE id = ? AND org_id = ?').get(id, orgId)
      if (!cur) return sendJson(res, 404, { error: 'Not found' })
      db.prepare('UPDATE organisation_members SET role_id = ?, status = ?, modules_json = ? WHERE id = ? AND org_id = ?').run(
        b.roleId ?? cur.role_id,
        b.status ?? cur.status,
        b.modules ? JSON.stringify(b.modules) : cur.modules_json,
        id,
        orgId,
      )
      if (b.activityText) appendActivity(orgId, b.activityText, 'team')
      return sendJson(res, 200, { ok: true })
    }

    if ((m = pathname.match(/^\/api\/members\/([^/]+)$/)) && method === 'DELETE') {
      if (!checkPermission(req, 'Organisation settings', 'manage')) return sendJson(res, 403, { error: 'Forbidden' })
      const id = decodeURIComponent(m[1])
      const cur = db.prepare('SELECT * FROM organisation_members WHERE id = ? AND org_id = ?').get(id, orgId)
      db.prepare('DELETE FROM organisation_members WHERE id = ? AND org_id = ?').run(id, orgId)
      if (cur) appendActivity(orgId, `${cur.name || cur.email} removed from the workspace`, 'team')
      return sendJson(res, 200, { ok: true })
    }

    if (pathname === '/api/roles' && method === 'POST') {
      if (!checkPermission(req, 'Organisation settings', 'manage')) return sendJson(res, 403, { error: 'Forbidden' })
      const b = await readJson(req)
      const id = b.id || 'role' + newToken(3)
      const perms = Object.fromEntries(MODULES.map((mod) => [mod, 'none']))
      db.prepare('INSERT INTO roles (id, org_id, name, desc, perms_json) VALUES (?, ?, ?, ?, ?)').run(id, orgId, b.name, b.desc || '', JSON.stringify(perms))
      appendActivity(orgId, `Custom role created: ${b.name}`, 'team')
      return sendJson(res, 201, { id })
    }

    if ((m = pathname.match(/^\/api\/roles\/([^/]+)\/permissions$/)) && method === 'PATCH') {
      if (!checkPermission(req, 'Organisation settings', 'manage')) return sendJson(res, 403, { error: 'Forbidden' })
      const id = decodeURIComponent(m[1])
      const b = await readJson(req)
      const cur = db.prepare('SELECT * FROM roles WHERE id = ? AND org_id = ?').get(id, orgId)
      if (!cur) return sendJson(res, 404, { error: 'Not found' })
      const perms = JSON.parse(cur.perms_json)
      perms[b.module] = b.level
      db.prepare('UPDATE roles SET perms_json = ? WHERE id = ? AND org_id = ?').run(JSON.stringify(perms), id, orgId)
      return sendJson(res, 200, { ok: true })
    }

    if (pathname === '/api/admin-notify' && method === 'POST') {
      const b = await readJson(req)
      const kind = b?.kind === 'verification_submitted' ? 'verification_submitted' : 'new_org'
      const curOrg = db.prepare('SELECT name, email, city, country, phone FROM organisations WHERE id = ?').get(orgId)
      const finalOrgName = String(b?.orgName || curOrg?.name || 'A mosque / organisation').trim()
      const city = String(b?.city || curOrg?.city || '').trim()
      const state = String(b?.state || '').trim()
      const country = String(b?.country || curOrg?.country || '').trim()
      const appUrl = getRequestOrigin(req)
      const [emailRes, pushRes] = await Promise.all([
        sendAdminOrgNotificationEmail({
          kind,
          orgName: finalOrgName,
          city,
          state,
          country,
          email: String(b?.email || curOrg?.email || '').trim(),
          phone: String(b?.phone || curOrg?.phone || '').trim(),
          bankSummary: String(b?.bankSummary || '').trim(),
          appUrl,
        }),
        sendPushToAdmins({
          title: kind === 'verification_submitted' ? 'Verification submitted for review' : 'New mosque registered',
          body:
            kind === 'verification_submitted'
              ? `${finalOrgName}${city ? ` (${city})` : ''} is ready for Admin approval.`
              : `${finalOrgName}${city ? ` (${city})` : ''} just completed registration.`,
          url: '/admin',
          tag: `admin-${kind}`,
        }),
      ])
      return sendJson(res, 200, { ok: true, emailSent: emailRes.sent, pushSent: pushRes.sent })
    }

    return sendJson(res, 404, { error: 'Not found' })
  } catch (err) {
    if (err?.message === 'Payload too large') return sendJson(res, 413, { error: 'Payload too large' })
    if (err?.message === 'Invalid JSON body') return sendJson(res, 400, { error: 'Invalid JSON body' })
    console.error('[api error]', err)
    return sendJson(res, 500, { error: 'Internal server error' })
  }
})

server.listen(PORT, '127.0.0.1', () => {
  console.log(`IftarLink API listening on http://127.0.0.1:${PORT} (SQLite persistence enabled)`)
})
