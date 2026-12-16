import { getOrigin, parseBody, requireActiveOrgMember } from './_auth.mjs'
import { sendFinancialNotificationEmail } from '../email.mjs'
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
    let currency = ''
    if (isSupabaseAdminConfigured()) {
      const ctx = await requireActiveOrgMember(req)
      if (!ctx) return res.status(401).json({ error: 'Authentication required' })
      orgId = ctx.member?.organisation_id || ''
      orgEmail = ctx.member?.organisations?.email || ''
      orgName = ctx.member?.organisations?.name || ''
      currency = ctx.member?.organisations?.currency || ''
    } else if (process.env.VERCEL === '1') {
      return res.status(503).json({ error: 'Server authentication not configured' })
    }

    const b = await parseBody(req)
    if (orgId && !(await isOrgPrefEnabled(orgId, 'pledge'))) {
      return res.status(201).json({ id: b.id || null, emailSent: false })
    }
    const recipients = orgId ? await getOrgNotificationRecipients(orgId, orgEmail || b.orgEmail) : (orgEmail || b.orgEmail)
    const emailRes = await sendFinancialNotificationEmail({
      orgEmail: recipients,
      orgName: orgName || b.orgName,
      amount: b.amount,
      currency: currency || b.currency || 'NGN',
      method: b.method,
      status: b.status || 'received',
      donorName: String(b.who || '').trim() || 'Anonymous contributor',
      note: b.note || '',
      appUrl: b.appUrl || getOrigin(req),
    })
    return res.status(201).json({ id: b.id || null, emailSent: emailRes.sent })
  } catch (err) {
    if (err?.message === 'Payload too large') return res.status(413).json({ error: 'Payload too large' })
    console.error('[vercel financials email error]', err)
    return res.status(500).json({ error: 'Internal server error' })
  }
}
