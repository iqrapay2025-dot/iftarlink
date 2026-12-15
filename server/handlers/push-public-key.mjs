import { getPublicVapidKey, isPushConfigured } from '../push.mjs'

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' })
  }
  return res.status(200).json({
    configured: isPushConfigured(),
    publicKey: getPublicVapidKey(),
  })
}
