import { getOrigin, parseBody } from './_auth.mjs'
import { sendCommitteeInviteEmail } from '../server/email.mjs'

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' })
  }

  try {
    const b = await parseBody(req)
    if (!b?.email) {
      return res.status(400).json({ error: 'Recipient email is required' })
    }
    const emailRes = await sendCommitteeInviteEmail({
      toEmail: b.email,
      toName: b.name || '',
      orgName: b.orgName,
      roleName: b.roleName || b.roleId,
      inviterName: b.inviterName,
      appUrl: b.appUrl || getOrigin(req),
    })
    return res.status(201).json({ id: b.id || null, emailSent: emailRes.sent })
  } catch (err) {
    console.error('[vercel members email error]', err)
    return res.status(500).json({ error: err?.message || 'Internal server error' })
  }
}
