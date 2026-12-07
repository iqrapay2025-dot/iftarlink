import { parseBody } from './_auth.mjs'
import { sendPledgeNotificationEmail } from '../server/email.mjs'

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' })
  }

  try {
    const b = await parseBody(req)
    const emailRes = await sendPledgeNotificationEmail({
      orgEmail: b.orgEmail,
      orgName: b.orgName,
      eventName: b.eventName || 'Iftar event',
      item: b.item || 'Food item',
      qty: b.qty,
      unit: b.unit || '',
      donorName: b.anonymous ? 'Anonymous contributor' : String(b.who || '').trim(),
      donorPhone: b.phone || '',
      delivery: b.delivery || 'Drop-off at the centre',
      source: b.source || 'organiser',
    })
    return res.status(201).json({ id: b.id || null, emailSent: emailRes.sent })
  } catch (err) {
    console.error('[vercel contributions email error]', err)
    return res.status(500).json({ error: err?.message || 'Internal server error' })
  }
}
