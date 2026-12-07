import { parseBody } from './_auth.mjs'
import { sendFinancialNotificationEmail } from '../server/email.mjs'

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' })
  }

  try {
    const b = await parseBody(req)
    const emailRes = await sendFinancialNotificationEmail({
      orgEmail: b.orgEmail,
      orgName: b.orgName,
      amount: b.amount,
      currency: b.currency || '₦',
      method: b.method,
      status: b.status || 'received',
      donorName: String(b.who || '').trim(),
      note: b.note || '',
    })
    return res.status(201).json({ id: b.id || null, emailSent: emailRes.sent })
  } catch (err) {
    console.error('[vercel financials email error]', err)
    return res.status(500).json({ error: err?.message || 'Internal server error' })
  }
}
