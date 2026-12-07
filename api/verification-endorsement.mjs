import { getOrigin, parseBody } from './_auth.mjs'
import { sendLeadershipEndorsementEmail } from '../server/email.mjs'

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' })
  }

  try {
    const b = await parseBody(req)
    const emailRes = await sendLeadershipEndorsementEmail({
      toEmail: b.treasurerEmail,
      toName: b.treasurerName,
      orgName: b.orgName,
      imamName: b.imamName,
      imamPhone: b.imamPhone,
      regRef: b.regRef,
      bankSummary: b.bankSummary,
      appUrl: b.appUrl || getOrigin(req),
    })
    return res.status(200).json({ ok: true, emailSent: emailRes.sent })
  } catch (err) {
    console.error('[vercel endorsement email error]', err)
    return res.status(500).json({ error: err?.message || 'Internal server error' })
  }
}
