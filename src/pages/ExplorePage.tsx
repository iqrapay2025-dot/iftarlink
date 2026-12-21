import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowRight, Banknote, Bell, CalendarDays, Check, CheckCircle2, Clock, Copy, ExternalLink, HandHeart, LocateFixed, Mail, MapPin, Navigation, Phone, Share2, ShieldCheck, Users, X } from 'lucide-react'
import { Alert, Badge, Button, Card, Coverage, EmptyState, Modal, Reveal, SearchInput, Select, Skeleton, WhatsAppIcon, cn, fmt, formatMoney, useToast } from '../components/ui'
import { CtaBand } from '../components/SiteLayout'
import { fmtDate, type FundingTrackingMode } from '../lib/data'
import { formatDistanceLabel, haversineKm, NIGERIAN_STATES, normalizeNigerianState, resolveOrgCoords } from '../lib/locations'
import { disableCommunityPush, enableCommunityPush, getCurrentPushSubscription, getStoredPushAudience, isIosSafariWithoutStandalone, isPushSupported } from '../lib/push'
import { clearSavedUserLocation, getSavedUserLocation, requestUserLocation } from '../lib/pwa'
import { buildDirectionsUrl, safeImageSrc } from '../lib/trust'

export interface DiscoverAppeal {
  appealType?: 'event' | 'programme'
  eventId: string
  eventName: string
  day: number
  date: string
  endDate?: string
  time: string
  venue: string
  orgName: string
  city: string
  state?: string
  country: string
  phone?: string
  email?: string
  mapsUrl?: string
  lat?: number | null
  lng?: number | null
  currency: string
  logoUrl: string
  flyerUrl?: string
  verification: 'verified'
  bank: { bank: string; name: string; number: string }
  funding: {
    target: number
    tracking: FundingTrackingMode
    note: string
    received: number
    expected: number
    pledged: number
    stillNeeded: number
    count: number
  }
  topItems: { item: string; unit: string; required: number; pledged: number; received: number; stillNeeded: number }[]
  itemsCoveredPct: number
  itemsReceivedPct?: number
  itemsPledgedOnlyPct?: number
  itemsNeededPct?: number
  itemsCount?: number
  completed: boolean
  isToday: boolean
}

export interface DiscoverIftar {
  eventId: string
  eventName: string
  day: number
  date: string
  time: string
  venue: string
  address: string
  city: string
  state?: string
  country: string
  expected: number
  orgName: string
  logoUrl: string
  verification: 'unverified' | 'in_review' | 'verified'
  mapsUrl: string
  lat?: number | null
  lng?: number | null
  isToday: boolean
  hasOpenNeeds: boolean
}

export interface DiscoverPayload {
  appeals: DiscoverAppeal[]
  iftars: DiscoverIftar[]
  cities: string[]
}

function OrgAvatar({ name, logoUrl }: { name: string; logoUrl: string }) {
  const safeLogo = safeImageSrc(logoUrl)
  if (safeLogo) {
    return <img src={safeLogo} alt={name} className="size-10 rounded-lg object-cover border border-sand-200 bg-white shrink-0" />
  }
  return (
    <span className="size-10 rounded-lg bg-pine-900 text-gold-400 font-display font-bold text-base flex items-center justify-center shrink-0">
      {(name || 'I')[0]}
    </span>
  )
}

