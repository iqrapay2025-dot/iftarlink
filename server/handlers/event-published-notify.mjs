import { parseBody, requireActiveOrgMember } from './_auth.mjs'
import { sendPushToCommunity } from '../push.mjs'
import { getSupabaseAdmin } from '../supabaseAdmin.mjs'

const COOLDOWN_MS = 12 * 60 * 60 * 1000

export function shouldSendCommunityEventPush(lastPushIso, nowMs = Date.now()) {
  if (!lastPushIso) return true
  const prevMs = Date.parse(String(lastPushIso))
  if (!Number.isFinite(prevMs)) return true
  return nowMs - prevMs >= COOLDOWN_MS
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' })
  }

  try {
    const b = await parseBody(req)
    const eventId = String(b.eventId || '').trim()
    if (!eventId) return res.status(400).json({ error: 'eventId is required' })

    const sb = getSupabaseAdmin()
    if (sb) {
      const ctx = await requireActiveOrgMember(req)
      if (!ctx) return res.status(401).json({ error: 'Authentication required' })
      const orgId = ctx.member.organisation_id

      const [{ data: org }, { data: ev }] = await Promise.all([
        sb.from('organisations').select('id, name, city, verification_status, bank_details').eq('id', orgId).maybeSingle(),
        sb.from('iftar_events').select('id, name, venue, status').eq('id', eventId).eq('organisation_id', orgId).maybeSingle(),
      ])

      if (!org || org.verification_status !== 'verified' || !ev || ev.status !== 'published') {
        return res.status(200).json({ ok: true, pushSent: 0, skipped: 'not_verified_or_not_published' })
      }

      const bd = org.bank_details && typeof org.bank_details === 'object' ? { ...org.bank_details } : {}
      if (!shouldSendCommunityEventPush(bd.lastCommunityPushAt)) {
        return res.status(200).json({ ok: true, pushSent: 0, skipped: 'cooldown' })
      }

      bd.lastCommunityPushAt = new Date().toISOString()
      await sb.from('organisations').update({ bank_details: bd }).eq('id', orgId)

      const city = String(org.city || bd?.verificationProof?.state || '').trim()
      const where = [ev.venue, city].filter(Boolean).join(', ')
      const pushRes = await sendPushToCommunity({
        title: `🌙 New Iftar Open${city ? ` in ${city}` : ''}!`,
        body: `${org.name} published ${ev.name}. Tap to donate for the reward — or come feed your belly${where ? ` at ${where}` : ''} 🍽️`,
        url: `/e/${ev.id}`,
        tag: `new-iftar-${orgId}`,
      })
      return res.status(200).json({ ok: true, pushSent: pushRes.sent })
    }

    const orgId = String(req.localOrgId || '').trim()
    if (!orgId) return res.status(401).json({ error: 'Authentication required' })
    const { db } = await import('../db.mjs')
    const org = db.prepare('SELECT id, name, city, verification, bank_json FROM organisations WHERE id = ?').get(orgId)
    const ev = db.prepare('SELECT id, name, venue, status FROM iftar_events WHERE id = ? AND org_id = ?').get(eventId, orgId)
    if (!org || org.verification !== 'verified' || !ev || ev.status !== 'published') {
      return res.status(200).json({ ok: true, pushSent: 0, skipped: 'not_verified_or_not_published' })
    }

    let bd = {}
    try {
      bd = JSON.parse(org.bank_json || '{}')
    } catch {
      bd = {}
    }
    if (!shouldSendCommunityEventPush(bd.lastCommunityPushAt)) {
      return res.status(200).json({ ok: true, pushSent: 0, skipped: 'cooldown' })
    }

    bd.lastCommunityPushAt = new Date().toISOString()
    db.prepare('UPDATE organisations SET bank_json = ? WHERE id = ?').run(JSON.stringify(bd), orgId)

    const where = [ev.venue, org.city].filter(Boolean).join(', ')
    const pushRes = await sendPushToCommunity({
      title: `🌙 New Iftar Open${org.city ? ` in ${org.city}` : ''}!`,
      body: `${org.name} published ${ev.name}. Tap to donate for the reward — or come feed your belly${where ? ` at ${where}` : ''} 🍽️`,
      url: `/e/${ev.id}`,
      tag: `new-iftar-${orgId}`,
    })
    return res.status(200).json({ ok: true, pushSent: pushRes.sent })
  } catch (err) {
    if (err?.message === 'Payload too large') return res.status(413).json({ error: 'Payload too large' })
    console.error('[event published notify error]', err)
    return res.status(500).json({ error: 'Internal server error' })
  }
}
