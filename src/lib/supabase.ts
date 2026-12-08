import { createClient } from '@supabase/supabase-js'

const supabaseUrl = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim() || ''
const supabaseKey = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim() || ''
const SITE_URL = typeof window !== 'undefined' ? window.location.origin : 'https://iftarlink.vercel.app'

export const isSupabaseEnabled = Boolean(supabaseUrl && supabaseKey)

export const supabase = isSupabaseEnabled
  ? createClient(supabaseUrl, supabaseKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
  : null

export async function sbSignUp(name: string, email: string, password: string) {
  if (!supabase) return { data: null, error: null }
  return supabase.auth.signUp({
    email: email.trim().toLowerCase(),
    password,
    options: {
      data: { full_name: name.trim() },
      emailRedirectTo: `${SITE_URL}/onboarding`,
    },
  })
}

export async function sbSignIn(email: string, password: string) {
  if (!supabase) return { data: null, error: null }
  return supabase.auth.signInWithPassword({
    email: email.trim().toLowerCase(),
    password,
  })
}

export async function sbSignOut() {
  if (!supabase) return { error: null }
  return supabase.auth.signOut()
}

export async function sbResetPassword(email: string) {
  if (!supabase) return { data: null, error: null }
  return supabase.auth.resetPasswordForEmail(email.trim().toLowerCase(), {
    redirectTo: `${SITE_URL}/reset-password`,
  })
}

export async function sbUpdatePassword(password: string) {
  if (!supabase) return { data: null, error: { message: 'Authentication service is not configured' } }
  return supabase.auth.updateUser({ password })
}

export async function sbResendConfirmation(email: string) {
  if (!supabase) return { data: null, error: { message: 'Authentication service is not configured' } }
  return supabase.auth.resend({
    type: 'signup',
    email: email.trim().toLowerCase(),
    options: { emailRedirectTo: `${SITE_URL}/onboarding` },
  })
}
