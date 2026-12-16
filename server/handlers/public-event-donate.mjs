import { checkRateLimit, getOrigin, parseBody } from './_auth.mjs'
import { sendDonorThankYouEmail, sendFinancialNotificationEmail } from '../email.mjs'
import { computeFundingSummary } from '../fundingSummary.mjs'
import { getOrgNotificationRecipients } from '../orgRecipients.mjs'
import { isOrgPrefEnabled, sendPushToOrg } from '../push.mjs'
import { getSupabaseAdmin } from '../supabaseAdmin.mjs'

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' })
  }

  try {
    if (!(await checkRateLimit(req, 'public_donate', 20, 60_000))) {
      return res.status(429).json({ error: 'Too many requests. Please try again shortly.' })
    }
    const sb = getSupabaseAdmin()
    if (!sb) return res.status(503).json({ error: 'Service not configured' })

    const eventId = Array.isArray(req.query?.id) ? req.query.id[0] : String(req.query?.id || '')
    const b = await parseBody(req)
    const amount = Number(b.amount)
    const method = b.method === 'cash' ? 'cash' : 'bank'
    const anonymous = Boolean(b.anonymous)
    const rawName = String(b.who || '').trim()
    const who = rawName || 'Anonymous contributor'
    const phone = String(b.phone || '').trim()
    const email = String(b.email || '').trim()
    const ref = String(b.ref || '').trim().slice(0, 80)
    const transferState = b.transferState === 'pledged' ? 'pledged' : 'sent'
    const userNote = String(b.note || '').trim().slice(0, 300)

    if (!eventId || !Number.isFinite(amount) || amount <= 0 || amount > 1_000_000_000) {
      return res.status(400).json({ error: 'Enter a valid donation amount greater than zero' })
    }
    if (email && !/^\S+@\S+\.\S+$/.test(email)) {
      return res.status(400).json({ error: 'Enter a valid email address' })
    }

    const { data: evRow } = await sb.from('iftar_events').select('*').eq('id', eventId).maybeSingle()
    if (!evRow || evRow.status !== 'published') {
      return res.status(404).json({ error: 'Open event not found' })
    }

    const stateTag = transferState === 'sent' ? 'Donor marked as already sent — confirm in account' : 'Donor pledged to send'
    const notes = [stateTag, userNote].filter(Boolean).join(' · ')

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
        payment_method: method,
        reference_code: ref,
        status: 'expected',
        source: 'public',
        is_anonymous: anonymous,
        notes,
      })
      .select('id')
      .single()

    if (insErr) return res.status(500).json({ error: insErr.message })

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

    const appUrl = getOrigin(req)
    const eventUrl = `${appUrl.replace(/\/+$/, '')}/e/${encodeURIComponent(eventId)}`
    if (await isOrgPrefEnabled(evRow.organisation_id, 'pledge')) {
      const recipients = await getOrgNotificationRecipients(evRow.organisation_id, org?.email)
      await sendFinancialNotificationEmail({
        orgEmail: recipients,
        orgName: org?.name,
        amount,
        currency: org?.currency || 'NGN',
        method,
        status: 'expected',
        donorName: who,
        note: notes,
        appUrl,
      })
    }

    if (email) {
      await sendDonorThankYouEmail({
        toEmail: email,
        donorName: who,
        orgName: org?.name,
        eventName: evRow.name,
        kind: 'financial',
        summary: `${org?.currency || 'NGN'} ${amount.toLocaleString()} (${method === 'cash' ? 'Cash' : 'Bank transfer'})`,
        appUrl: eventUrl,
      })
    }

    await sendPushToOrg(evRow.organisation_id, {
      prefKey: 'pledge',
      title: `New donation logged · ${evRow.name}`,
      body: `${org?.currency || 'NGN'} ${amount.toLocaleString()} awaiting your confirmation`,
      url: '/app/contributions?tab=money',
      tag: `donate-${inserted.id}`,
    })

    return res.status(201).json({ id: inserted.id, funding })
  } catch (err) {
    if (err?.message === 'Payload too large') return res.status(413).json({ error: 'Payload too large' })
    console.error('[vercel public donate error]', err)
    return res.status(500).json({ error: 'Internal server error' })
  }
}
