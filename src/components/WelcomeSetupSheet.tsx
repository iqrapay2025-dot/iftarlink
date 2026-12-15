import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Bell, CheckCircle2, Download, LocateFixed, Share, Smartphone, X } from 'lucide-react'
import { Button, cn, useToast } from './ui'
import {
  enableCommunityPush,
  getCurrentPushSubscription,
  getStoredPushAudience,
  isIosSafariWithoutStandalone,
  isPushSupported,
} from '../lib/push'
import {
  getSavedUserLocation,
  isStandaloneApp,
  promptNativeInstall,
  requestUserLocation,
  subscribeInstallPrompt,
} from '../lib/pwa'

const STORAGE_KEY = 'iftarlink_welcome_sheet_v1'

type Step = 1 | 2 | 3

export function WelcomeSetupSheet() {
  const toast = useToast()
  const [visible, setVisible] = useState(false)
  const [step, setStep] = useState<Step>(1)
  const [busy, setBusy] = useState(false)
  const [feedback, setFeedback] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null)
  const [canInstall, setCanInstall] = useState(false)
  const [standalone] = useState(() => isStandaloneApp())
  const [iosNeedsInstall] = useState(() => isIosSafariWithoutStandalone())
  const [pushSupported] = useState(() => isPushSupported())
  const advanceTimerRef = useRef<number | null>(null)

  useEffect(() => subscribeInstallPrompt(setCanInstall), [])

  useEffect(() => {
    return () => {
      if (advanceTimerRef.current !== null) window.clearTimeout(advanceTimerRef.current)
    }
  }, [])

  useEffect(() => {
    if (typeof window === 'undefined') return
    try {
      if (window.localStorage.getItem(STORAGE_KEY) === '1') return
    } catch {
      // ignore storage errors
    }

    let cancelled = false
    const timer = window.setTimeout(() => {
      void (async () => {
        const sub = pushSupported ? await getCurrentPushSubscription().catch(() => null) : null
        if (cancelled) return
        const pushDone = Boolean(
          sub &&
            typeof Notification !== 'undefined' &&
            Notification.permission === 'granted' &&
            (getStoredPushAudience() === 'community' || getStoredPushAudience() === null),
        )
        const locDone = Boolean(getSavedUserLocation())
        const appDone = isStandaloneApp()

        if (pushDone && locDone && appDone) {
          try {
            window.localStorage.setItem(STORAGE_KEY, '1')
          } catch {
            // ignore
          }
          return
        }

        if (!pushDone) setStep(1)
        else if (!locDone) setStep(2)
        else setStep(3)
        setVisible(true)
      })()
    }, 1500)

    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [pushSupported])

  const dismiss = () => {
    if (advanceTimerRef.current !== null) {
      window.clearTimeout(advanceTimerRef.current)
      advanceTimerRef.current = null
    }
    setVisible(false)
    try {
      window.localStorage.setItem(STORAGE_KEY, '1')
    } catch {
      // ignore storage errors
    }
  }

  const goStep = (next: Step) => {
    if (advanceTimerRef.current !== null) {
      window.clearTimeout(advanceTimerRef.current)
      advanceTimerRef.current = null
    }
    setFeedback(null)
    setStep(next)
  }

  const handleAllowPush = async () => {
    setBusy(true)
    setFeedback(null)
    try {
      const res = await enableCommunityPush()
      if (res.ok) {
        setFeedback({ tone: 'ok', text: 'You’re all set! We’ll notify you as soon as a new iftar is approved.' })
        toast('Iftar alerts enabled on this device')
        advanceTimerRef.current = window.setTimeout(() => goStep(2), 950)
      } else {
        setFeedback({ tone: 'err', text: res.error || 'Could not enable alerts on this browser.' })
      }
    } finally {
      setBusy(false)
    }
  }

  const handleAllowLocation = async () => {
    setBusy(true)
    setFeedback(null)
    try {
      const res = await requestUserLocation()
      if (res.ok) {
        setFeedback({ tone: 'ok', text: 'Location saved! Near me on Explore Iftars will show the closest mosques.' })
        toast('Location enabled for nearby iftars')
        advanceTimerRef.current = window.setTimeout(() => goStep(3), 950)
      } else {
        setFeedback({ tone: 'err', text: res.error })
      }
    } finally {
      setBusy(false)
    }
  }

  const handleInstallApp = async () => {
    setBusy(true)
    setFeedback(null)
    try {
      const res = await promptNativeInstall()
      if (res.ok) {
        toast('IftarLink installed on your device!')
        dismiss()
      } else {
        setFeedback({
          tone: 'err',
          text: 'Open your browser menu (⋮) and tap “Install app” or “Add to Home screen” anytime.',
        })
      }
    } finally {
      setBusy(false)
    }
  }

  if (!visible || typeof document === 'undefined') return null

  return createPortal(
    <div
      role="dialog"
      aria-modal="false"
      aria-label="Quick setup for IftarLink"
      className="fixed inset-x-0 bottom-0 sm:inset-auto sm:bottom-5 sm:right-5 z-50 sm:w-[25.5rem] pointer-events-auto anim-rise"
    >
      <div className="bg-white border-t sm:border border-sand-200 rounded-t-2xl sm:rounded-2xl shadow-pop p-4 sm:p-5 pb-[calc(1rem+env(safe-area-inset-bottom))] space-y-3.5">
        {/* Top bar: progress + close */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <span className="inline-flex items-center rounded-full bg-gold-100 text-pine-900 px-2.5 py-0.5 text-[11px] font-bold">
              Step {step} of 3
            </span>
            <div className="flex items-center gap-1" aria-hidden="true">
              {([1, 2, 3] as Step[]).map((n) => (
                <span
                  key={n}
                  className={cn(
                    'h-1.5 rounded-full transition-all',
                    n === step ? 'w-5 bg-pine-900' : n < step ? 'w-2.5 bg-pine-600' : 'w-2.5 bg-sand-200',
                  )}
                />
              ))}
            </div>
          </div>
          <button
            type="button"
            aria-label="Close setup prompt"
            onClick={dismiss}
            className="p-1.5 -mr-1 rounded-full text-muted hover:text-ink hover:bg-ivory-100 transition-colors"
          >
            <X size={16} />
          </button>
        </div>

        {/* Step 1: Notifications */}
        {step === 1 && (
          <div className="space-y-3">
            <div className="flex items-start gap-3">
              <span className="size-10 rounded-xl bg-pine-900 text-gold-400 flex items-center justify-center shrink-0">
                <Bell size={19} />
              </span>
              <div className="min-w-0">
                <h2 className="text-base font-bold text-ink leading-snug">Get alerted when a new iftar is approved</h2>
                <p className="text-xs text-muted mt-1 leading-relaxed">
                  Know straight away when a verified mosque goes live so you can donate for the reward or come eat.
                </p>
              </div>
            </div>

            {feedback && (
              <div
                role={feedback.tone === 'err' ? 'alert' : 'status'}
                className={cn(
                  'rounded-lg px-3 py-2 text-xs border flex items-start gap-2',
                  feedback.tone === 'ok'
                    ? 'bg-pine-50 border-pine-200 text-pine-900'
                    : 'bg-clay-50/80 border-clay-200 text-clay-800',
                )}
              >
                {feedback.tone === 'ok' && <CheckCircle2 size={14} className="text-pine-700 shrink-0 mt-0.5" />}
                <span>{feedback.text}</span>
              </div>
            )}

            {iosNeedsInstall ? (
              <div className="rounded-lg bg-ivory-100 border border-sand-200 px-3 py-2.5 text-xs text-ink space-y-1">
                <p className="font-semibold">Using iPhone or iPad Safari?</p>
                <p className="text-muted">Install IftarLink to your Home Screen in Step 3 first so iOS allows push notifications.</p>
              </div>
            ) : null}

            <div className="flex items-center justify-between gap-2 pt-0.5">
              {!iosNeedsInstall && pushSupported ? (
                <Button type="button" size="sm" variant="gold" loading={busy} onClick={() => { void handleAllowPush() }} className="flex-1">
                  <Bell size={14} />
                  Allow notifications
                </Button>
              ) : (
                <Button type="button" size="sm" variant="primary" onClick={() => goStep(2)} className="flex-1">
                  Continue to location
                </Button>
              )}
              <Button type="button" size="sm" variant="ghost" onClick={() => goStep(2)}>
                Skip
              </Button>
            </div>
          </div>
        )}

        {/* Step 2: Location */}
        {step === 2 && (
          <div className="space-y-3">
            <div className="flex items-start gap-3">
              <span className="size-10 rounded-xl bg-pine-900 text-gold-400 flex items-center justify-center shrink-0">
                <LocateFixed size={19} />
              </span>
              <div className="min-w-0">
                <h2 className="text-base font-bold text-ink leading-snug">Allow location to find iftars near you</h2>
                <p className="text-xs text-muted mt-1 leading-relaxed">
                  Your location stays on your device so Explore Iftars can sort verified mosques closest to you automatically.
                </p>
              </div>
            </div>

            {feedback && (
              <div
                role={feedback.tone === 'err' ? 'alert' : 'status'}
                className={cn(
                  'rounded-lg px-3 py-2 text-xs border flex items-start gap-2',
                  feedback.tone === 'ok'
                    ? 'bg-pine-50 border-pine-200 text-pine-900'
                    : 'bg-clay-50/80 border-clay-200 text-clay-800',
                )}
              >
                {feedback.tone === 'ok' && <CheckCircle2 size={14} className="text-pine-700 shrink-0 mt-0.5" />}
                <span>{feedback.text}</span>
              </div>
            )}

            <div className="flex items-center justify-between gap-2 pt-0.5">
              <Button type="button" size="sm" variant="gold" loading={busy} onClick={() => { void handleAllowLocation() }} className="flex-1">
                <LocateFixed size={14} />
                Allow location
              </Button>
              <Button type="button" size="sm" variant="ghost" onClick={() => goStep(3)}>
                Skip
              </Button>
            </div>
          </div>
        )}

        {/* Step 3: Install PWA */}
        {step === 3 && (
          <div className="space-y-3">
            <div className="flex items-start gap-3">
              <span className="size-10 rounded-xl bg-pine-900 text-gold-400 flex items-center justify-center shrink-0">
                <Smartphone size={19} />
              </span>
              <div className="min-w-0">
                <h2 className="text-base font-bold text-ink leading-snug">Install the IftarLink app</h2>
                <p className="text-xs text-muted mt-1 leading-relaxed">
                  Add IftarLink to your home screen for one-tap access, faster loading, and reliable Ramadan alerts.
                </p>
              </div>
            </div>

            {feedback && (
              <div role="alert" className="rounded-lg px-3 py-2 text-xs border bg-ivory-100 border-sand-200 text-ink">
                {feedback.text}
              </div>
            )}

            {standalone ? (
              <div className="rounded-lg bg-pine-50 border border-pine-200 px-3 py-2 text-xs text-pine-900 flex items-center gap-2">
                <CheckCircle2 size={15} className="text-pine-700 shrink-0" />
                <span>IftarLink is already installed on this device.</span>
              </div>
            ) : iosNeedsInstall ? (
              <div className="rounded-lg bg-ivory-100 border border-sand-200 px-3 py-2.5 text-xs text-ink space-y-1.5">
                <p className="font-semibold flex items-center gap-1.5">
                  <Share size={13} className="text-pine-700" />
                  Install on iPhone / iPad Safari:
                </p>
                <p className="text-muted">1. Tap the <b>Share</b> button at the bottom of Safari.</p>
                <p className="text-muted">2. Scroll and tap <b>Add to Home Screen</b>.</p>
              </div>
            ) : !canInstall ? (
              <div className="rounded-lg bg-ivory-100 border border-sand-200 px-3 py-2 text-xs text-muted">
                In Chrome or Edge, open the browser menu (<b>&#8942;</b>) and tap <b>Install app</b> or <b>Add to Home screen</b>.
              </div>
            ) : null}

            <div className="flex items-center justify-between gap-2 pt-0.5">
              {canInstall && !standalone ? (
                <Button type="button" size="sm" variant="gold" loading={busy} onClick={() => { void handleInstallApp() }} className="flex-1">
                  <Download size={14} />
                  Install app
                </Button>
              ) : (
                <Button type="button" size="sm" variant="primary" onClick={dismiss} className="flex-1">
                  <CheckCircle2 size={14} />
                  Done
                </Button>
              )}
              <Button type="button" size="sm" variant="ghost" onClick={dismiss}>
                Later
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>,
    document.body,
  )
}
