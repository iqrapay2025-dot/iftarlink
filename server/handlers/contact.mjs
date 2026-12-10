import { checkRateLimit, getOrigin, parseBody } from './_auth.mjs'
import { sendContactFormEmail } from '../email.mjs'

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' })
  }

  try {
    if (!(await checkRateLimit(req, 'public_contact', 10, 300_000))) {
      return res.status(429).json({ error: 'Too many requests. Please try again shortly.' })
    }
    const b = await parseBody(req)
    const name = String(b?.name || '').trim()
    const email = String(b?.email || '').trim()
    const message = String(b?.message || '').trim()
    const org = String(b?.org || '').trim()

    if (!name || !/^\S+@\S+\.\S+$/.test(email) || message.length < 10) {
      return res.status(400).json({ error: 'Provide your name, a valid email, and a short message' })
    }

    const emailRes = await sendContactFormEmail({ name, org, email, message, appUrl: getOrigin(req) })
    return res.status(200).json({ ok: true, emailSent: emailRes.sent })
  } catch (err) {
    if (err?.message === 'Payload too large') return res.status(413).json({ error: 'Payload too large' })
    console.error('[vercel contact error]', err)
    return res.status(500).json({ error: 'Internal server error' })
  }
}
