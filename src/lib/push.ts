import { apiFetch } from './api'

const AUDIENCE_STORAGE_KEY = 'iftarlink_push_audience'

export type PushAudience = 'organiser' | 'community' | 'admin'

export function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4)
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/')
  const rawData = window.atob(base64)
  const buffer = new ArrayBuffer(rawData.length)
  const output = new Uint8Array(buffer)
  for (let i = 0; i < rawData.length; i += 1) {
    output[i] = rawData.charCodeAt(i)
  }
  return output
}

export function isPushSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    'Notification' in window &&
    'serviceWorker' in navigator &&
    'PushManager' in window
  )
}

export function isIosSafariWithoutStandalone(): boolean {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return false
  const ua = navigator.userAgent || ''
  const isIos = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  if (!isIos) return false
  const standalone =
    window.matchMedia?.('(display-mode: standalone)').matches ||
    Boolean((navigator as Navigator & { standalone?: boolean }).standalone)
  return !standalone
}

export async function getCurrentPushSubscription(): Promise<PushSubscription | null> {
  if (!isPushSupported()) return null
  try {
    const reg =
      (await navigator.serviceWorker.getRegistration('/sw.js')) ||
      (await navigator.serviceWorker.getRegistration())
    if (!reg) return null
    return await reg.pushManager.getSubscription()
  } catch {
    return null
  }
}

function setStoredAudience(audience: PushAudience | null) {
  if (typeof window === 'undefined') return
  try {
    if (audience) window.localStorage.setItem(AUDIENCE_STORAGE_KEY, audience)
    else window.localStorage.removeItem(AUDIENCE_STORAGE_KEY)
  } catch {
    // ignore storage errors
  }
}

export function getStoredPushAudience(): PushAudience | null {
  if (typeof window === 'undefined') return null
  try {
    const v = window.localStorage.getItem(AUDIENCE_STORAGE_KEY)
    return v === 'organiser' || v === 'community' || v === 'admin' ? v : null
  } catch {
    return null
  }
}

async function resolvePublicVapidKey(): Promise<string> {
  const fromEnv = (import.meta.env.VITE_VAPID_PUBLIC_KEY as string | undefined)?.trim() || ''
  if (fromEnv) return fromEnv
  const res = await fetch('/api/push/public-key')
  const json = (await res.json().catch(() => null)) as { publicKey?: string } | null
  return String(json?.publicKey || '').trim()
}

function mapPushError(err: unknown): { blocked?: boolean; error: string } {
  const name = err instanceof Error ? err.name : ''
  const msg = err instanceof Error ? err.message : String(err || '')
  const lower = `${name} ${msg}`.toLowerCase()

  if (name === 'NotAllowedError' || lower.includes('permission') || lower.includes('denied')) {
    return {
      blocked: true,
      error: 'Notifications are blocked in your browser settings for this site.',
    }
  }
  if (
    name === 'AbortError' ||
    lower.includes('push service error') ||
    lower.includes('registration failed') ||
    lower.includes('push service')
  ) {
    return {
      error:
        'Browser push isn’t available in this preview window or browser mode — open IftarLink in Chrome, Edge, Firefox, or Safari (Add to Home Screen on iPhone).',
    }
  }
  if (lower.includes('sw-timeout') || lower.includes('service worker')) {
    return {
      error: 'Could not connect to browser notifications right now. Try opening IftarLink in a regular browser tab.',
    }
  }
  return {
    error: msg || 'Could not enable notifications in this browser.',
  }
}

async function waitForServiceWorkerReady(timeoutMs = 8000): Promise<ServiceWorkerRegistration> {
  let timer: number | undefined
  try {
    return await Promise.race([
      navigator.serviceWorker.ready,
      new Promise<never>((_, reject) => {
        timer = window.setTimeout(() => reject(new Error('sw-timeout')), timeoutMs)
      }),
    ])
  } finally {
    if (timer !== undefined) window.clearTimeout(timer)
  }
}

async function acquireBrowserSubscription(): Promise<
  | { ok: true; subscription: PushSubscription }
  | { ok: false; blocked?: boolean; error: string }
