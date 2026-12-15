import { parseBody, requireActiveOrgMember } from './_auth.mjs'
import { isPushConfigured, savePushSubscription } from '../push.mjs'

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' })
  }

  try {
    if (!isPushConfigured()) {
      return res.status(503).json({ error: 'Web push is not configured on this server yet' })
    }
    const ctx = await requireActiveOrgMember(req)
    if (!ctx) return res.status(401).json({ error: 'Authentication required' })

    const b = await parseBody(req)
    const endpoint = String(b?.endpoint || '').trim()
    const p256dh = String(b?.keys?.p256dh || b?.p256dh || '').trim()
    const auth = String(b?.keys?.auth || b?.auth || '').trim()

    if (!endpoint || !p256dh || !auth) {
      return res.status(400).json({ error: 'Valid push subscription endpoint and keys are required' })
    }

    await savePushSubscription({
      userId: ctx.user.id,
      orgId: ctx.member.organisation_id,
      endpoint,
      p256dh,
      auth,
      userAgent: req.headers['user-agent'] || '',
    })

    return res.status(201).json({ ok: true })
  } catch (err) {
    if (err?.message === 'Payload too large') return res.status(413).json({ error: 'Payload too large' })
    console.error('[vercel push subscribe error]', err)
    return res.status(500).json({ error: err?.message || 'Could not save push subscription' })
  }
}
