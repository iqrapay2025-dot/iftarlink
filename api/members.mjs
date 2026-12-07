import { getOrigin, parseBody, requireActiveOrgMember } from './_auth.mjs'
import { sendCommitteeInviteEmail } from '../server/email.mjs'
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
    if (!b?.email || !/^\S+@\S+\.\S+$/.test(String(b.email))) {
      return res.status(400).json({ error: 'Valid recipient email is required' })
    }
    const emailRes = await sendCommitteeInviteEmail({
      toEmail: String(b.email).trim(),
      toName: String(b.name || '').trim(),
      orgName: orgName || String(b.orgName || '').trim(),
      roleName: String(b.roleName || b.roleId || 'Committee member').trim(),
      inviterName: String(b.inviterName || '').trim(),
      appUrl: getOrigin(req),
    })
    return res.status(201).json({ id: b.id || null, emailSent: emailRes.sent })
  } catch (err) {
    if (err?.message === 'Payload too large') return res.status(413).json({ error: 'Payload too large' })
    console.error('[vercel members email error]', err)
    return res.status(500).json({ error: 'Internal server error' })
  }
}
