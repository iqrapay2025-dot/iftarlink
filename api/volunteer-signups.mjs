import { parseBody } from './_auth.mjs'
import { sendVolunteerNotificationEmail } from '../server/email.mjs'

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' })
  }

  try {
    const b = await parseBody(req)
    const emailRes = await sendVolunteerNotificationEmail({
      orgEmail: b.orgEmail,
      orgName: b.orgName,
      volunteerName: b.name || '',
      volunteerPhone: b.phone || '',
      volunteerEmail: b.email || '',
      roleNames: Array.isArray(b.roleNames) ? b.roleNames : [],
    })
    return res.status(201).json({ ok: true, emailSent: emailRes.sent })
  } catch (err) {
    console.error('[vercel volunteer email error]', err)
    return res.status(500).json({ error: err?.message || 'Internal server error' })
  }
}
