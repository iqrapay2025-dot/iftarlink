import { getOrigin, parseBody, requireActiveOrgMember } from './_auth.mjs'
import { sendVolunteerNotificationEmail } from '../email.mjs'
import { getOrgNotificationRecipients } from '../orgRecipients.mjs'
import { isOrgPrefEnabled } from '../push.mjs'
import { isSupabaseAdminConfigured } from '../supabaseAdmin.mjs'

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' })
  }

  try {
    let orgId = ''
    let orgEmail = ''
    let orgName = ''
    if (isSupabaseAdminConfigured()) {
      const ctx = await requireActiveOrgMember(req)
      if (!ctx) return res.status(401).json({ error: 'Authentication required' })
      orgId = ctx.member?.organisation_id || ''
      orgEmail = ctx.member?.organisations?.email || ''
      orgName = ctx.member?.organisations?.name || ''
    } else if (process.env.VERCEL === '1') {
      return res.status(503).json({ error: 'Server authentication not configured' })
    }

    const b = await parseBody(req)
    const orgAllowed = !orgId || (await isOrgPrefEnabled(orgId, 'volunteer'))
    const recipients = orgAllowed ? (orgId ? await getOrgNotificationRecipients(orgId, orgEmail || b.orgEmail) : (orgEmail || b.orgEmail)) : []
    const emailRes = orgAllowed || b.email
      ? await sendVolunteerNotificationEmail({
          orgEmail: recipients,
          orgName: orgName || b.orgName,
          volunteerName: b.name || '',
          volunteerPhone: b.phone || '',
          volunteerEmail: b.email || '',
          roleNames: Array.isArray(b.roleNames) ? b.roleNames : [],
          appUrl: b.appUrl || getOrigin(req),
        })
      : { sent: false }
    return res.status(201).json({ ok: true, emailSent: emailRes.sent })
  } catch (err) {
    if (err?.message === 'Payload too large') return res.status(413).json({ error: 'Payload too large' })
    console.error('[vercel volunteer email error]', err)
    return res.status(500).json({ error: 'Internal server error' })
  }
}
