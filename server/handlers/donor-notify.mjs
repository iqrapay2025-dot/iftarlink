import { getOrigin, parseBody, requireActiveOrgMember } from './_auth.mjs'
import { sendDonorConfirmedEmail } from '../email.mjs'
import { getSupabaseAdmin } from '../supabaseAdmin.mjs'

function formatMoneyText(amount, currency = 'NGN') {
  const raw = String(currency || 'NGN').trim().toUpperCase()
  const sym = raw === 'NGN' || raw === '₦' ? '₦' : raw === 'GBP' || raw === '£' ? '£' : raw === 'GHS' ? 'GHS ' : `${raw} `
  return `${sym}${Number(amount || 0).toLocaleString()}`
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' })
  }

  try {
    const sb = getSupabaseAdmin()
    const b = await parseBody(req)
    const recordId = String(b.recordId || '').trim()
    const kind = b.kind === 'financial_received' || b.kind === 'pledge_received' ? b.kind : 'pledge_confirmed'
    if (!recordId) return res.status(400).json({ error: 'recordId is required' })

    let orgId = String(req.localOrgId || '').trim()
    let orgName = ''
    let currency = 'NGN'

    if (sb) {
      const ctx = await requireActiveOrgMember(req)
      if (!ctx) return res.status(401).json({ error: 'Authentication required' })
      orgId = ctx.member.organisation_id
      orgName = ctx.member?.organisations?.name || ''
      currency = ctx.member?.organisations?.currency || 'NGN'

      const { data: row } = await sb
        .from('contributions')
        .select('id, event_id, kind, contributor_name, contributor_email, pledged_qty, received_qty, amount_ngn, iftar_events(name), food_requirements(item, unit)')
        .eq('id', recordId)
        .eq('organisation_id', orgId)
        .maybeSingle()

      if (!row || !row.contributor_email) {
        return res.status(200).json({ ok: true, emailSent: false })
      }

      const evName = row.iftar_events?.name || 'Ramadan iftar'
      const summary =
        String(b.summary || '').trim() ||
        (row.kind === 'financial'
          ? formatMoneyText(row.amount_ngn, currency)
          : `${kind === 'pledge_received' ? row.received_qty || row.pledged_qty : row.pledged_qty} ${row.food_requirements?.unit || ''} ${row.food_requirements?.item || 'items'}`.trim())

      const appUrl = getOrigin(req)
      const eventUrl = row.event_id ? `${appUrl.replace(/\/+$/, '')}/e/${encodeURIComponent(row.event_id)}` : appUrl
      const emailRes = await sendDonorConfirmedEmail({
        toEmail: row.contributor_email,
        donorName: row.contributor_name,
        orgName,
        eventName: evName,
        kind,
        summary,
        appUrl: eventUrl,
      })
      return res.status(200).json({ ok: true, emailSent: emailRes.sent })
    }

    if (!orgId) return res.status(401).json({ error: 'Authentication required' })
    const { db } = await import('../db.mjs')
    const org = db.prepare('SELECT name, currency FROM organisations WHERE id = ?').get(orgId)
    orgName = org?.name || ''
    currency = org?.currency || 'NGN'

    if (kind === 'financial_received') {
      const f = db.prepare('SELECT * FROM financial_records WHERE id = ? AND org_id = ?').get(recordId, orgId)
      if (!f) return res.status(200).json({ ok: true, emailSent: false })
      return res.status(200).json({ ok: true, emailSent: false })
    }

    const c = db.prepare('SELECT * FROM contributions WHERE id = ? AND org_id = ?').get(recordId, orgId)
    const donorEmail = String(c?.phone || '').includes('@') ? c.phone : ''
    if (!c || !donorEmail) {
      return res.status(200).json({ ok: true, emailSent: false })
    }
    const r = db.prepare('SELECT item, unit FROM food_requirements WHERE id = ?').get(c.req_id)
    const ev = db.prepare('SELECT name FROM iftar_events WHERE id = ?').get(c.event_id)
    const summary = String(b.summary || '').trim() || `${kind === 'pledge_received' ? c.received || c.qty : c.qty} ${r?.unit || ''} ${r?.item || 'items'}`.trim()
    const appUrl = getOrigin(req)
    const eventUrl = c.event_id ? `${appUrl.replace(/\/+$/, '')}/e/${encodeURIComponent(c.event_id)}` : appUrl
    const emailRes = await sendDonorConfirmedEmail({
      toEmail: donorEmail,
      donorName: c.who,
      orgName,
      eventName: ev?.name || 'Ramadan iftar',
      kind,
      summary,
      appUrl: eventUrl,
    })
    return res.status(200).json({ ok: true, emailSent: emailRes.sent })
  } catch (err) {
    if (err?.message === 'Payload too large') return res.status(413).json({ error: 'Payload too large' })
    console.error('[donor notify error]', err)
    return res.status(500).json({ error: 'Internal server error' })
  }
}
