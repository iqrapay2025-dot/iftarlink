import { supabase } from './supabase'

async function getAuthHeaders(): Promise<Record<string, string>> {
  if (!supabase) return {}
  try {
    const { data } = await supabase.auth.getSession()
    const token = data?.session?.access_token
    return token ? { Authorization: `Bearer ${token}` } : {}
  } catch {
    return {}
  }
}

export async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const authHeaders = await getAuthHeaders()
  const res = await fetch(path, {
    credentials: 'include',
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...authHeaders,
      ...(init?.headers || {}),
    },
  })
  if (!res.ok) {
    let message = `Request failed (${res.status})`
    try {
      const data = await res.json()
      if (data?.error) message = String(data.error)
    } catch {
      // ignore non-json error body
    }
    throw new Error(message)
  }
  return (await res.json()) as T
}

const PROD_EMAIL_ENDPOINTS = new Set([
  '/api/members',
  '/api/contributions',
  '/api/financials',
  '/api/volunteer-signups',
  '/api/verification-endorsement',
])

export function syncApi(path: string, method: 'POST' | 'PATCH' | 'DELETE', body?: unknown) {
  if (!import.meta.env.DEV && !PROD_EMAIL_ENDPOINTS.has(path)) {
    return Promise.resolve()
  }

  return apiFetch(path, {
    method,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  }).catch((err) => {
    // Keep optimistic workspace flow resilient if an optional notification endpoint fails
    console.warn(`[syncApi ${method} ${path}]`, err?.message || err)
  })
}

const ALLOWED_LOGO_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp'])
const MAX_LOGO_BYTES = 2 * 1024 * 1024

/** Validate and read a PNG/JPG/WebP logo file (up to 2 MB) into a data URL. */
export function readLogoFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!ALLOWED_LOGO_TYPES.has(file.type)) {
      reject(new Error('Please upload a PNG, JPG, or WebP image'))
      return
    }
    if (file.size === 0 || file.size > MAX_LOGO_BYTES) {
      reject(new Error('Image size must be under 2 MB'))
      return
    }
    const reader = new FileReader()
    reader.onload = () => {
      if (typeof reader.result === 'string') resolve(reader.result)
      else reject(new Error('Could not read the selected image'))
    }
    reader.onerror = () => reject(new Error('Could not read the selected image'))
    reader.readAsDataURL(file)
  })
}
