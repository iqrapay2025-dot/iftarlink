import '../email.mjs'
import { computeFundingSummary } from '../fundingSummary.mjs'
import { getSupabaseAdmin } from '../supabaseAdmin.mjs'

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' })
  }

  try {
    const eventId = Array.isArray(req.query?.id) ? req.query.id[0] : String(req.query?.id || '')
    const sb = getSupabaseAdmin()
    if (!sb) {
      return res.status(503).json({ error: 'Public event service not configured' })
    }

    const { data: ev, error: evErr } = await sb.from('iftar_events').select('*').eq('id', eventId).maybeSingle()
    if (evErr) return res.status(500).json({ error: evErr.message })
    if (!ev || ev.status === 'draft') {
      return res.status(404).json({ error: 'Public event not found' })
    }

    const [{ data: org }, { data: prog }, { data: reqs }, { data: contribs }, { data: finContribs }, { data: roles }] = await Promise.all([
      sb
        .from('organisations')
        .select('name, address, city, country, phone, email, timezone, currency, verification_status, bank_details')
        .eq('id', ev.organisation_id)
        .maybeSingle(),
      sb.from('ramadan_programmes').select('name').eq('id', ev.programme_id).maybeSingle(),
      sb.from('food_requirements').select('id, item, category, required_qty, unit, notes').eq('event_id', eventId),
      sb
        .from('contributions')
        .select('requirement_id, pledged_qty, received_qty, status')
        .eq('event_id', eventId)
        .eq('kind', 'item'),
      sb
        .from('contributions')
        .select('amount_ngn, status')
        .eq('event_id', eventId)
        .eq('kind', 'financial'),
      sb.from('volunteer_roles').select('id, name, description, shift_window, required_headcount, location').eq('event_id', eventId),
    ])

    const roleIds = (roles || []).map((r) => r.id).filter(Boolean)
    const { data: sigs } = roleIds.length
      ? await sb.from('volunteer_signups').select('role_id, status').in('role_id', roleIds)
      : { data: [] }

    const bd = org?.bank_details && typeof org.bank_details === 'object' ? org.bank_details : {}
    const eventFlyers = bd.eventFlyers && typeof bd.eventFlyers === 'object' ? bd.eventFlyers : {}
    const eventFunding = bd.eventFunding && typeof bd.eventFunding === 'object' ? bd.eventFunding : {}
    const vp = bd.verificationProof && typeof bd.verificationProof === 'object' ? bd.verificationProof : {}
    const funding = computeFundingSummary(eventFunding[eventId], finContribs || [])

    const items = (reqs || []).map((r) => {
      const cs = (contribs || []).filter((c) => c.requirement_id === r.id)
      const pledgedRaw = cs
        .filter((c) => !['withdrawn', 'cancelled'].includes(c.status))
        .reduce((a, c) => a + Number(c.pledged_qty || 0), 0)
      const received = cs.reduce((a, c) => a + Number(c.received_qty || 0), 0)
      const pledged = Math.max(pledgedRaw, received)
      return {
        id: r.id,
        item: r.item,
        category: r.category,
        required: Number(r.required_qty),
        unit: r.unit,
        notes: r.notes || '',
        pledged,
        received,
        stillNeeded: Math.max(Number(r.required_qty) - pledged, 0),
      }
    })

    const volunteerRoles = (roles || []).map((vr) => {
      const confirmed = (sigs || []).filter((sg) => sg.role_id === vr.id && ['confirmed', 'attended'].includes(sg.status)).length
      return {
        id: vr.id,
        name: vr.name,
        desc: vr.description || '',
        shift: vr.shift_window,
        needed: vr.required_headcount,
        location: vr.location || '',
        confirmed,
        gap: Math.max(vr.required_headcount - confirmed, 0),
      }
    })

    return res.status(200).json({
      organisation: {
        name: org?.name || '',
        address: org?.address || '',
        city: org?.city || '',
        country: org?.country || '',
        phone: org?.phone || '',
        email: org?.email || '',
        timezone: org?.timezone || 'Africa/Lagos',
        currency: org?.currency || 'NGN',
        logoUrl: bd.logoUrl || '',
        flyerUrl: eventFlyers[eventId] || bd.flyerUrl || '',
        verification: org?.verification_status || 'in_review',
        bank: { bank: bd.bank || '', name: bd.name || '', number: bd.number || '' },
        trustSignals: {
          mapsUrl: vp.mapsUrl || '',
          imamName: vp.imamName || '',
          treasurerName: vp.treasurerName || '',
        },
      },
      event: {
        id: ev.id,
        name: ev.name,
        programmeName: prog?.name || '',
        day: ev.day_number,
        date: ev.event_date,
        time: ev.serve_time,
        venue: ev.venue,
        expected: ev.expected_guests,
        deadline: ev.deadline || '',
        contact: ev.contact || '',
        status: ev.status,
      },
      requirements: items,
      volunteerRoles,
      funding,
    })
  } catch (err) {
    console.error('[vercel public event error]', err)
    return res.status(500).json({ error: 'Internal server error' })
  }
}
