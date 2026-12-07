import { getOrigin, isVercelAdmin, parseBody } from '../../../_auth.mjs'
import { sendVerificationDecisionEmail } from '../../../../server/email.mjs'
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
      return res.status(500).json({
        error: 'Supabase Admin is not configured on the server',
        hint: 'Add SUPABASE_SERVICE_ROLE_KEY in Vercel Environment Variables and redeploy.',
      })
    }

    const targetOrgId = Array.isArray(req.query?.id) ? req.query.id[0] : String(req.query?.id || '')
    const b = await parseBody(req)
    const nextStatus = String(b.status || '')
    if (!['verified', 'unverified', 'in_review'].includes(nextStatus)) {
      return res.status(400).json({ error: 'Status must be verified, unverified, or in_review' })
    }

    const { data: cur, error: fetchErr } = await sb
      .from('organisations')
      .select('id, name, email')
      .eq('id', targetOrgId)
      .maybeSingle()

    if (fetchErr) return res.status(500).json({ error: fetchErr.message, hint: fetchErr.hint || undefined })
    if (!cur) return res.status(404).json({ error: 'Organisation not found' })

    const { error: updErr } = await sb
      .from('organisations')
      .update({ verification_status: nextStatus })
      .eq('id', targetOrgId)

    if (updErr) return res.status(500).json({ error: updErr.message, hint: updErr.hint || undefined })

    const reason = String(b.reason || '').trim()
    let emailSent = false
    if (nextStatus === 'verified' || nextStatus === 'unverified') {
      const emailRes = await sendVerificationDecisionEmail({
        toEmail: cur.email,
        orgName: cur.name,
        decision: nextStatus,
        reason,
        appUrl: String(b.appUrl || getOrigin(req)),
      })
      emailSent = emailRes.sent
    }

    return res.status(200).json({ ok: true, id: targetOrgId, verification: nextStatus, emailSent })
  } catch (err) {
    console.error('[vercel admin verification error]', err)
    return res.status(500).json({ error: err?.message || 'Internal server error', hint: err?.hint || undefined })
  }
}
