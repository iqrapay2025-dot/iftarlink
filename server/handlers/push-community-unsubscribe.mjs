import { parseBody } from './_auth.mjs'
import { deletePushSubscription } from '../push.mjs'

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' })
  }

  try {
    const b = await parseBody(req)
    const endpoint = String(b?.endpoint || '').trim()
    if (!endpoint) {
      return res.status(400).json({ error: 'Subscription endpoint is required' })
    }
    await deletePushSubscription({ endpoint })
    return res.status(200).json({ ok: true })
  } catch (err) {
    if (err?.message === 'Payload too large') return res.status(413).json({ error: 'Payload too large' })
    console.error('[vercel push community unsubscribe error]', err)
    return res.status(500).json({ error: 'Could not disable iftar alerts' })
  }
}
