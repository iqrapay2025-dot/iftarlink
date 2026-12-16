import { checkRateLimit, getOrigin, parseBody } from './_auth.mjs'
import { sendVolunteerNotificationEmail } from '../email.mjs'
import { getOrgNotificationRecipients } from '../orgRecipients.mjs'
import { isOrgPrefEnabled, sendPushToOrg } from '../push.mjs'
import { getSupabaseAdmin } from '../supabaseAdmin.mjs'

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' })
  }

  try {
    if (!(await checkRateLimit(req, 'public_volunteer', 20, 60_000))) {
      return res.status(429).json({ error: 'Too many requests. Please try again shortly.' })
    }
    const sb = getSupabaseAdmin()
    if (!sb) return res.status(503).json({ error: 'Service not configured' })

    const eventId = Array.isArray(req.query?.id) ? req.query.id[0] : String(req.query?.id || '')
    const b = await parseBody(req)
    const name = String(b.name || '').trim()
    const phone = String(b.phone || '').trim()
    const email = String(b.email || '').trim()
    const roleIds = Array.isArray(b.roleIds) ? b.roleIds : []

    if (!name || !phone || !roleIds.length) {
      return res.status(400).json({ error: 'Name, phone and at least one shift are required' })
    }

    const { data: evRow } = await sb.from('iftar_events').select('*').eq('id', eventId).maybeSingle()
    if (!evRow || evRow.status !== 'published') {
      return res.status(404).json({ error: 'Open event not found' })
    }

    const { data: org } = await sb.from('organisations').select('name, email, city').eq('id', evRow.organisation_id).maybeSingle()
    const { data: roles } = await sb.from('volunteer_roles').select('id, name').in('id', roleIds).eq('event_id', eventId)
    const validRoles = roles || []
    if (!validRoles.length) {
      return res.status(400).json({ error: 'Select valid volunteer roles for this event' })
    }

    const rows = validRoles.map((r) => ({
      organisation_id: evRow.organisation_id,
      role_id: r.id,
      volunteer_name: name,
      volunteer_phone: phone,
      volunteer_email: email,
      area: org?.city || 'Lagos',
      availability: Array.isArray(b.availability) ? b.availability : ['Any evening'],
      status: 'submitted',
    }))

    const { error: insErr } = await sb.from('volunteer_signups').insert(rows)
    if (insErr) return res.status(500).json({ error: insErr.message })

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

    const orgAllowed = await isOrgPrefEnabled(evRow.organisation_id, 'volunteer')
    const recipients = orgAllowed ? await getOrgNotificationRecipients(evRow.organisation_id, org?.email) : []
    if (orgAllowed || email) {
      await sendVolunteerNotificationEmail({
        orgEmail: recipients,
        orgName: org?.name,
        volunteerName: name,
        volunteerPhone: phone,
        volunteerEmail: email,
        roleNames: validRoles.map((r) => r.name),
        appUrl: getOrigin(req),
      })
    }

    await sendPushToOrg(evRow.organisation_id, {
      prefKey: 'volunteer',
      title: 'New volunteer sign-up',
      body: `${name} applied for ${validRoles.map((r) => r.name).join(', ')}`,
      url: '/app/volunteers',
      tag: `volunteer-${eventId}`,
    })

    return res.status(201).json({ ok: true })
  } catch (err) {
    if (err?.message === 'Payload too large') return res.status(413).json({ error: 'Payload too large' })
    console.error('[vercel public volunteer error]', err)
    return res.status(500).json({ error: 'Internal server error' })
  }
}
