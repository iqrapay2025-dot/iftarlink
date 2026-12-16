import { getOrigin, isVercelAdmin, parseBody } from './_auth.mjs'
import { sendVerificationDecisionEmail } from '../email.mjs'
import { getOrgNotificationRecipients } from '../orgRecipients.mjs'
import { sendPushToCommunity, sendPushToOrg } from '../push.mjs'
import { getSupabaseAdmin } from '../supabaseAdmin.mjs'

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
      .select('id, name, email, city, bank_details')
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
      const recipients = await getOrgNotificationRecipients(targetOrgId, cur.email)
      const emailRes = await sendVerificationDecisionEmail({
        toEmail: recipients,
        orgName: cur.name,
        decision: nextStatus,
        reason,
        appUrl: String(b.appUrl || getOrigin(req)),
      })
      emailSent = emailRes.sent

      await sendPushToOrg(targetOrgId, {
        title: nextStatus === 'verified' ? 'Organisation verified' : 'Verification needs update',
        body: nextStatus === 'verified'
          ? `${cur.name} is now listed in Seeking support.`
          : reason || 'Please review your verification details in Settings.',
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
        await sendPushToCommunity({
          title: `🌙 New Iftar Approved${city ? ` in ${city}` : ''}!`,
          body: `${cur.name} is live! Tap to donate for the reward — or come feed your belly${where ? ` at ${where}` : ''} 🍽️`,
          url: pubEv?.id ? `/e/${pubEv.id}` : '/explore',
          tag: `approved-iftar-${targetOrgId}`,
        })
      }
    }

    return res.status(200).json({ ok: true, id: targetOrgId, verification: nextStatus, emailSent })
  } catch (err) {
    console.error('[vercel admin verification error]', err)
    return res.status(500).json({ error: err?.message || 'Internal server error', hint: err?.hint || undefined })
  }
}
