import { isEmailConfigured } from '../server/email.mjs'
import { isSupabaseAdminConfigured } from '../server/supabaseAdmin.mjs'

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' })
  }
  return res.status(200).json({
    ok: true,
    runtime: 'vercel',
    emailConfigured: isEmailConfigured(),
    supabaseAdminConfigured: isSupabaseAdminConfigured(),
    timestamp: new Date().toISOString(),
  })
}
