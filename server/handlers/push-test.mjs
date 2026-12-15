import { parseBody, requireActiveOrgMember } from './_auth.mjs'
import { isPushConfigured, sendPushToUser } from '../push.mjs'

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' })
  }

  try {
    if (!isPushConfigured()) {
      return res.status(503).json({ error: 'Web push keys are not configured on this server yet' })
    }
    const ctx = await requireActiveOrgMember(req)
    if (!ctx) return res.status(401).json({ error: 'Authentication required' })

    const b = await parseBody(req).catch(() => ({}))
    const endpoint = typeof b?.endpoint === 'string' ? b.endpoint.trim() : ''
    const orgName = ctx.member?.organisations?.name || 'IftarLink'

    const result = await sendPushToUser({
      userId: ctx.user.id,
      orgId: ctx.member.organisation_id,
      endpoint: endpoint || undefined,
      title: 'IftarLink test notification',
      body: `Push notifications are working for ${orgName}.`,
      url: '/app/settings?tab=notif',
      tag: 'iftarlink-test',
    })

    if (result.attempted === 0) {
      return res.status(400).json({ error: 'This device is not subscribed yet. Turn on the switch first.' })
    }
    if (result.sent === 0) {
      return res.status(502).json({
        error: result.errors?.[0] || 'Push delivery failed — re-enable notifications on this device.',
        ...result,
      })
    }

    return res.status(200).json({ ok: true, ...result })
  } catch (err) {
    console.error('[vercel push test error]', err)
    return res.status(500).json({ error: 'Could not send test push notification' })
  }
}