function ShareIftarControl({
  eventId,
  eventName,
  orgName,
  city,
  state,
  kind,
  summaryLine,
  sharePath,
  dateLabel,
  venue,
  fundingLine,
  bank,
  topItemsLine,
  className,
}: {
  eventId: string
  eventName: string
  orgName: string
  city: string
  state?: string
  kind: 'appeal' | 'iftar'
  summaryLine?: string
  sharePath?: string
  dateLabel?: string
  venue?: string
  fundingLine?: string
  bank?: { bank?: string; name?: string; number?: string }
  topItemsLine?: string
  className?: string
}) {
  const toast = useToast()
  const [open, setOpen] = useState(false)
  const [alignLeft, setAlignLeft] = useState(false)
  const boxRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const onDoc = (e: MouseEvent) => {
      if (!boxRef.current?.contains(e.target as Node)) setOpen(false)
    }
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', onDoc)
    document.addEventListener('keydown', onEsc)
    return () => {
      document.removeEventListener('mousedown', onDoc)
      document.removeEventListener('keydown', onEsc)
    }
  }, [open])

  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://iftarlink.vercel.app'
  const shareUrl = `${origin}${sharePath || `/e/${eventId}`}`
  const loc = [city, state && state !== city ? state : ''].filter(Boolean).join(', ')
  const hasBank = Boolean(bank?.bank || bank?.number || bank?.name)

  const shareText = (() => {
    if (kind === 'appeal') {
      const blocks: string[] = [
        `🌙 *Assalamu alaikum!*`,
        `*${orgName}*${loc ? ` _(${loc})_` : ''} is seeking your support for *${eventName}*.`,
      ]
      const meta: string[] = []
      if (dateLabel) meta.push(`📅 *Schedule:* ${dateLabel}`)
      if (fundingLine) meta.push(`💚 *Progress:* ${fundingLine}`)
      else if (summaryLine) meta.push(`💚 *Need:* ${summaryLine}`)
      if (topItemsLine) meta.push(`🍱 *Items Needed:* ${topItemsLine}`)
      if (meta.length) blocks.push(meta.join('\n'))

      if (hasBank) {
        const bankLines = [`🏦 *Direct Transfer (₦0 platform fees):*`]
        if (bank?.bank) bankLines.push(`• Bank: *${bank.bank}*`)
        if (bank?.number) bankLines.push(`• Account No: *${bank.number}*`)
        if (bank?.name) bankLines.push(`• Account Name: *${bank.name}*`)
        blocks.push(bankLines.join('\n'))
      }

      blocks.push(`_"Whoever feeds a fasting person will have a reward like theirs."_`)
      blocks.push(`👉 *Support or pledge directly here:*\n${shareUrl}`)
      return blocks.join('\n\n')
    }

    const blocks: string[] = [
      `🌙 *Assalamu alaikum!*`,
      `*${orgName}*${loc ? ` _(${loc})_` : ''} is hosting *${eventName}*.`,
    ]
    const details: string[] = []
    if (summaryLine) details.push(`📅 *When:* ${summaryLine}`)
    if (venue) details.push(`📍 *Venue:* ${venue}`)
    if (details.length) blocks.push(details.join('\n'))
    blocks.push(`_"Come share a meal, invite a friend, or pledge support."_`)
    blocks.push(`👉 *See timings, directions & details:*\n${shareUrl}`)
    return blocks.join('\n\n')
  })()

  const xShareText =
    kind === 'appeal'
      ? `Assalamu alaikum!\n\n${orgName}${loc ? ` (${loc})` : ''} is raising support for ${eventName}${summaryLine ? ` — ${summaryLine}` : ''}.\n${hasBank && bank?.bank && bank?.number ? `${bank.bank}: ${bank.number}${bank.name ? ` (${bank.name})` : ''}\n` : ''}\nSupport directly (₦0 fees):\n${shareUrl}`
      : `Assalamu alaikum!\n\n${orgName}${loc ? ` (${loc})` : ''} is hosting ${eventName}${summaryLine ? ` · ${summaryLine}` : ''}.\n\nDetails & directions:\n${shareUrl}`

  const handleClick = async () => {
    const isMobile = typeof navigator !== 'undefined' && /Android|iPhone|iPad|iPod/i.test(navigator.userAgent || '')
    if (isMobile && typeof navigator.share === 'function') {
      try {
        await navigator.share({ title: `${orgName} — ${eventName}`, text: shareText, url: shareUrl })
        return
      } catch (err) {
        if ((err as { name?: string })?.name === 'AbortError') return
      }
    }
    if (!open && boxRef.current && typeof window !== 'undefined') {
      const btnRect = boxRef.current.getBoundingClientRect()
      const cardEl = boxRef.current.closest('section')
      const containerLeft = cardEl ? cardEl.getBoundingClientRect().left : 0
      const spaceOnLeft = Math.min(btnRect.right, btnRect.right - containerLeft)
      setAlignLeft(spaceOnLeft < 224)
    }
    setOpen((v) => !v)
  }

  return (
    <div ref={boxRef} className={cn('relative', className)}>
      <button
        type="button"
        onClick={() => { void handleClick() }}
        aria-label={`Share ${orgName} ${eventName}`}
        aria-expanded={open}
        className="inline-flex items-center justify-center gap-1.5 min-h-9 px-3 py-1.5 rounded-full border border-sand-300 bg-white text-[13px] font-semibold text-pine-800 hover:bg-ivory-50 whitespace-nowrap transition-colors"
      >
        <Share2 size={13} />
        Share
      </button>
      {open && (
        <div
          role="dialog"
          aria-label="Share iftar options"
          className={cn(
            'absolute bottom-full mb-2 z-30 w-56 rounded-xl border border-sand-200 bg-white p-1.5 shadow-pop anim-pop space-y-0.5',
            alignLeft ? 'left-0 origin-bottom-left' : 'right-0 origin-bottom-right',
          )}
        >
          <a
            href={`https://wa.me/?text=${encodeURIComponent(shareText)}`}
            target="_blank"
            rel="noreferrer"
            onClick={() => setOpen(false)}
            className="flex items-center gap-2.5 w-full rounded-lg px-3 py-2 text-xs font-semibold text-pine-900 hover:bg-pine-50 transition-colors"
          >
            <WhatsAppIcon size={14} className="text-pine-700 shrink-0" />
            Share on WhatsApp
          </a>
          <button
            type="button"
            onClick={() => {
              navigator.clipboard?.writeText(shareText)
              toast('Formatted message copied — paste directly into WhatsApp or Telegram')
              setOpen(false)
            }}
            className="flex items-center gap-2.5 w-full rounded-lg px-3 py-2 text-xs font-semibold text-ink hover:bg-ivory-50 transition-colors text-left"
          >
            <Copy size={13} className="text-pine-700 shrink-0" />
            Copy formatted message
          </button>
          <button
            type="button"
            onClick={() => {
              navigator.clipboard?.writeText(shareUrl)
              toast('Appeal link copied — paste in any group or chat')
              setOpen(false)
            }}
            className="flex items-center gap-2.5 w-full rounded-lg px-3 py-2 text-xs font-semibold text-ink hover:bg-ivory-50 transition-colors text-left"
          >
            <ExternalLink size={13} className="text-pine-700 shrink-0" />
            Copy direct link
          </button>
          <a
            href={`https://twitter.com/intent/tweet?text=${encodeURIComponent(xShareText)}`}
            target="_blank"
            rel="noreferrer"
            onClick={() => setOpen(false)}
            className="flex items-center gap-2.5 w-full rounded-lg px-3 py-2 text-xs font-semibold text-ink hover:bg-ivory-50 transition-colors"
          >
            <Share2 size={13} className="text-pine-700 shrink-0" />
            Share on X
          </a>
        </div>
      )}
    </div>
  )
}

