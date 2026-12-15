import { getOrigin, parseBody, requireActiveOrgMember } from './_auth.mjs'
import { sendAdminOrgNotificationEmail } from '../email.mjs'
import { sendPushToAdmins } from '../push.mjs'
import { isSupabaseAdminConfigured } from '../supabaseAdmin.mjs'

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' })
  }

  try {
    let orgName = ''
    let orgEmail = ''
    if (isSupabaseAdminConfigured()) {
      const ctx = await requireActiveOrgMember(req)
      if (!ctx) return res.status(401).json({ error: 'Authentication required' })
      orgName = ctx.member?.organisations?.name || ''
      orgEmail = ctx.member?.organisations?.email || ''
    } else if (process.env.VERCEL === '1') {
      return res.status(503).json({ error: 'Server authentication not configured' })
    }

    const b = await parseBody(req)
    const kind = b?.kind === 'verification_submitted' ? 'verification_submitted' : 'new_org'
    const finalOrgName = String(b?.orgName || orgName || 'A mosque / organisation').trim()
    const city = String(b?.city || '').trim()
    const state = String(b?.state || '').trim()
    const country = String(b?.country || '').trim()
    const appUrl = getOrigin(req)

    const [emailRes, pushRes] = await Promise.all([
      sendAdminOrgNotificationEmail({
        kind,
        orgName: finalOrgName,
        city,
        state,
        country,
        email: String(b?.email || orgEmail || '').trim(),
        phone: String(b?.phone || '').trim(),
        bankSummary: String(b?.bankSummary || '').trim(),
        appUrl,
      }),
      sendPushToAdmins({
        title: kind === 'verification_submitted' ? 'Verification submitted for review' : 'New mosque registered',
        body:
          kind === 'verification_submitted'
            ? `${finalOrgName}${city ? ` (${city})` : ''} is ready for Admin approval.`
            : `${finalOrgName}${city ? ` (${city})` : ''} just completed registration.`,
        url: '/admin',
        tag: `admin-${kind}-${finalOrgName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
      }),
    ])

    return res.status(200).json({ ok: true, emailSent: emailRes.sent, pushSent: pushRes.sent })
  } catch (err) {
    if (err?.message === 'Payload too large') return res.status(413).json({ error: 'Payload too large' })
    console.error('[vercel admin notify error]', err)
    return res.status(500).json({ error: 'Could not notify admin' })
  }
}