> {
  if (!isPushSupported()) {
    return { ok: false, error: 'This browser does not support web push notifications.' }
  }

  try {
    const permission = Notification.permission === 'granted' ? 'granted' : await Notification.requestPermission()
    if (permission !== 'granted') {
      return {
        ok: false,
        blocked: permission === 'denied',
        error:
          permission === 'denied'
            ? 'Notifications are blocked in your browser settings for this site.'
            : 'Notification permission was dismissed.',
      }
    }

    const publicKey = await resolvePublicVapidKey()
    if (!publicKey) {
      return { ok: false, error: 'Push keys are not configured on the server yet.' }
    }

    await navigator.serviceWorker.register('/sw.js')
    const reg = await waitForServiceWorkerReady(8000)

    const applicationServerKey = urlBase64ToUint8Array(publicKey)
    let sub = await reg.pushManager.getSubscription()
    if (!sub) {
      try {
        sub = await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey,
        })
      } catch (subErr) {
        const errName = subErr instanceof Error ? subErr.name : ''
        if (errName === 'InvalidStateError') {
          const stale = await reg.pushManager.getSubscription().catch(() => null)
          if (stale) await stale.unsubscribe().catch(() => null)
          sub = await reg.pushManager.subscribe({
            userVisibleOnly: true,
            applicationServerKey,
          })
        } else {
          throw subErr
        }
      }
    }

    return { ok: true, subscription: sub }
  } catch (err) {
    return { ok: false, ...mapPushError(err) }
  }
}

export async function enablePushNotifications(): Promise<{ ok: boolean; blocked?: boolean; error?: string }> {
  const acquired = await acquireBrowserSubscription()
  if (!acquired.ok) return acquired
  try {
    await apiFetch('/api/push/subscribe', {
      method: 'POST',
      body: JSON.stringify(acquired.subscription.toJSON()),
    })
    setStoredAudience('organiser')
    return { ok: true }
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Could not save notification subscription' }
  }
}

export async function disablePushNotifications(): Promise<void> {
  const sub = await getCurrentPushSubscription()
  setStoredAudience(null)
  if (!sub) return
  await apiFetch('/api/push/unsubscribe', {
    method: 'POST',
    body: JSON.stringify({ endpoint: sub.endpoint }),
  }).catch(() => null)
  await sub.unsubscribe().catch(() => null)
}

export async function sendTestPushNotification(): Promise<{ sent: number; attempted: number }> {
  const sub = await getCurrentPushSubscription()
  return apiFetch<{ ok: boolean; sent: number; attempted: number }>('/api/push/test', {
    method: 'POST',
    body: JSON.stringify({ endpoint: sub?.endpoint || '' }),
  })
}

export async function enableCommunityPush(): Promise<{ ok: boolean; blocked?: boolean; error?: string }> {
  const acquired = await acquireBrowserSubscription()
  if (!acquired.ok) return acquired
  try {
    const res = await fetch('/api/push/community/subscribe', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(acquired.subscription.toJSON()),
    })
    if (!res.ok) {
      const err = await res.json().catch(() => null)
      return { ok: false, error: err?.error || 'Could not enable iftar alerts' }
    }
    setStoredAudience('community')
    return { ok: true }
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Could not connect to alert service' }
  }
}

export async function disableCommunityPush(): Promise<void> {
  const sub = await getCurrentPushSubscription()
  setStoredAudience(null)
  if (!sub) return
  await fetch('/api/push/community/unsubscribe', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ endpoint: sub.endpoint }),
  }).catch(() => null)
  await sub.unsubscribe().catch(() => null)
}

export async function enableAdminPush(adminKey?: string): Promise<{ ok: boolean; blocked?: boolean; error?: string }> {
  const acquired = await acquireBrowserSubscription()
  if (!acquired.ok) return acquired
  try {
    await apiFetch('/api/push/admin/subscribe', {
      method: 'POST',
      headers: adminKey ? { 'x-admin-key': adminKey } : undefined,
      body: JSON.stringify(acquired.subscription.toJSON()),
    })
    setStoredAudience('admin')
    return { ok: true }
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Could not enable admin push alerts' }
  }
}

export async function disableAdminPush(adminKey?: string): Promise<void> {
  const sub = await getCurrentPushSubscription()
  setStoredAudience(null)
  if (!sub) return
  await apiFetch('/api/push/admin/unsubscribe', {
    method: 'POST',
    headers: adminKey ? { 'x-admin-key': adminKey } : undefined,
    body: JSON.stringify({ endpoint: sub.endpoint }),
  }).catch(() => null)
  await sub.unsubscribe().catch(() => null)
}

export async function sendAdminTestPush(adminKey?: string): Promise<{ sent: number; attempted: number }> {
  const sub = await getCurrentPushSubscription()
  return apiFetch<{ ok: boolean; sent: number; attempted: number }>('/api/push/admin/test', {
    method: 'POST',
    headers: adminKey ? { 'x-admin-key': adminKey } : undefined,
    body: JSON.stringify({ endpoint: sub?.endpoint || '' }),
  })
}
