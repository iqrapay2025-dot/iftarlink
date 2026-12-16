import { isSupabaseEnabled, supabase } from './supabase'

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
  '/api/admin-notify',
  '/api/donor-notify',
  '/api/event-published-notify',
])

export function syncApi(path: string, method: 'POST' | 'PATCH' | 'DELETE', body?: unknown) {
  if ((isSupabaseEnabled || !import.meta.env.DEV) && !PROD_EMAIL_ENDPOINTS.has(path)) {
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
const ALLOWED_PROOF_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp', 'application/pdf'])
const MAX_LOGO_BYTES = 2 * 1024 * 1024

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => {
      if (typeof reader.result === 'string') resolve(reader.result)
      else reject(new Error('Could not read the selected file'))
    }
    reader.onerror = () => reject(new Error('Could not read the selected file'))
    reader.readAsDataURL(file)
  })
}

/** Validate and read a PNG/JPG/WebP logo file (up to 2 MB) into a data URL. */
export function readLogoFile(file: File): Promise<string> {
  if (!ALLOWED_LOGO_TYPES.has(file.type)) {
    return Promise.reject(new Error('Please upload a PNG, JPG, or WebP image'))
  }
  if (file.size === 0 || file.size > MAX_LOGO_BYTES) {
    return Promise.reject(new Error('Image size must be under 2 MB'))
  }
  return readFileAsDataUrl(file)
}

/**
 * Upload an organisation asset (logo, flyer, event flyer, or verification proof)
 * to Supabase Storage when configured, falling back to a validated data URL.
 */
export async function uploadOrgAsset(
  file: File,
  kind: 'logo' | 'flyer' | 'event-flyer' | 'proof',
  orgId?: string | null,
): Promise<string> {
  const allowed = kind === 'proof' ? ALLOWED_PROOF_TYPES : ALLOWED_LOGO_TYPES
  if (!allowed.has(file.type)) {
    throw new Error(kind === 'proof' ? 'Please upload a PNG, JPG, WebP image or PDF' : 'Please upload a PNG, JPG, or WebP image')
  }
  if (file.size === 0 || file.size > MAX_LOGO_BYTES) {
    throw new Error('File size must be under 2 MB')
  }

  if (isSupabaseEnabled && supabase && orgId) {
    const ext = file.type === 'image/png' ? 'png' : file.type === 'image/webp' ? 'webp' : file.type === 'application/pdf' ? 'pdf' : 'jpg'
    const bucket = kind === 'proof' ? 'verification-docs' : 'public-assets'
    const objectPath = `${orgId}/${kind}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}.${ext}`
    try {
      const { error } = await supabase.storage.from(bucket).upload(objectPath, file, {
        contentType: file.type,
        upsert: true,
      })
      if (!error) {
        if (bucket === 'public-assets') {
          const { data } = supabase.storage.from(bucket).getPublicUrl(objectPath)
          if (data?.publicUrl) return data.publicUrl
        } else {
          return `storage://verification-docs/${objectPath}`
        }
      }
    } catch {
      // Fallback safely to base64 data URL if storage bucket/policy isn't applied yet
    }
  }

  return readFileAsDataUrl(file)
}

/** Resolve a private `storage://verification-docs/...` reference into a short-lived signed URL. */
export async function resolvePrivateAssetUrl(ref: string): Promise<string> {
  if (!ref || !ref.startsWith('storage://verification-docs/') || !isSupabaseEnabled || !supabase) {
    return ref
  }
  const objectPath = ref.slice('storage://verification-docs/'.length)
  try {
    const { data } = await supabase.storage.from('verification-docs').createSignedUrl(objectPath, 3600)
    return data?.signedUrl || ref
  } catch {
    return ref
  }
}
