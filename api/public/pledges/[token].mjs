import { checkRateLimit, parseBody } from '../../_auth.mjs'
import { getSupabaseAdmin } from '../../../server/supabaseAdmin.mjs'

export default async function handler(req, res) {
  const token = Array.isArray(req.query?.token) ? req.query.token[0] : String(req.query?.token || '')
  const sb = getSupabaseAdmin()
  if (!sb) return res.status(503).json({ error: 'Service not configured' })
  if (!token) return res.status(400).json({ error: 'Invalid management token' })

  const { data: row, error } = await sb
    .from('contributions')
    .select('id, event_id, requirement_id, pledged_qty, received_qty, status, organisations(name), iftar_events(name), food_requirements(item, unit)')
    .or(`manage_token.eq.${token},id.eq.${token}`)
    .maybeSingle()

  if (error || !row) return res.status(404).json({ error: 'Pledge not found' })

  if (req.method === 'GET') {
    return res.status(200).json({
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

  if (req.method === 'PATCH') {
    if (!(await checkRateLimit(req, 'public_pledge_patch', 30, 60_000))) {
      return res.status(429).json({ error: 'Too many requests. Please try again shortly.' })
    }
    const b = await parseBody(req)
    const mode = String(b.mode || '')
    const note = String(b.note || '').trim()
    if (!['change', 'postpone', 'withdraw'].includes(mode)) {
      return res.status(400).json({ error: 'Invalid action' })
    }
    const nextStatus = mode === 'withdraw' ? 'withdrawn' : 'changed'
    const { error: updErr } = await sb
      .from('contributions')
      .update({
        status: nextStatus,
        notes: `Contributor asked to ${mode}. ${note}`.trim(),
      })
      .eq('id', row.id)

    if (updErr) return res.status(500).json({ error: updErr.message })
    return res.status(200).json({ ok: true, status: nextStatus })
  }

  return res.status(405).json({ error: 'Method not allowed' })
}
