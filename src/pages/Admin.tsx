import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Bell, Building2, CheckCircle2, ExternalLink, Flag, Landmark, Lock, Mail, MapPin, Phone, RefreshCw, ShieldCheck, XCircle } from 'lucide-react'
import { Alert, Badge, Button, Card, CardHeader, EmptyState, Field, Input, Logo, Modal, PageHeader, SearchInput, Segmented, Stat, StatusBadge, Tabs, Textarea, Toggle, useToast } from '../components/ui'
import { fmtDate } from '../lib/data'
import { Link } from '../lib/router'
import { disableAdminPush, enableAdminPush, getCurrentPushSubscription, getStoredPushAudience, isIosSafariWithoutStandalone, isPushSupported, sendAdminTestPush } from '../lib/push'
import { supabase } from '../lib/supabase'
import { checkAccountNameMatch, safeHttpUrl, safeImageSrc, type VerificationProof } from '../lib/trust'

type VerificationStatus = 'verified' | 'in_review' | 'unverified'

interface AdminOrg {
  id: string
  name: string
  slug: string
  address: string
  city: string
  country: string
  phone: string
  email: string
  verification: VerificationStatus
  bank: {
    bankName?: string
    accountName?: string
    accountNumber?: string
    bank?: string
    name?: string
    number?: string
    instructions?: string
    flyerUrl?: string
    eventFlyers?: Record<string, string>
    verificationProof?: Partial<VerificationProof>
  }
  eventCount: number
  pledgeCount: number
  createdAt: string
}

interface AdminReport {
  id: string
  event_id: string
  reason: string
  detail: string
  created_at: string
  event_name: string | null
  event_status: string | null
  org_name: string | null
}

interface AdminEvent {
  id: string
  name: string
  date: string
  status: string
  venue: string
  expected: number
  org_name: string | null
  org_verification: VerificationStatus | null
}

interface OverviewResponse {
  stats: {
    pendingReview: number
    verifiedOrgs: number
    publishedEvents: number
    openReports: number
  }
  organisations: AdminOrg[]
  reports: AdminReport[]
  events: AdminEvent[]
  dataSource?: 'supabase' | 'sqlite'
  adminProtected: boolean
}

const KEY_STORAGE = 'iftarlink_admin_key'

function verificationBadge(v: VerificationStatus | null | undefined) {
  if (v === 'verified') return <Badge tone="solid" dot>Verified</Badge>
  if (v === 'in_review') return <Badge tone="gold" dot>In review</Badge>
  return <Badge tone="neutral" dot>Needs update</Badge>
}

