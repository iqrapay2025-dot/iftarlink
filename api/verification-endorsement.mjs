import { getOrigin, parseBody, requireActiveOrgMember } from './_auth.mjs'
import { sendLeadershipEndorsementEmail } from '../server/email.mjs'
import { isSupabaseAdminConfigured } from '../server/supabaseAdmin.mjs'

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' })
  }

  try {
    let orgName = ''
    if (isSupabaseAdminConfigured()) {
      const ctx = await requireActiveOrgMember(req)
      if (!ctx) return res.status(401).json({ error: 'Authentication required' })
      orgName = ctx.member?.organisations?.name || ''
    } else if (process.env.VERCEL === '1') {
      return res.status(503).json({ error: 'Server authentication not configured' })
    }

    const b = await parseBody(req)
    if (!b?.treasurerEmail || !/^\S+@\S+\.\S+$/.test(String(b.treasurerEmail))) {
      return res.status(400).json({ error: 'Valid second officer email is required' })
    }
    const emailRes = await sendLeadershipEndorsementEmail({
      toEmail: String(b.treasurerEmail).trim(),
      toName: String(b.treasurerName || '').trim(),
      orgName: orgName || String(b.orgName || '').trim(),
      imamName: String(b.imamName || '').trim(),
      imamPhone: String(b.imamPhone || '').trim(),
      regRef: String(b.regRef || '').trim(),
      bankSummary: String(b.bankSummary || '').trim(),
      appUrl: getOrigin(req),
    })
    return res.status(200).json({ ok: true, emailSent: emailRes.sent })
  } catch (err) {
    if (err?.message === 'Payload too large') return res.status(413).json({ error: 'Payload too large' })
    console.error('[vercel endorsement email error]', err)
    return res.status(500).json({ error: 'Internal server error' })
  }
}
