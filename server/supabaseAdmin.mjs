import { createClient } from '@supabase/supabase-js'

let cachedClient = null

export function isSupabaseAdminConfigured() {
  if (process.env.IFTARLINK_DB_PATH) return false
  const url = String(process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').trim()
  const key = String(process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim()
  return Boolean(url && key)
}

export function getSupabaseAdmin() {
  if (!isSupabaseAdminConfigured()) return null
  if (cachedClient) return cachedClient

  const url = String(process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').trim()
  const key = String(process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim()
  cachedClient = createClient(url, key, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  })
  return cachedClient
}