export function AdminPage() {
  const toast = useToast()
  const [adminKey, setAdminKey] = useState(() => (typeof sessionStorage !== 'undefined' ? sessionStorage.getItem(KEY_STORAGE) || '' : ''))
  const [keyInput, setKeyInput] = useState('')
  const [keyErr, setKeyErr] = useState('')
  const [data, setData] = useState<OverviewResponse | null>(null)
  const mountedRef = useRef(false)
  const [loading, setLoading] = useState(true)
  const [locked, setLocked] = useState(false)
  const [error, setError] = useState('')
  const [tab, setTab] = useState<'orgs' | 'reports' | 'events'>('orgs')
  const [statusFilter, setStatusFilter] = useState<'all' | VerificationStatus>('all')
  const [query, setQuery] = useState('')
  const [busyId, setBusyId] = useState<string | null>(null)
  const [rejectTarget, setRejectTarget] = useState<AdminOrg | null>(null)
  const [rejectReason, setRejectReason] = useState('')
  const [pushSupported] = useState(() => isPushSupported())
  const [iosNeedsInstall] = useState(() => isIosSafariWithoutStandalone())
  const [adminPushOn, setAdminPushOn] = useState(false)
  const [adminPushBusy, setAdminPushBusy] = useState(false)
  const [testingAdminPush, setTestingAdminPush] = useState(false)

  useEffect(() => {
    let active = true
    if (!pushSupported) return
    void getCurrentPushSubscription().then((sub) => {
      if (!active) return
      const granted = Boolean(sub && typeof Notification !== 'undefined' && Notification.permission === 'granted')
      setAdminPushOn(granted && getStoredPushAudience() === 'admin')
    })
    return () => { active = false }
  }, [pushSupported])

  const toggleAdminPush = async (wantOn: boolean) => {
    setAdminPushBusy(true)
    try {
      if (wantOn) {
        const res = await enableAdminPush(adminKey || undefined)
        if (res.ok) {
          setAdminPushOn(true)
          toast('Admin push alerts enabled on this device')
        } else {
          setAdminPushOn(false)
          toast(res.error || 'Could not enable admin push alerts', 'error')
        }
      } else {
        await disableAdminPush(adminKey || undefined)
        setAdminPushOn(false)
        toast('Admin push alerts turned off on this device')
      }
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not update admin push alerts', 'error')
    } finally {
      setAdminPushBusy(false)
    }
  }

  const runAdminPushTest = async () => {
    setTestingAdminPush(true)
    try {
      const res = await sendAdminTestPush(adminKey || undefined)
      toast(`Admin test notification sent (${res.sent} device${res.sent === 1 ? '' : 's'})`)
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Admin test push failed', 'error')
    } finally {
      setTestingAdminPush(false)
    }
  }

  const adminFetch = useCallback(
    async (url: string, init: RequestInit = {}, overrideKey?: string) => {
      const headers = new Headers(init.headers)
      if (init.body && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json')
      const key = overrideKey ?? adminKey
      if (key) headers.set('x-admin-key', key)
      if (supabase && !headers.has('Authorization')) {
        const { data: sess } = await supabase.auth.getSession()
        const token = sess?.session?.access_token
        if (token) headers.set('Authorization', `Bearer ${token}`)
      }
      return fetch(url, { credentials: 'include', ...init, headers })
    },
    [adminKey],
  )

  const load = useCallback(
    async (overrideKey?: string) => {
      setLoading(true)
      setError('')
      try {
        const res = await adminFetch('/api/admin/overview', {}, overrideKey)
        if (res.status === 403) {
          setLocked(true)
          setData(null)
          return
        }
        const contentType = res.headers.get('content-type') || ''
        if (!contentType.toLowerCase().includes('application/json')) {
          throw new Error(`Admin API returned ${contentType || 'an unknown content type'} instead of JSON`)
        }
        if (!res.ok) {
          const payload = await res.json().catch(() => null)
          const msg = payload?.error || `Failed to load admin overview (${res.status})`
          throw new Error(payload?.hint ? `${msg} (${payload.hint})` : msg)
        }
        const json = (await res.json()) as OverviewResponse
        setLocked(false)
        setData(json)
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unable to reach admin API')
      } finally {
        setLoading(false)
      }
    },
    [adminFetch],
  )

  useEffect(() => {
    if (mountedRef.current) return
    mountedRef.current = true
    void load()
  }, [load])

  const unlockWithKey = (e: React.FormEvent) => {
    e.preventDefault()
    const clean = keyInput.trim()
    if (!clean) {
      setKeyErr('Enter your admin access key')
      return
    }
    setKeyErr('')
    if (typeof sessionStorage !== 'undefined') sessionStorage.setItem(KEY_STORAGE, clean)
    setAdminKey(clean)
    void load(clean)
  }

  const updateVerification = async (org: AdminOrg, status: VerificationStatus, reason = '') => {
    setBusyId(org.id)
    try {
      const res = await adminFetch(`/api/admin/organisations/${encodeURIComponent(org.id)}/verification`, {
        method: 'POST',
        body: JSON.stringify({
          status,
          reason,
          appUrl: typeof window !== 'undefined' ? window.location.origin : '',
        }),
      })
      const payload = await res.json().catch(() => null)
      if (!res.ok) throw new Error(payload?.error || 'Could not update verification status')

      const label = status === 'verified' ? `${org.name} verified` : status === 'unverified' ? `Update requested from ${org.name}` : `${org.name} moved to In Review`
      toast(payload?.emailSent ? `${label} — notification email sent` : label)
      setRejectTarget(null)
      setRejectReason('')
      await load()
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Action failed', 'error')
    } finally {
      setBusyId(null)
    }
  }

  const unpublishEvent = async (eventId: string, eventName?: string | null) => {
    setBusyId(eventId)
    try {
      const res = await adminFetch(`/api/admin/events/${encodeURIComponent(eventId)}/unpublish`, { method: 'POST' })
      const payload = await res.json().catch(() => null)
      if (!res.ok) throw new Error(payload?.error || 'Could not unpublish event')
      toast(`Unpublished ${eventName || 'event'} (moved to draft)`)
      await load()
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Action failed', 'error')
    } finally {
      setBusyId(null)
    }
  }

  const dismissReport = async (reportId: string) => {
    setBusyId(reportId)
    try {
      const res = await adminFetch(`/api/admin/reports/${encodeURIComponent(reportId)}`, { method: 'DELETE' })
      const payload = await res.json().catch(() => null)
      if (!res.ok) throw new Error(payload?.error || 'Could not dismiss report')
      toast('Report dismissed')
      await load()
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Action failed', 'error')
    } finally {
      setBusyId(null)
    }
  }

  const filteredOrgs = useMemo(() => {
    if (!data) return []
    const q = query.trim().toLowerCase()
    return data.organisations.filter((o) => {
      if (statusFilter !== 'all' && o.verification !== statusFilter) return false
      if (!q) return true
      return [o.name, o.email, o.city, o.country, o.bank?.accountName || '', o.bank?.bankName || ''].some((s) =>
        s.toLowerCase().includes(q),
      )
    })
  }, [data, query, statusFilter])

  return (
    <div className="min-h-screen bg-ivory-100 text-ink">
      <header className="sticky top-0 z-20 border-b border-sand-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-3 gap-y-2 px-4 py-3 sm:px-6 sm:py-3.5">
          <div className="flex flex-wrap items-center gap-2 sm:gap-3 min-w-0">
            <Link to="/" className="shrink-0"><Logo /></Link>
            <Badge tone="solid">Platform Admin</Badge>
            {data && (
              <Badge tone="green">Live &middot; {data.dataSource === 'supabase' ? 'Supabase' : 'Local DB'}</Badge>
            )}
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <Button variant="ghost" size="sm" onClick={() => void load()} disabled={loading} className="whitespace-nowrap">
              <RefreshCw className={`size-4 ${loading ? 'animate-spin' : ''}`} /> Refresh
            </Button>
            <Button variant="secondary" size="sm" to="/app" className="whitespace-nowrap">Back to Workspace</Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <PageHeader
          title="Platform Administration"
          desc="Review organisation verification requests, inspect bank & contact details, and moderate reported public iftar pages."
        />

        {locked ? (
          <Card className="mx-auto max-w-md p-6">
            <div className="flex items-center gap-2.5 text-pine-700 font-semibold mb-2">
              <Lock className="size-5" /> Admin Access Required
            </div>
            <p className="text-sm text-muted mb-4">
              Sign in with an account listed in <code className="text-xs bg-ivory-50 px-1.5 py-0.5 rounded border border-sand-200">ADMIN_EMAILS</code>, or enter your <code className="text-xs bg-ivory-50 px-1.5 py-0.5 rounded border border-sand-200">ADMIN_ACCESS_KEY</code> below.
            </p>
            <form onSubmit={unlockWithKey} className="space-y-4" noValidate>
              <Field label="Admin access key" required error={keyErr}>
                <Input
                  type="password"
                  value={keyInput}
                  invalid={!!keyErr}
                  onChange={(e) => { setKeyInput(e.target.value); setKeyErr('') }}
                  placeholder="Enter ADMIN_ACCESS_KEY"
                />
              </Field>
              <div className="flex items-center gap-2">
                <Button type="submit">Unlock Admin Panel</Button>
                <Button variant="secondary" to="/signin">Sign In</Button>
              </div>
            </form>
          </Card>
        ) : error ? (
          <Alert
            tone="error"
            title="Could not load admin dashboard"
            action={<Button size="sm" onClick={() => void load()}>Retry</Button>}
          >
            {error}. Ensure the backend server is running (<code className="text-xs">npm run server</code>).
          </Alert>
        ) : loading && !data ? (
          <Card className="p-8 text-center text-sm text-muted">Loading platform overview...</Card>
        ) : data ? (
          <div className="space-y-6">
            {!data.adminProtected && (
              <Alert tone="warn" title="Admin protection not yet configured">
                Set <code className="text-xs">ADMIN_EMAILS</code> or <code className="text-xs">ADMIN_ACCESS_KEY</code> in <code className="text-xs">.env.local</code> before deploying so only you can access this page.
              </Alert>
            )}
            {data.dataSource === 'sqlite' && (
              <Alert tone="info" title="Connected to local database (demo data excluded)">
                To pull live organisations and events straight from your Supabase project, add <code className="text-xs">SUPABASE_SERVICE_ROLE_KEY</code> to <code className="text-xs">.env.local</code> and restart <code className="text-xs">npm run server</code>.
              </Alert>
            )}

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
              <Stat label="Pending review" value={data.stats.pendingReview} sub="Awaiting verification" tone={data.stats.pendingReview > 0 ? 'warn' : undefined} />
              <Stat label="Verified orgs" value={data.stats.verifiedOrgs} sub="Trusted badge active" />
              <Stat label="Published events" value={data.stats.publishedEvents} sub="Live public pages" />
              <Stat label="Open reports" value={data.stats.openReports} sub="Community flags" tone={data.stats.openReports > 0 ? 'warn' : undefined} />
            </div>

            <Card className="p-4 sm:p-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-2 font-semibold text-sm text-ink">
                    <Bell size={16} className="text-pine-700 shrink-0" />
                    <span>Admin submission push alerts</span>
                  </div>
                  <p className="text-xs text-muted">
                    {iosNeedsInstall
                      ? 'On iPhone/iPad Safari, tap Share → Add to Home Screen first to enable admin push alerts.'
                      : 'Get notified immediately on this device when a mosque registers or submits verification for review.'}
                  </p>
                </div>
                {pushSupported && !iosNeedsInstall && (
                  <div className="flex flex-wrap items-center gap-3 shrink-0">
                    <div className={adminPushBusy ? 'opacity-70 pointer-events-none' : ''}>
                      <Toggle
                        checked={adminPushOn}
                        onChange={(v) => { void toggleAdminPush(v) }}
                        label={adminPushOn ? 'Alerts on' : 'Enable alerts'}
                      />
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      loading={testingAdminPush}
                      disabled={!adminPushOn || adminPushBusy}
                      onClick={() => { void runAdminPushTest() }}
                    >
                      Send test alert
                    </Button>
                  </div>
                )}
              </div>
            </Card>

            <Tabs
              value={tab}
              onChange={(v) => setTab(v as 'orgs' | 'reports' | 'events')}
              tabs={[
                { value: 'orgs', label: 'Verification Requests', count: data.organisations.length },
                { value: 'reports', label: 'Fraud Reports', count: data.reports.length },
                { value: 'events', label: 'All Events', count: data.events.length },
              ]}
            />

            {tab === 'orgs' && (
              <div className="space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <Segmented
                    value={statusFilter}
                    onChange={(v) => setStatusFilter(v as 'all' | VerificationStatus)}
                    options={[
                      { value: 'all', label: 'All' },
                      { value: 'in_review', label: 'In review' },
                      { value: 'verified', label: 'Verified' },
                      { value: 'unverified', label: 'Needs update' },
                    ]}
                  />
                  <SearchInput
                    value={query}
                    onChange={setQuery}
                    placeholder="Search org, email, city or bank..."
                    className="sm:w-72"
                  />
                </div>

                {filteredOrgs.length === 0 ? (
                  <EmptyState
                    icon={<Building2 className="size-6" />}
                    title={statusFilter === 'all' && !query ? 'No live organisations yet' : 'No matching organisations'}
                    desc={
                      statusFilter === 'all' && !query
                        ? 'Real organisations that sign up and submit verification details will appear here automatically.'
                        : 'Try clearing the search filter or check another verification status tab.'
                    }
                  />
                ) : (
                  <div className="grid gap-4">
                    {filteredOrgs.map((org) => {
                      const bankName = org.bank?.bankName || org.bank?.bank || ''
                      const accountName = org.bank?.accountName || org.bank?.name || ''
                      const accountNumber = org.bank?.accountNumber || org.bank?.number || ''
                      const hasBank = Boolean(bankName || accountNumber || accountName)
                      const nameMatch = checkAccountNameMatch(org.name, accountName)
                      const vp = org.bank?.verificationProof
                      const safeMapsUrl = safeHttpUrl(vp?.mapsUrl)
                      const safeProofDoc = safeImageSrc(vp?.proofDoc)
                      const flyerImg = safeImageSrc(
                        org.bank?.flyerUrl ||
                        (org.bank?.eventFlyers ? Object.values(org.bank.eventFlyers).find(Boolean) : '') ||
                        '',
                      )
                      return (
                        <Card key={org.id} className="p-5">
                          <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                            <div className="space-y-2.5 min-w-0">
                              <div className="flex flex-wrap items-center gap-2.5">
                                <h3 className="text-[17px] font-semibold text-ink">{org.name}</h3>
                                {verificationBadge(org.verification)}
                                <span className="text-xs text-muted">
                                  {org.eventCount} events &middot; {org.pledgeCount} pledges
                                </span>
                              </div>

                              <div className="flex flex-wrap gap-x-5 gap-y-1.5 text-sm text-muted">
                                <span className="inline-flex items-center gap-1.5">
                                  <Mail className="size-3.5 text-pine-700" /> {org.email}
                                </span>
                                {org.phone && (
                                  <span className="inline-flex items-center gap-1.5">
                                    <Phone className="size-3.5 text-pine-700" /> {org.phone}
                                  </span>
                                )}
                                <span className="inline-flex items-center gap-1.5">
                                  <MapPin className="size-3.5 text-pine-700" /> {[org.address, org.city, org.country].filter(Boolean).join(', ')}
                                </span>
                              </div>

                              <div className="rounded-xl border border-sand-200 bg-ivory-50 px-3.5 py-2.5 text-xs text-muted space-y-1.5">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <span className="flex items-center gap-1.5 font-semibold text-ink">
                                    <Landmark className="size-3.5 text-pine-700" /> Receiving Account Details
                                  </span>
                                  {hasBank && (
                                    <Badge tone={nameMatch.status === 'match' ? 'green' : 'gold'}>
                                      {nameMatch.status === 'match' ? 'Account matches org' : 'Name mismatch — check'}
                                    </Badge>
                                  )}
                                </div>
                                {hasBank ? (
                                  <div className="flex flex-wrap gap-x-4 gap-y-1">
                                    {bankName && <span>Bank: <strong className="text-ink">{bankName}</strong></span>}
                                    {accountName && <span>Account Name: <strong className="text-ink">{accountName}</strong></span>}
                                    {accountNumber && <span>Account No: <strong className="text-ink">{accountNumber}</strong></span>}
                                  </div>
                                ) : (
                                  <span>No bank account submitted yet.</span>
                                )}
                              </div>

                              {(vp?.imamName || vp?.regRef || safeMapsUrl || safeProofDoc || flyerImg) && (
                                <div className="rounded-xl border border-sand-200 bg-white px-3.5 py-2.5 text-xs text-muted space-y-2">
                                  <p className="font-semibold text-ink flex items-center gap-1.5">
                                    <ShieldCheck className="size-3.5 text-pine-700" /> Verification Evidence &amp; Donation Flyer
                                  </p>
                                  <div className="flex flex-wrap gap-x-4 gap-y-1">
                                    {vp?.imamName && <span>Lead Officer: <strong className="text-ink">{vp.imamName}</strong>{vp.imamPhone ? ` (${vp.imamPhone})` : ''}</span>}
                                    {vp?.treasurerName && <span>2nd Officer: <strong className="text-ink">{vp.treasurerName}</strong>{vp.treasurerEmail ? ` (${vp.treasurerEmail})` : ''}</span>}
                                    {vp?.regRef && <span>CAC / Ref: <strong className="text-ink">{vp.regRef}</strong></span>}
                                    {safeMapsUrl && (
                                      <a href={safeMapsUrl} target="_blank" rel="noreferrer" className="text-pine-700 font-semibold hover:underline inline-flex items-center gap-1">
                                        Google Maps Pin <ExternalLink className="size-3" />
                                      </a>
                                    )}
                                  </div>
                                  {(safeProofDoc || flyerImg) && (
                                    <div className="flex flex-wrap gap-3 pt-1">
                                      {safeProofDoc && (
                                        <a href={safeProofDoc} target="_blank" rel="noreferrer" className="block rounded-lg border border-sand-200 bg-ivory-50 p-1.5 hover:border-pine-500">
                                          <span className="block text-[11px] font-semibold text-ink mb-1">CAC / Letterhead Proof</span>
                                          <img src={safeProofDoc} alt="Verification proof" className="h-24 w-36 object-cover rounded" />
                                        </a>
                                      )}
                                      {flyerImg && (
                                        <a href={flyerImg} target="_blank" rel="noreferrer" className="block rounded-lg border border-sand-200 bg-ivory-50 p-1.5 hover:border-pine-500">
                                          <span className="block text-[11px] font-semibold text-ink mb-1">Donation Flyer</span>
                                          <img src={flyerImg} alt="Donation flyer" className="h-24 w-36 object-cover rounded" />
                                        </a>
                                      )}
                                    </div>
                                  )}
                                </div>
                              )}
                            </div>

                            <div className="flex flex-wrap items-center gap-2 shrink-0">
                              {org.verification !== 'verified' && (
                                <Button
                                  size="sm"
                                  disabled={busyId === org.id}
                                  onClick={() => void updateVerification(org, 'verified')}
                                >
                                  <CheckCircle2 className="size-4" /> Approve &amp; Verify
                                </Button>
                              )}
                              {org.verification !== 'unverified' && (
                                <Button
                                  variant="secondary"
                                  size="sm"
                                  disabled={busyId === org.id}
                                  onClick={() => {
                                    setRejectTarget(org)
                                    setRejectReason('')
                                  }}
                                >
                                  <XCircle className="size-4" /> Request Update
                                </Button>
                              )}
                              {org.verification === 'unverified' && (
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  disabled={busyId === org.id}
                                  onClick={() => void updateVerification(org, 'in_review')}
                                >
                                  <ShieldCheck className="size-4" /> Move to Review
                                </Button>
                              )}
                            </div>
                          </div>
                        </Card>
                      )
                    })}
                  </div>
                )}
              </div>
            )}

            {tab === 'reports' && (
              <div className="space-y-3">
                {data.reports.length === 0 ? (
                  <EmptyState
                    icon={<Flag className="size-6" />}
                    title="No open fraud reports"
                    desc="Public event page reports submitted by community members will appear here for review."
                  />
                ) : (
                  data.reports.map((rep) => (
                    <Card key={rep.id} className="p-5">
                      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                        <div className="space-y-1.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <Badge tone="red" dot>{rep.reason}</Badge>
                            <span className="font-semibold text-ink">{rep.event_name || rep.event_id}</span>
                            {rep.org_name && <span className="text-xs text-muted">by {rep.org_name}</span>}
                            {rep.event_status && <StatusBadge status={rep.event_status} />}
                          </div>
                          {rep.detail && <p className="text-sm text-muted">{rep.detail}</p>}
                          <p className="text-xs text-faint">Reported on {rep.created_at}</p>
                        </div>
                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          {rep.event_status === 'published' && (
                            <Button
                              variant="danger"
                              size="sm"
                              disabled={busyId === rep.event_id}
                              onClick={() => void unpublishEvent(rep.event_id, rep.event_name)}
                            >
                              Unpublish Event
                            </Button>
                          )}
                          <Button
                            variant="secondary"
                            size="sm"
                            disabled={busyId === rep.id}
                            onClick={() => void dismissReport(rep.id)}
                          >
                            Dismiss
                          </Button>
                        </div>
                      </div>
                    </Card>
                  ))
                )}
              </div>
            )}

            {tab === 'events' && (
              <div className="space-y-3">
                {data.events.length === 0 ? (
                  <EmptyState
                    title="No events found"
                    desc="Organisations have not created any iftar events yet."
                  />
                ) : (
                  <Card className="overflow-hidden">
                    <CardHeader title="All Platform Events" desc="Monitor live public pages and unpublish suspicious listings immediately." />
                    <div className="divide-y divide-sand-200 px-5 pb-4">
                      {data.events.map((ev) => (
                        <div key={ev.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 py-3.5">
                          <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-semibold text-ink">{ev.name}</span>
                              <StatusBadge status={ev.status} />
                              {verificationBadge(ev.org_verification)}
                            </div>
                            <div className="text-xs text-muted">
                              {ev.org_name || 'Organisation'} &middot; {ev.date ? fmtDate(ev.date) : 'No date'} &middot; {ev.venue} &middot; {ev.expected} guests
                            </div>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            {ev.status === 'published' && (
                              <>
                                <a
                                  href={`/e/${encodeURIComponent(ev.id)}`}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="inline-flex items-center gap-1 rounded-full border border-sand-200 bg-white px-3 py-1.5 text-xs font-semibold text-ink hover:bg-ivory-50"
                                >
                                  View <ExternalLink className="size-3" />
                                </a>
                                <Button
                                  variant="danger"
                                  size="sm"
                                  disabled={busyId === ev.id}
                                  onClick={() => void unpublishEvent(ev.id, ev.name)}
                                >
                                  Unpublish
                                </Button>
                              </>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </Card>
                )}
              </div>
            )}
          </div>
        ) : null}
      </main>

      <Modal
        open={Boolean(rejectTarget)}
        onClose={() => setRejectTarget(null)}
        title={`Request verification update${rejectTarget ? ` — ${rejectTarget.name}` : ''}`}
        desc="Explain what needs to be fixed. This message is emailed to the organisation via Brevo."
        footer={
          <>
            <Button variant="secondary" onClick={() => setRejectTarget(null)}>Cancel</Button>
            <Button
              variant="danger"
              disabled={!rejectTarget || busyId === rejectTarget.id}
              onClick={() => rejectTarget && void updateVerification(rejectTarget, 'unverified', rejectReason)}
            >
              Send Update Request
            </Button>
          </>
        }
      >
        <Field label="Reason / required evidence" hint="e.g. Account name does not match mosque name, or please submit official CAC/trustee letter.">
          <Textarea
            rows={4}
            value={rejectReason}
            onChange={(e) => setRejectReason(e.target.value)}
            placeholder="Describe what the organisation should update or upload..."
          />
        </Field>
      </Modal>
    </div>
  )
}
