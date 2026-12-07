import { isVercelAdmin } from '../../../_auth.mjs'
import { getSupabaseAdmin } from '../../../../server/supabaseAdmin.mjs'

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' })
  }

  try {
    if (!(await isVercelAdmin(req))) {
      return res.status(403).json({ error: 'Admin access required' })
    }

    const sb = getSupabaseAdmin()
    if (!sb) {
      return res.status(500).json({ error: 'Supabase Admin is not configured on the server' })
    }

    const eventId = Array.isArray(req.query?.id) ? req.query.id[0] : String(req.query?.id || '')
    const { data: updated, error: updErr } = await sb
      .from('iftar_events')
      .update({ status: 'draft' })
      .eq('id', eventId)
      .select('id')
      .maybeSingle()

    if (updErr) return res.status(500).json({ error: updErr.message, hint: updErr.hint || undefined })
    if (!updated) return res.status(404).json({ error: 'Event not found' })

    return res.status(200).json({ ok: true, id: eventId })
  } catch (err) {
    console.error('[vercel admin unpublish error]', err)
    return res.status(500).json({ error: err?.message || 'Internal server error' })
  }
}
