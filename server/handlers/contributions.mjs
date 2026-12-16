import { getOrigin, parseBody, requireActiveOrgMember } from './_auth.mjs'
import { sendPledgeNotificationEmail } from '../email.mjs'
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
    if (orgId && !(await isOrgPrefEnabled(orgId, 'pledge'))) {
      return res.status(201).json({ id: b.id || null, emailSent: false })
    }
    const recipients = orgId ? await getOrgNotificationRecipients(orgId, orgEmail || b.orgEmail) : (orgEmail || b.orgEmail)
    const emailRes = await sendPledgeNotificationEmail({
      orgEmail: recipients,
      orgName: orgName || b.orgName,
      eventName: b.eventName || 'Iftar event',
      item: b.item || 'Food item',
      qty: b.qty,
      unit: b.unit || '',
      donorName: String(b.who || '').trim() || 'Anonymous contributor',
      donorPhone: b.phone || '',
      delivery: b.delivery || 'Drop-off at the centre',
      source: b.source || 'organiser',
      appUrl: b.appUrl || getOrigin(req),
    })
    return res.status(201).json({ id: b.id || null, emailSent: emailRes.sent })
  } catch (err) {
    if (err?.message === 'Payload too large') return res.status(413).json({ error: 'Payload too large' })
    console.error('[vercel contributions email error]', err)
    return res.status(500).json({ error: 'Internal server error' })
  }
}