function IftarVenueCard({ ev, distanceLabel }: { ev: DiscoverIftar; distanceLabel?: string }) {
  const mapsHref = buildDirectionsUrl(ev.mapsUrl, [ev.venue, ev.address, ev.city, ev.country])
  const fullLoc = [ev.venue, ev.address, ev.city].filter(Boolean).join(', ')
  return (
    <Card className={cn('h-full flex flex-col justify-between gap-4 hover:shadow-pop transition-shadow', ev.isToday && 'border-pine-500 ring-1 ring-pine-500/30')}>
      <div className="space-y-3">
        <div className="flex items-start gap-3">
          <OrgAvatar name={ev.orgName} logoUrl={ev.logoUrl} />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <p className="font-semibold text-ink truncate">{ev.orgName}</p>
              {ev.verification === 'verified' ? (
                <Badge tone="green"><ShieldCheck size={11} />Verified</Badge>
              ) : (
                <Badge tone="gold">In review</Badge>
              )}
              {distanceLabel && (
                <Badge tone="blue"><Navigation size={10} />{distanceLabel}</Badge>
              )}
            </div>
            <p className="text-xs text-muted mt-0.5">{[ev.city, ev.state && ev.state !== ev.city ? ev.state : '', ev.country].filter(Boolean).join(', ')}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-bold text-base sm:text-lg text-pine-950 leading-snug">{ev.eventName}</h3>
          {ev.isToday && <Badge tone="solid">Happening today</Badge>}
        </div>

        <ul className="space-y-1.5 text-sm text-muted">
          <li className="flex items-start gap-2">
            <CalendarDays size={15} className="text-pine-700 mt-0.5 shrink-0" />
            <span>{fmtDate(ev.date, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}</span>
          </li>
          <li className="flex items-start gap-2">
            <Clock size={15} className="text-pine-700 mt-0.5 shrink-0" />
            <span>Iftar served at {ev.time}</span>
          </li>
          {fullLoc && (
            <li className="flex items-start gap-2">
              <MapPin size={15} className="text-pine-700 mt-0.5 shrink-0" />
              <span className="wrap-break-word">{fullLoc}</span>
            </li>
          )}
          <li className="flex items-start gap-2">
            <Users size={15} className="text-pine-700 mt-0.5 shrink-0" />
            <span>~{ev.expected} guests expected</span>
          </li>
        </ul>
      </div>

      <div className="space-y-2 pt-3 border-t border-sand-200">
        <Button size="sm" variant={ev.isToday ? 'primary' : 'secondary'} className="w-full whitespace-nowrap" to={`/e/${ev.eventId}`}>
          {ev.hasOpenNeeds ? 'Details & support' : 'View event'}
          <ArrowRight size={14} />
        </Button>
        <div className="flex items-center gap-2">
          {mapsHref && (
            <a
              href={mapsHref}
              target="_blank"
              rel="noreferrer"
              className="flex-1 inline-flex items-center justify-center gap-1.5 min-h-9 px-3 py-1.5 rounded-full border border-sand-300 bg-white text-[13px] font-semibold text-pine-800 hover:bg-ivory-50 whitespace-nowrap"
            >
              <ExternalLink size={13} />
              Directions
            </a>
          )}
          <ShareIftarControl
            eventId={ev.eventId}
            eventName={ev.eventName}
            orgName={ev.orgName}
            city={ev.city}
            state={ev.state}
            kind="iftar"
            sharePath={`/share/e/${ev.eventId}`}
            venue={fullLoc}
            summaryLine={`${fmtDate(ev.date, { weekday: 'short', day: 'numeric', month: 'short' })} · ${ev.time}`}
            className={!mapsHref ? 'ml-auto' : undefined}
          />
        </div>
      </div>
    </Card>
  )
}

export function ExplorePage() {
  const toast = useToast()
  const [tab, setTab] = useState<'appeals' | 'iftars'>('appeals')
  const [q, setQ] = useState('')
  const [city, setCity] = useState('all')
  const [data, setData] = useState<DiscoverPayload | null>(null)
  const [loading, setLoading] = useState(true)
  const [userPos, setUserPos] = useState<{ lat: number; lng: number } | null>(() => getSavedUserLocation())
  const [locating, setLocating] = useState(false)
  const [selectedAppeal, setSelectedAppeal] = useState<DiscoverAppeal | null>(null)
  const [pushSupported] = useState(() => isPushSupported())
  const [iosNeedsInstall] = useState(() => isIosSafariWithoutStandalone())
  const [alertsOn, setAlertsOn] = useState(false)
  const [alertsBusy, setAlertsBusy] = useState(false)
  const [alertsDismissed, setAlertsDismissed] = useState(() => {
    if (typeof window === 'undefined') return false
    try {
      return window.localStorage.getItem('iftarlink_explore_alerts_dismissed') === '1'
    } catch {
      return false
    }
  })
  const [alertsBannerState, setAlertsBannerState] = useState<'prompt' | 'success' | 'hidden'>('prompt')
  const [alertsError, setAlertsError] = useState<string | null>(null)
  const alertsHideTimerRef = useRef<number | null>(null)
  const autoOpenedOrgRef = useRef(false)

  useEffect(() => {
    return () => {
      if (alertsHideTimerRef.current !== null) {
        window.clearTimeout(alertsHideTimerRef.current)
      }
    }
  }, [])

  useEffect(() => {
    let active = true
    if (!pushSupported) return
    void getCurrentPushSubscription().then((sub) => {
      if (!active) return
      const granted = Boolean(sub && typeof Notification !== 'undefined' && Notification.permission === 'granted')
      const audience = getStoredPushAudience()
      const isSubscribed = granted && (audience === 'community' || audience === null)
      setAlertsOn(isSubscribed)
      if (isSubscribed) setAlertsBannerState('hidden')
    })
    return () => { active = false }
  }, [pushSupported])

  const dismissAlertsBanner = () => {
    if (alertsHideTimerRef.current !== null) {
      window.clearTimeout(alertsHideTimerRef.current)
      alertsHideTimerRef.current = null
    }
    setAlertsDismissed(true)
    setAlertsBannerState('hidden')
    try {
      window.localStorage.setItem('iftarlink_explore_alerts_dismissed', '1')
    } catch {
      // ignore storage errors
    }
  }

  const toggleIftarAlerts = async () => {
    if (alertsHideTimerRef.current !== null) {
      window.clearTimeout(alertsHideTimerRef.current)
      alertsHideTimerRef.current = null
    }
    setAlertsBusy(true)
    setAlertsError(null)
    try {
      if (alertsOn) {
        await disableCommunityPush()
        setAlertsOn(false)
        setAlertsDismissed(false)
        setAlertsBannerState('prompt')
        try {
          window.localStorage.removeItem('iftarlink_explore_alerts_dismissed')
        } catch {
          // ignore
        }
        toast('Iftar alerts turned off on this device')
      } else {
        const res = await enableCommunityPush()
        if (res.ok) {
          setAlertsOn(true)
          setAlertsBannerState('success')
          setAlertsError(null)
          toast('You’re all set! We’ll notify you when a new iftar is approved.')
          alertsHideTimerRef.current = window.setTimeout(() => {
            setAlertsBannerState('hidden')
            alertsHideTimerRef.current = null
          }, 4200)
        } else {
          const errMsg = res.error || 'Could not enable iftar alerts'
          setAlertsOn(false)
          setAlertsError(errMsg)
          toast(errMsg, 'error')
        }
      }
    } catch (err) {
      const errMsg = err instanceof Error && err.message ? err.message : 'Could not update notification settings right now.'
      setAlertsOn(false)
      setAlertsError(errMsg)
      toast(errMsg, 'error')
    } finally {
      setAlertsBusy(false)
    }
  }

  useEffect(() => {
    let active = true
    setLoading(true)
    fetch('/api/public/discover')
      .then(async (r) => (r.ok && (r.headers.get('content-type') || '').includes('json') ? (r.json() as Promise<DiscoverPayload>) : null))
      .then((json) => {
        if (active && json) {
          setData(json)
          if (!autoOpenedOrgRef.current && typeof window !== 'undefined') {
            const orgParam = new URLSearchParams(window.location.search).get('org')
            if (orgParam) {
              const target = json.appeals.find(
                (a) => a.eventId === `org-${orgParam}` || a.eventId === orgParam,
              )
              if (target) {
                autoOpenedOrgRef.current = true
                setTab('appeals')
                setSelectedAppeal(target)
              }
            }
          }
        }
      })
      .catch(() => null)
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  const findNearby = async () => {
    setLocating(true)
    try {
      const res = await requestUserLocation()
      if (res.ok) {
        setUserPos({ lat: res.lat, lng: res.lng })
        toast('Sorted closest iftars near your location')
      } else {
        toast(res.error, 'error')
      }
    } finally {
      setLocating(false)
    }
  }

  const activeLocationOptions = useMemo(() => {
    const source = tab === 'appeals' ? (data?.appeals || []) : (data?.iftars || [])
    const counts = new Map<string, number>()
    for (const item of source) {
      const label = normalizeNigerianState(item.state || item.city) || String(item.city || '').trim()
      if (!label) continue
      counts.set(label, (counts.get(label) || 0) + 1)
    }
    return Array.from(counts.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => a.name.localeCompare(b.name))
  }, [data, tab])

  const matches = (item: { orgName: string; eventName: string; venue: string; city: string; state?: string }) => {
    if (city !== 'all') {
      const targetState = normalizeNigerianState(city)
      const itemState = normalizeNigerianState(item.state || item.city)
      const directCityMatch = item.city.toLowerCase() === city.toLowerCase()
      const stateMatch = Boolean(targetState && itemState && targetState === itemState)
      if (!directCityMatch && !stateMatch) return false
    }
    const needle = q.trim().toLowerCase()
    if (!needle) return true
    return [item.orgName, item.eventName, item.venue, item.city, item.state || ''].some((s) => s.toLowerCase().includes(needle))
  }

  const distanceInfoFor = (item: { lat?: number | null; lng?: number | null; mapsUrl?: string; city: string; state?: string; country: string }) => {
    if (!userPos) return { km: null as number | null, label: '' }
    const coords = resolveOrgCoords({
      lat: item.lat,
      lng: item.lng,
      mapsUrl: item.mapsUrl,
      city: item.city,
      state: item.state,
      country: item.country,
    })
    if (!coords) return { km: null as number | null, label: '' }
    const km = haversineKm(userPos.lat, userPos.lng, coords.lat, coords.lng)
    const areaLabel = item.city || normalizeNigerianState(item.state) || item.state || ''
    return { km, label: formatDistanceLabel(km, coords.precision, areaLabel) }
  }

  const filteredAppeals = useMemo(() => {
    const list = (data?.appeals || []).filter(matches)
    if (!userPos) return list
    return [...list].sort((a, b) => {
      const da = distanceInfoFor(a).km
      const db = distanceInfoFor(b).km
      if (da === null && db === null) return 0
      if (da === null) return 1
      if (db === null) return -1
      return da - db
    })
  }, [data, q, city, userPos])

  const filteredIftars = useMemo(() => {
    const list = (data?.iftars || []).filter(matches)
    if (!userPos) return list
    return [...list].sort((a, b) => {
      if (a.isToday !== b.isToday) return a.isToday ? -1 : 1
      const da = distanceInfoFor(a).km
      const db = distanceInfoFor(b).km
      if (da === null && db === null) return 0
      if (da === null) return 1
      if (db === null) return -1
      return da - db
    })
  }, [data, q, city, userPos])

  const todayIftars = filteredIftars.filter((x) => x.isToday)
  const upcomingIftars = filteredIftars.filter((x) => !x.isToday)

  const inviteMosqueInState = () => {
    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://iftarlink.vercel.app'
    const msg = `Assalamu alaikum! Are you organising Ramadan iftar${city !== 'all' ? ` in ${city}` : ''}? Coordinate meals, food pledges, donations & volunteers free on IftarLink: ${origin}/signup`
    navigator.clipboard?.writeText(msg)
    toast('Invite message copied — share it with your local mosque committee')
  }

  return (
    <>
      <section className="relative bg-pine-900 text-white pt-22 sm:pt-32 pb-10 sm:pb-14 overflow-hidden">
        <div className="absolute inset-x-0 bottom-0 h-2/3 bg-[radial-gradient(ellipse_at_50%_100%,rgba(63,200,120,.28),transparent_65%)]" aria-hidden />
        <div className="relative max-w-6xl mx-auto px-4 sm:px-6 lg:px-10 grid lg:grid-cols-[1.15fr_0.85fr] gap-6 lg:gap-10 items-center">
          <div className="text-left">
            <p className="text-[11px] font-semibold tracking-widest uppercase text-mint">Community directory</p>
            <h1 className="text-[24px] sm:text-4xl lg:text-5xl font-bold text-ivory-50 mt-2 text-balance">
              Support an iftar or find one today
            </h1>
            <p className="text-sm sm:text-base text-white/80 max-w-2xl mt-3 leading-relaxed">
              Discover verified mosques and Muslim organisations seeking donations and supplies, or see where iftar is being served today.
            </p>
          </div>
          <div className="rounded-2xl overflow-hidden border border-white/15 bg-pine-950/50 shadow-pop aspect-video">
            <img src="/images/explore-community.jpg?v=2" alt="Community members sharing Ramadan iftar supplies" className="w-full h-full object-cover block" />
          </div>
        </div>
      </section>

      {!alertsDismissed && alertsBannerState !== 'hidden' && (
        <section className="max-w-6xl mx-auto px-4 sm:px-6 pt-5 sm:pt-7">
          {alertsBannerState === 'success' ? (
            <div
              role="status"
              className="rounded-xl border border-pine-200 bg-pine-50/80 px-4 py-3.5 shadow-card flex items-start sm:items-center justify-between gap-3"
            >
              <div className="flex items-start sm:items-center gap-3 min-w-0">
                <span className="size-9 rounded-full bg-pine-100 text-pine-700 flex items-center justify-center shrink-0">
                  <CheckCircle2 size={18} />
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-pine-900">You’re all set!</p>
                  <p className="text-xs text-pine-800/85">
                    We’ll notify you as soon as a new iftar is approved.
                  </p>
                </div>
              </div>
              <button
                type="button"
                aria-label="Dismiss confirmation"
                onClick={() => {
                  if (alertsHideTimerRef.current !== null) {
                    window.clearTimeout(alertsHideTimerRef.current)
                    alertsHideTimerRef.current = null
                  }
                  setAlertsBannerState('hidden')
                }}
                className="p-1.5 rounded-full text-pine-700 hover:bg-pine-100 transition-colors shrink-0"
              >
                <X size={15} />
              </button>
            </div>
          ) : (
            <div className="rounded-xl border border-sand-200 bg-white px-4 py-3.5 shadow-card space-y-2.5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start sm:items-center gap-3 min-w-0">
                  <span className="size-9 rounded-full bg-gold-100 text-pine-900 flex items-center justify-center shrink-0">
                    <Bell size={17} />
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-ink">Get alerted when a new iftar is approved</p>
                    <p className="text-xs text-muted">
                      {iosNeedsInstall
                        ? 'On iPhone/iPad Safari, tap Share → Add to Home Screen first to enable push alerts.'
                        : 'Know right away when a mosque opens nearby so you can donate for the reward or come eat.'}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 self-start sm:self-center shrink-0">
                  {pushSupported && !iosNeedsInstall && (
                    <Button
                      type="button"
                      size="sm"
                      variant={alertsOn ? 'secondary' : 'gold'}
                      loading={alertsBusy}
                      onClick={() => { void toggleIftarAlerts() }}
                      className="shrink-0"
                    >
                      <Bell size={14} />
                      {alertsOn ? 'Iftar alerts on · Turn off' : 'Notify me of new iftars'}
                    </Button>
                  )}
                  <button
                    type="button"
                    aria-label="Dismiss iftar alert prompt"
                    onClick={dismissAlertsBanner}
                    className="p-1.5 rounded-full text-muted hover:text-ink hover:bg-ivory-100 transition-colors shrink-0"
                  >
                    <X size={15} />
                  </button>
                </div>
              </div>
              {alertsError && (
                <div role="alert" className="rounded-lg border border-clay-200 bg-clay-50/70 px-3 py-2 text-xs text-clay-800">
                  {alertsError}
                </div>
              )}
            </div>
          )}
        </section>
      )}

      <section className="max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-5 sm:space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 sm:gap-4">
          <div role="tablist" aria-label="Explore category" className="flex items-center gap-1 p-1 rounded-full bg-ivory-200/90 border border-sand-200 w-full sm:w-auto">
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'appeals'}
              onClick={() => setTab('appeals')}
              className={cn(
                'flex-auto sm:flex-initial min-w-0 flex items-center justify-center gap-1 sm:gap-1.5 px-2.5 sm:px-4 py-2 rounded-full text-[11px] min-[380px]:text-[12px] sm:text-[13px] font-semibold leading-none whitespace-nowrap transition-all',
                tab === 'appeals' ? 'bg-pine-900 text-white shadow-card' : 'text-muted hover:text-ink hover:bg-white',
              )}
            >
              <Banknote size={13} className={cn('hidden min-[360px]:inline-block shrink-0', tab === 'appeals' ? 'text-gold-400' : 'text-pine-700')} />
              <span>Seeking support</span>
              {data && <span className="text-[10px] sm:text-[11px] opacity-80 tabular-nums">({filteredAppeals.length})</span>}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'iftars'}
              onClick={() => setTab('iftars')}
              className={cn(
                'flex-auto sm:flex-initial min-w-0 flex items-center justify-center gap-1 sm:gap-1.5 px-2.5 sm:px-4 py-2 rounded-full text-[11px] min-[380px]:text-[12px] sm:text-[13px] font-semibold leading-none whitespace-nowrap transition-all',
                tab === 'iftars' ? 'bg-pine-900 text-white shadow-card' : 'text-muted hover:text-ink hover:bg-white',
              )}
            >
              <CalendarDays size={13} className={cn('hidden min-[360px]:inline-block shrink-0', tab === 'iftars' ? 'text-gold-400' : 'text-pine-700')} />
              <span className="sm:hidden">Iftars today</span>
              <span className="hidden sm:inline">Iftars today &amp; upcoming</span>
              {data && <span className="text-[10px] sm:text-[11px] opacity-80 tabular-nums">({filteredIftars.length})</span>}
            </button>
          </div>

          <div className="flex flex-col sm:flex-row flex-wrap gap-2.5 w-full lg:w-auto">
            <div className="w-full sm:w-56">
              <SearchInput value={q} onChange={setQ} placeholder="Search mosque, event or area" />
            </div>
            <div className="w-full sm:w-48">
              <Select aria-label="Filter by state or city" value={city} onChange={(e) => setCity(e.target.value)}>
                <option value="all">All locations</option>
                {activeLocationOptions.length > 0 && (
                  <optgroup label="Active right now">
                    {activeLocationOptions.map((loc) => (
                      <option key={`act-${loc.name}`} value={loc.name}>
                        {loc.name} ({loc.count})
                      </option>
                    ))}
                  </optgroup>
                )}
                <optgroup label="All Nigerian states (36 + FCT)">
                  {NIGERIAN_STATES.map((ns) => (
                    <option key={`ng-${ns.name}`} value={ns.name}>{ns.name}</option>
                  ))}
                </optgroup>
              </Select>
            </div>
            {userPos ? (
              <Button type="button" variant="gold" size="sm" onClick={() => { clearSavedUserLocation(); setUserPos(null) }} className="shrink-0 h-11 px-4">
                <LocateFixed size={14} />Near you <X size={13} />
              </Button>
            ) : (
              <Button type="button" variant="secondary" size="sm" loading={locating} onClick={() => { void findNearby() }} className="shrink-0 h-11 px-4">
                <LocateFixed size={14} />Near me
              </Button>
            )}
            {alertsOn && alertsBannerState === 'hidden' && (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                loading={alertsBusy}
                onClick={() => { void toggleIftarAlerts() }}
                className="shrink-0 h-11 px-3.5"
                title="Iftar alerts are enabled — click to turn off"
              >
                <Bell size={14} className="text-pine-700" />
                Alerts on
              </Button>
            )}
          </div>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {[1, 2, 3].map((i) => <Skeleton key={i} className="h-72" />)}
          </div>
        ) : tab === 'appeals' ? (
          <div className="space-y-5">
            <Alert tone="info" title="Verified organisations only">
              To protect donors, only organisations verified by IftarLink appear here with receiving bank account details. Transfers go directly to each organisation’s own bank account.
            </Alert>

            {filteredAppeals.length === 0 ? (
              <Card>
                <EmptyState
                  icon={<HandHeart size={22} />}
                  title={city !== 'all' ? `No verified appeals listed in ${city} yet` : 'No verified public appeals match yet'}
                  desc={
                    city !== 'all'
                      ? `Know a mosque or committee hosting iftar in ${city}? Invite them to register free so supporters can donate directly.`
                      : 'Organisations currently completing verification can still share their direct WhatsApp links. Check Iftars today & upcoming or register your mosque.'
                  }
                  action={
                    <div className="flex flex-wrap justify-center gap-2.5">
                      <Button variant="secondary" onClick={() => setTab('iftars')}>Browse all iftars</Button>
                      {city !== 'all' && <Button variant="secondary" onClick={inviteMosqueInState}>Invite a mosque</Button>}
                      <Button to="/signup">Register your mosque</Button>
                    </div>
                  }
                />
              </Card>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 items-stretch">
                {filteredAppeals.map((a, idx) => {
                  const shownFund = a.funding.tracking === 'received_only' ? a.funding.received : a.funding.pledged
                  const pct = a.funding.target > 0 ? Math.min(Math.round((shownFund / a.funding.target) * 100), 100) : 0
                  const hasBank = Boolean(a.bank?.bank || a.bank?.number || a.bank?.name)
                  const itemsCovered = Math.min(100, Math.max(0, Number(a.itemsCoveredPct || 0)))
                  const itemsReceived = Math.min(itemsCovered, Math.max(0, Number(a.itemsReceivedPct ?? 0)))
                  const itemsPledgedOnly = Math.max(itemsCovered - itemsReceived, 0)
                  const itemsNeeded = Math.max(100 - itemsCovered, 0)
                  const isProgAppeal = a.appealType === 'programme'
                  const hasSupplyTrack = !isProgAppeal && ((a.itemsCount ?? a.topItems.length) > 0 || itemsCovered > 0 || a.funding.target === 0)
                  const fundReceivedOnly = Math.max(0, a.funding.received)
                  const fundPledgedOnly = Math.max(a.funding.pledged - a.funding.received, 0)
                  const bannerImg = safeImageSrc(a.flyerUrl) || '/images/explore-community.jpg?v=2'
                  const dist = distanceInfoFor(a)
                  return (
                    <Reveal key={a.eventId} dir="up" delay={(idx % 3) * 70} className="h-full">
                    <Card pad={false} className="h-full flex flex-col justify-between hover:shadow-pop transition-shadow">
                      <div>
                        <div className="relative h-32 bg-pine-900 overflow-hidden rounded-t-xl">
                          <img src={bannerImg} alt={a.orgName} className="w-full h-full object-cover opacity-90 block" />
                          <div className="absolute inset-0 bg-linear-to-t from-pine-950/75 via-transparent to-transparent" />
                          <div className="absolute bottom-2.5 left-3 right-3 flex items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <Badge tone="green"><ShieldCheck size={11} />Verified</Badge>
                              {dist.label && <Badge tone="blue"><Navigation size={10} />{dist.label}</Badge>}
                            </div>
                            {a.completed ? (
                              <Badge tone="solid"><Check size={11} />Completed</Badge>
                            ) : a.isToday ? (
                              <Badge tone="gold">Today</Badge>
                            ) : null}
                          </div>
                        </div>
                        <div className="p-4 sm:p-5 space-y-3.5">
                          <div className="flex items-start gap-3">
                            <OrgAvatar name={a.orgName} logoUrl={a.logoUrl} />
                            <div className="min-w-0 flex-1">
                              <p className="font-semibold text-ink truncate">{a.orgName}</p>
                              <p className="text-xs text-muted mt-0.5">{[a.city, a.state && a.state !== a.city ? a.state : '', a.country].filter(Boolean).join(', ')}</p>
                            </div>
                          </div>

                          <div>
                            <h3 className="font-bold text-base sm:text-lg text-pine-950 leading-snug">{a.eventName}</h3>
                            <p className="text-xs text-muted mt-0.5">
                              {isProgAppeal
                                ? `${fmtDate(a.date, { day: 'numeric', month: 'short', year: 'numeric' })}${a.endDate ? ` – ${fmtDate(a.endDate, { day: 'numeric', month: 'short', year: 'numeric' })}` : ''} · Ramadan programme`
                                : `${fmtDate(a.date, { weekday: 'short', day: 'numeric', month: 'short' })} · ${a.time}`}
                            </p>
                          </div>

                          {a.funding.target > 0 && (
                            <div className="rounded-lg bg-ivory-50 border border-sand-200 p-3 space-y-1.5">
                              <div className="flex flex-wrap justify-between items-baseline gap-1 text-xs">
                                <span className="font-semibold text-ink tabular-nums">
                                  {formatMoney(shownFund, a.currency)} <span className="text-muted font-normal">of {formatMoney(a.funding.target, a.currency)}</span>
                                </span>
                                <span className="font-semibold text-pine-800 tabular-nums">{pct}%</span>
                              </div>
                              <Coverage
                                required={a.funding.target}
                                pledged={a.funding.tracking === 'received_only' ? a.funding.received : a.funding.pledged}
                                received={a.funding.received}
                                height={8}
                              />
                              <div className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-muted pt-0.5">
                                <span className="inline-flex items-center gap-1"><i className="size-2 rounded-xs bg-pine-700" />Have: <b className="text-ink tabular-nums">{formatMoney(fundReceivedOnly, a.currency)}</b></span>
                                <span className="inline-flex items-center gap-1"><i className="size-2 rounded-xs bg-gold-400 stripe" />Pledged: <b className="text-ink tabular-nums">{formatMoney(fundPledgedOnly, a.currency)}</b></span>
                                <span className="inline-flex items-center gap-1"><i className="size-2 rounded-xs bg-ivory-200 border border-sand-300" />Needed: <b className="text-ink tabular-nums">{formatMoney(a.funding.stillNeeded, a.currency)}</b></span>
                              </div>
                            </div>
                          )}

                          {hasSupplyTrack && (
                            <div className="rounded-lg bg-ivory-50 border border-sand-200 p-3 space-y-1.5">
                              <div className="flex items-baseline justify-between gap-2 text-xs">
                                <span className="font-semibold text-ink">Supply &amp; food progress</span>
                                <span className="font-semibold text-pine-800 tabular-nums">{itemsCovered}% covered</span>
                              </div>
                              <Coverage required={100} pledged={itemsCovered} received={itemsReceived} height={8} />
                              <div className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-muted pt-0.5">
                                <span className="inline-flex items-center gap-1"><i className="size-2 rounded-xs bg-pine-700" />Have: <b className="text-ink tabular-nums">{itemsReceived}%</b></span>
                                <span className="inline-flex items-center gap-1"><i className="size-2 rounded-xs bg-gold-400 stripe" />Pledged: <b className="text-ink tabular-nums">{itemsPledgedOnly}%</b></span>
                                <span className="inline-flex items-center gap-1"><i className="size-2 rounded-xs bg-ivory-200 border border-sand-300" />Needed: <b className="text-ink tabular-nums">{itemsNeeded}%</b></span>
                              </div>
                            </div>
                          )}

                          {a.topItems.length > 0 && (
                            <div className="space-y-1.5">
                              <p className="text-xs font-semibold text-muted uppercase tracking-wide">Items needed</p>
                              <div className="flex flex-wrap gap-1.5">
                                {a.topItems.map((it) => (
                                  <span key={it.item} className="inline-flex items-center gap-1 rounded-full bg-ivory-100 border border-sand-200 px-2.5 py-1 text-xs text-ink">
                                    <b>{fmt(it.stillNeeded)}</b> {it.unit} {it.item.toLowerCase()}
                                  </span>
                                ))}
                              </div>
                            </div>
                          )}

                          {hasBank && (
                            <div className="rounded-lg bg-ivory-100 px-3 py-2.5 text-xs space-y-0.5">
                              <div className="flex items-center justify-between gap-2">
                                <p className="font-semibold text-ink truncate">{a.bank.bank || 'Official account'}</p>
                                {a.bank.number && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      navigator.clipboard?.writeText(a.bank.number)
                                      toast(`Account number copied for ${a.orgName}`)
                                    }}
                                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-pine-700 hover:underline shrink-0"
                                  >
                                    <Copy size={11} />Copy acct
                                  </button>
                                )}
                              </div>
                              {a.bank.number && <p className="font-mono font-semibold text-pine-900 break-all">{a.bank.number}</p>}
                              {a.bank.name && <p className="text-muted truncate">{a.bank.name}</p>}
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="px-4 sm:px-5 pb-4 sm:pb-5 flex items-center gap-2">
                        {isProgAppeal ? (
                          <Button size="md" variant={a.completed ? 'secondary' : 'primary'} className="flex-1 min-w-0" onClick={() => setSelectedAppeal(a)}>
                            {a.completed ? 'View completed appeal' : 'Support directly'}
                            <ArrowRight size={15} />
                          </Button>
                        ) : (
                          <Button size="md" variant={a.completed ? 'secondary' : 'primary'} className="flex-1 min-w-0" to={`/e/${a.eventId}`}>
                            {a.completed ? 'View completed appeal' : 'Donate or pledge'}
                            <ArrowRight size={15} />
                          </Button>
                        )}
                        <ShareIftarControl
                          eventId={a.eventId}
                          eventName={a.eventName}
                          orgName={a.orgName}
                          city={a.city}
                          state={a.state}
                          kind="appeal"
                          sharePath={isProgAppeal ? `/share/o/${a.eventId.replace(/^org-/, '')}` : `/share/e/${a.eventId}`}
                          dateLabel={
                            isProgAppeal
                              ? `${fmtDate(a.date, { day: 'numeric', month: 'short', year: 'numeric' })}${a.endDate ? ` – ${fmtDate(a.endDate, { day: 'numeric', month: 'short', year: 'numeric' })}` : ''}`
                              : `${fmtDate(a.date, { weekday: 'short', day: 'numeric', month: 'short' })} · ${a.time}`
                          }
                          fundingLine={
                            a.funding.target > 0
                              ? `${formatMoney(shownFund, a.currency)} raised of ${formatMoney(a.funding.target, a.currency)} (${pct}%)${a.funding.stillNeeded > 0 ? ` — ${formatMoney(a.funding.stillNeeded, a.currency)} left` : ' — Goal reached!'}`
                              : undefined
                          }
                          topItemsLine={
                            a.topItems.length > 0
                              ? a.topItems.map((it) => `${fmt(it.stillNeeded)} ${it.unit} ${it.item.toLowerCase()}`).join(', ')
                              : undefined
                          }
                          bank={hasBank ? a.bank : undefined}
                          summaryLine={
                            a.funding.stillNeeded > 0
                              ? `${formatMoney(a.funding.stillNeeded, a.currency)} still needed`
                              : a.topItems[0]
                                ? `${fmt(a.topItems[0].stillNeeded)} ${a.topItems[0].unit} ${a.topItems[0].item.toLowerCase()} needed`
                                : undefined
                          }
                        />
                      </div>
                    </Card>
                    </Reveal>
                  )
                })}
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-8">
            {filteredIftars.length === 0 ? (
              <Card>
                <EmptyState
                  icon={<CalendarDays size={22} />}
                  title={city !== 'all' ? `No iftars listed in ${city} yet` : 'No public iftars match this search'}
                  desc={
                    city !== 'all'
                      ? `Know a mosque or Islamic centre hosting iftar in ${city}? Share IftarLink with them so the community can find and support it.`
                      : 'Try clearing your location filter or check back as more mosques publish their Ramadan schedules.'
                  }
                  action={
                    <div className="flex flex-wrap justify-center gap-2.5">
                      <Button variant="secondary" onClick={() => { setQ(''); setCity('all'); setUserPos(null) }}>Reset filters</Button>
                      {city !== 'all' && <Button variant="secondary" onClick={inviteMosqueInState}>Invite a mosque</Button>}
                      <Button to="/signup">Register your mosque</Button>
                    </div>
                  }
                />
              </Card>
            ) : (
              <>
                {todayIftars.length > 0 && (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between gap-2">
                      <h2 className="text-lg sm:text-2xl font-bold text-pine-950">Happening today</h2>
                      <Badge tone="solid">{todayIftars.length} today</Badge>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 items-stretch">
                      {todayIftars.map((ev, idx) => (
                        <Reveal key={ev.eventId} dir="up" delay={(idx % 3) * 70} className="h-full">
                          <IftarVenueCard ev={ev} distanceLabel={distanceInfoFor(ev).label} />
                        </Reveal>
                      ))}
                    </div>
                  </div>
                )}

                {upcomingIftars.length > 0 && (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between gap-2">
                      <h2 className="text-lg sm:text-2xl font-bold text-pine-950">
                        {todayIftars.length > 0 ? 'Upcoming & scheduled iftars' : 'Published community iftars'}
                      </h2>
                      <span className="text-xs text-muted">{upcomingIftars.length} listed</span>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 items-stretch">
                      {upcomingIftars.map((ev, idx) => (
                        <Reveal key={ev.eventId} dir="up" delay={(idx % 3) * 70} className="h-full">
                          <IftarVenueCard ev={ev} distanceLabel={distanceInfoFor(ev).label} />
                        </Reveal>
                      ))}
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        )}
      </section>
      <Modal
        open={Boolean(selectedAppeal)}
        onClose={() => setSelectedAppeal(null)}
        title={selectedAppeal?.orgName || 'Support verified appeal'}
        desc={selectedAppeal ? `${selectedAppeal.eventName} · ${[selectedAppeal.city, selectedAppeal.state && selectedAppeal.state !== selectedAppeal.city ? selectedAppeal.state : '', selectedAppeal.country].filter(Boolean).join(', ')}` : undefined}
        footer={<Button variant="secondary" onClick={() => setSelectedAppeal(null)}>Close</Button>}
      >
        {selectedAppeal && (() => {
          const shownFund = selectedAppeal.funding.tracking === 'received_only' ? selectedAppeal.funding.received : selectedAppeal.funding.pledged
          const pct = selectedAppeal.funding.target > 0 ? Math.min(Math.round((shownFund / selectedAppeal.funding.target) * 100), 100) : 0
          const hasBank = Boolean(selectedAppeal.bank?.bank || selectedAppeal.bank?.number || selectedAppeal.bank?.name)
          const mapsHref = buildDirectionsUrl(selectedAppeal.mapsUrl, [selectedAppeal.venue, selectedAppeal.city, selectedAppeal.country])
          return (
            <div className="space-y-4">
              {safeImageSrc(selectedAppeal.flyerUrl) && (
                <div className="rounded-xl overflow-hidden border border-sand-200 bg-pine-950">
                  <img
                    src={safeImageSrc(selectedAppeal.flyerUrl)!}
                    alt={`${selectedAppeal.orgName} official flyer`}
                    className="w-full max-h-72 object-contain block mx-auto"
                  />
                </div>
              )}
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone="green"><ShieldCheck size={12} />Verified by IftarLink</Badge>
                {selectedAppeal.endDate && (
                  <span className="text-xs text-muted">
                    {fmtDate(selectedAppeal.date, { day: 'numeric', month: 'short', year: 'numeric' })} – {fmtDate(selectedAppeal.endDate, { day: 'numeric', month: 'short', year: 'numeric' })}
                  </span>
                )}
              </div>

              {selectedAppeal.funding.target > 0 && (
                <div className="rounded-xl bg-ivory-50 border border-sand-200 p-3.5 space-y-2">
                  <div className="flex justify-between items-baseline text-sm">
                    <span className="font-semibold text-ink tabular-nums">
                      {formatMoney(shownFund, selectedAppeal.currency)} <span className="text-muted font-normal">of {formatMoney(selectedAppeal.funding.target, selectedAppeal.currency)}</span>
                    </span>
                    <span className="font-bold text-pine-800 tabular-nums">{pct}%</span>
                  </div>
                  <Coverage
                    required={selectedAppeal.funding.target}
                    pledged={selectedAppeal.funding.tracking === 'received_only' ? selectedAppeal.funding.received : selectedAppeal.funding.pledged}
                    received={selectedAppeal.funding.received}
                    height={9}
                  />
                  {selectedAppeal.funding.note && <p className="text-xs text-muted">{selectedAppeal.funding.note}</p>}
                </div>
              )}

              {hasBank ? (
                <div className="rounded-xl border border-pine-200 bg-pine-50/70 p-4 space-y-2">
                  <p className="text-xs font-semibold uppercase tracking-wide text-pine-800">Transfer directly (₦0 platform fees)</p>
                  <div className="space-y-1 text-sm">
                    {selectedAppeal.bank.bank && <p className="text-muted">Bank: <strong className="text-ink">{selectedAppeal.bank.bank}</strong></p>}
                    {selectedAppeal.bank.name && <p className="text-muted">Account name: <strong className="text-ink">{selectedAppeal.bank.name}</strong></p>}
                    {selectedAppeal.bank.number && (
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                        <span className="font-mono text-lg font-bold text-pine-950 tracking-wide">{selectedAppeal.bank.number}</span>
                        <Button
                          type="button"
                          size="sm"
                          onClick={() => {
                            navigator.clipboard?.writeText(selectedAppeal.bank.number)
                            toast(`Account number copied for ${selectedAppeal.orgName}`)
                          }}
                        >
                          <Copy size={13} />Copy account
                        </Button>
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                <Alert tone="info">No receiving bank account listed yet. Use the official contact details below to reach this organisation.</Alert>
              )}

              {(selectedAppeal.phone || selectedAppeal.email || mapsHref) && (
                <div className="rounded-xl border border-sand-200 bg-white p-3.5 space-y-2 text-sm">
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted">Official contacts</p>
                  {selectedAppeal.phone && (
                    <a href={`tel:${selectedAppeal.phone}`} className="flex items-center gap-2 text-pine-800 hover:underline">
                      <Phone size={14} />{selectedAppeal.phone}
                    </a>
                  )}
                  {selectedAppeal.email && (
                    <a href={`mailto:${selectedAppeal.email}`} className="flex items-center gap-2 text-pine-800 hover:underline">
                      <Mail size={14} />{selectedAppeal.email}
                    </a>
                  )}
                  {mapsHref && (
                    <a href={mapsHref} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-pine-700 font-semibold hover:underline pt-1">
                      <ExternalLink size={14} />Open location in Google Maps
                    </a>
                  )}
                </div>
              )}
            </div>
          )
        })()}
      </Modal>
      <CtaBand />
    </>
  )
}
