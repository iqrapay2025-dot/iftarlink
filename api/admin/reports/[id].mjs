import { isVercelAdmin } from '../../../_auth.mjs'

export default async function handler(req, res) {
  if (req.method !== 'DELETE') {
    return res.status(405).json({ error: 'Method not allowed' })
  }

  if (!(await isVercelAdmin(req))) {
    return res.status(403).json({ error: 'Admin access required' })
  }

  return res.status(200).json({ ok: true })
}
