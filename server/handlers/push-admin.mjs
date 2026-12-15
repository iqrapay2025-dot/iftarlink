import { isVercelAdmin, parseBody, requireSupabaseUser } from './_auth.mjs'
import { deletePushSubscription, isPushConfigured, savePushSubscription, sendPushToAdmins } from '../push.mjs'

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' })
  }

  try {
    if (!(await isVercelAdmin(req))) {
      return res.status(403).json({ error: 'Admin access required' })
    }

    const action = Array.isArray(req.query?.action) ? req.query.action[0] : String(req.query?.action || '')
    const b = await parseBody(req).catch(() => ({}))

    if (action === 'subscribe') {
      if (!isPushConfigured()) {
        return res.status(503).json({ error: 'Web push is not configured on this server yet' })
      }
      const endpoint = String(b?.endpoint || '').trim()
      const p256dh = String(b?.keys?.p256dh || b?.p256dh || '').trim()
      const auth = String(b?.keys?.auth || b?.auth || '').trim()
      if (!endpoint || !p256dh || !auth) {
        return res.status(400).json({ error: 'Valid push subscription endpoint and keys are required' })
      }
      const user = await requireSupabaseUser(req).catch(() => null)
      await savePushSubscription({
        audience: 'admin',
        userId: user?.id || null,
        orgId: null,
        endpoint,
        p256dh,
        auth,
        userAgent: req.headers['user-agent'] || '',
      })
      return res.status(201).json({ ok: true })
    }

    if (action === 'unsubscribe') {
      const endpoint = String(b?.endpoint || '').trim()
      if (!endpoint) return res.status(400).json({ error: 'Subscription endpoint is required' })
      await deletePushSubscription({ endpoint })
      return res.status(200).json({ ok: true })
    }

    if (action === 'test') {
      if (!isPushConfigured()) {
        return res.status(503).json({ error: 'Web push keys are not configured on this server yet' })
      }
      const endpoint = typeof b?.endpoint === 'string' ? b.endpoint.trim() : ''
      const result = await sendPushToAdmins({
        endpoint: endpoint || undefined,
        title: 'IftarLink Admin test alert',
        body: 'Admin push alerts are active. You will hear right away when a mosque submits for review.',
        url: '/admin',
        tag: 'iftarlink-admin-test',
      })
      if (result.attempted === 0) {
        return res.status(400).json({ error: 'Admin push alerts are not enabled on this device yet.' })
      }
      if (result.sent === 0) {
        return res.status(502).json({ error: result.errors?.[0] || 'Admin push delivery failed', ...result })
      }
      return res.status(200).json({ ok: true, ...result })
    }

    return res.status(404).json({ error: 'Unknown admin push action' })
  } catch (err) {
    if (err?.message === 'Payload too large') return res.status(413).json({ error: 'Payload too large' })
    console.error('[vercel push admin error]', err)
    return res.status(500).json({ error: err?.message || 'Admin push failed' })
  }
}
