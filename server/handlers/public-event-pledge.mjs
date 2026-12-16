import { checkRateLimit, getOrigin, parseBody } from './_auth.mjs'
import { sendDonorThankYouEmail, sendPledgeNotificationEmail } from '../email.mjs'
import { getOrgNotificationRecipients } from '../orgRecipients.mjs'
import { isOrgPrefEnabled, sendPushToOrg } from '../push.mjs'
import { getSupabaseAdmin } from '../supabaseAdmin.mjs'

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' })
  }

  try {
    if (!(await checkRateLimit(req, 'public_pledge', 20, 60_000))) {
      return res.status(429).json({ error: 'Too many requests. Please try again shortly.' })
    }
    const sb = getSupabaseAdmin()
    if (!sb) return res.status(503).json({ error: 'Service not configured' })

    const eventId = Array.isArray(req.query?.id) ? req.query.id[0] : String(req.query?.id || '')
    const b = await parseBody(req)
    const reqId = String(b.reqId || '').trim()
    const qty = Number(b.qty)
    const who = String(b.who || '').trim() || (b.anonymous ? 'Anonymous contributor' : '')
    const phone = String(b.phone || '').trim()
    const email = String(b.email || '').trim()
    const delivery = String(b.delivery || 'Drop-off at the centre')

    if (!reqId || !Number.isFinite(qty) || qty <= 0 || !who || (!phone && !email)) {
      return res.status(400).json({ error: 'Missing required pledge details' })
    }

    const [{ data: reqRow }, { data: evRow }] = await Promise.all([
      sb.from('food_requirements').select('*').eq('id', reqId).eq('event_id', eventId).maybeSingle(),
      sb.from('iftar_events').select('*').eq('id', eventId).maybeSingle(),
    ])
    if (!reqRow || !evRow || evRow.status !== 'published') {
      return res.status(404).json({ error: 'Open event requirement not found' })
    }

    const { data: inserted, error: insErr } = await sb
      .from('contributions')
      .insert({
        organisation_id: reqRow.organisation_id,
        requirement_id: reqId,
        event_id: eventId,
        kind: 'item',
        contributor_name: who,
        contributor_phone: phone,
        contributor_email: email,
        pledged_qty: qty,
        received_qty: 0,
        status: 'submitted',
        source: 'public',
        delivery_preference: delivery,
        is_anonymous: Boolean(b.anonymous),
      })
      .select('id, manage_token')
      .single()

    if (insErr) return res.status(500).json({ error: insErr.message })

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
    const appUrl = getOrigin(req)
    const eventUrl = `${appUrl.replace(/\/+$/, '')}/e/${encodeURIComponent(eventId)}`
    if (await isOrgPrefEnabled(reqRow.organisation_id, 'pledge')) {
      const recipients = await getOrgNotificationRecipients(reqRow.organisation_id, org?.email)
      await sendPledgeNotificationEmail({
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
    }

    if (email) {
      await sendDonorThankYouEmail({
        toEmail: email,
        donorName: who,
        orgName: org?.name,
        eventName: evRow.name,
        kind: 'item',
        summary: `${qty} ${reqRow.unit} of ${reqRow.item} (${delivery})`,
        appUrl: eventUrl,
      })
    }

    await sendPushToOrg(reqRow.organisation_id, {
      prefKey: 'pledge',
      title: `New food pledge · ${evRow.name}`,
      body: `${qty} ${reqRow.unit} of ${reqRow.item} pledged`,
      url: '/app/contributions',
      tag: `pledge-${inserted.id}`,
    })

    return res.status(201).json({ id: inserted.id, manageToken: inserted.manage_token })
  } catch (err) {
    if (err?.message === 'Payload too large') return res.status(413).json({ error: 'Payload too large' })
    console.error('[vercel public pledge error]', err)
    return res.status(500).json({ error: 'Internal server error' })
  }
}
