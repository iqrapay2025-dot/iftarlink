interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>
}

const USER_POS_KEY = 'iftarlink_user_pos_v1'
const POS_MAX_AGE_MS = 24 * 60 * 60 * 1000

let pwaInitialized = false
let deferredPrompt: BeforeInstallPromptEvent | null = null
const installListeners = new Set<(available: boolean) => void>()

function notifyInstallListeners() {
  const available = Boolean(deferredPrompt)
  installListeners.forEach((cb) => {
    try {
      cb(available)
    } catch {
      // ignore listener errors
    }
  })
}

export function initPwaSupport() {
  if (pwaInitialized || typeof window === 'undefined') return
  pwaInitialized = true

  if (window.isSecureContext && 'serviceWorker' in navigator) {
    navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => null)
  }

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault()
    deferredPrompt = e as BeforeInstallPromptEvent
    notifyInstallListeners()
  })

  window.addEventListener('appinstalled', () => {
    deferredPrompt = null
    notifyInstallListeners()
  })
}

export function isStandaloneApp(): boolean {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return false
  return Boolean(
    window.matchMedia?.('(display-mode: standalone)').matches ||
      (navigator as Navigator & { standalone?: boolean }).standalone,
  )
}

export function canTriggerNativeInstall(): boolean {
  return Boolean(deferredPrompt)
}

export function subscribeInstallPrompt(cb: (available: boolean) => void): () => void {
  installListeners.add(cb)
  cb(Boolean(deferredPrompt))
  return () => {
    installListeners.delete(cb)
  }
}

export async function promptNativeInstall(): Promise<{ ok: boolean; outcome?: 'accepted' | 'dismissed' }> {
  if (!deferredPrompt) return { ok: false }
  const promptEvent = deferredPrompt
  try {
    await promptEvent.prompt()
    const choice = await promptEvent.userChoice
    if (choice.outcome === 'accepted') {
      deferredPrompt = null
      notifyInstallListeners()
    }
    return { ok: choice.outcome === 'accepted', outcome: choice.outcome }
  } catch {
    return { ok: false }
  }
}

export function getSavedUserLocation(): { lat: number; lng: number } | null {
  if (typeof window === 'undefined') return null
  try {
    const raw = window.localStorage.getItem(USER_POS_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as { lat?: number; lng?: number; ts?: number }
    if (
      typeof parsed.lat !== 'number' ||
      typeof parsed.lng !== 'number' ||
      !Number.isFinite(parsed.lat) ||
      !Number.isFinite(parsed.lng)
    ) {
      return null
    }
    if (typeof parsed.ts === 'number' && Date.now() - parsed.ts > POS_MAX_AGE_MS) {
      return null
    }
    return { lat: parsed.lat, lng: parsed.lng }
  } catch {
    return null
  }
}

export function clearSavedUserLocation() {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.removeItem(USER_POS_KEY)
  } catch {
    // ignore storage errors
  }
}

function saveUserLocation(lat: number, lng: number) {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(USER_POS_KEY, JSON.stringify({ lat, lng, ts: Date.now() }))
  } catch {
    // ignore storage errors
  }
}

function getCurrentPosOnce(opts: PositionOptions): Promise<GeolocationPosition> {
  return new Promise((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(resolve, reject, opts)
  })
}

export async function requestUserLocation(): Promise<
  { ok: true; lat: number; lng: number } | { ok: false; denied?: boolean; error: string }
> {
  if (typeof window !== 'undefined' && !window.isSecureContext) {
    return { ok: false, error: 'Location access requires a secure HTTPS connection.' }
  }
  if (typeof navigator === 'undefined' || !navigator.geolocation) {
    return { ok: false, error: 'Location is unavailable in this browser — pick any state from the dropdown instead.' }
  }

  try {
    // Stage 1: fast network/Wi-Fi location (works reliably indoors on phones)
    const pos = await getCurrentPosOnce({ enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 })
    const lat = pos.coords.latitude
    const lng = pos.coords.longitude
    saveUserLocation(lat, lng)
    return { ok: true, lat, lng }
  } catch (firstErr) {
    const code = (firstErr as GeolocationPositionError | undefined)?.code
    if (code === 1) {
      return {
        ok: false,
        denied: true,
        error: 'Location permission is blocked. Tap the lock/settings icon in your browser address bar to allow Location, or pick your state from the list.',
      }
    }
    // Stage 2: fallback high-accuracy GPS attempt when position unavailable/timed out
    try {
      const pos2 = await getCurrentPosOnce({ enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 })
      const lat = pos2.coords.latitude
      const lng = pos2.coords.longitude
      saveUserLocation(lat, lng)
      return { ok: true, lat, lng }
    } catch (secondErr) {
      const code2 = (secondErr as GeolocationPositionError | undefined)?.code
      if (code2 === 1) {
        return {
          ok: false,
          denied: true,
          error: 'Location permission is blocked. Allow Location in your browser settings or pick your state from the list.',
        }
      }
      if (code2 === 3) {
        return {
          ok: false,
          error: 'Location lookup timed out — make sure phone GPS/Location is turned on, or pick any state from the dropdown.',
        }
      }
      return {
        ok: false,
        error: 'Location couldn’t be determined right now — make sure device Location is turned on, or pick any state from the dropdown.',
      }
    }
  }
}
