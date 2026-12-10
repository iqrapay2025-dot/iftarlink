import { useEffect, useMemo, useState } from 'react'
import { ArrowRight, Banknote, CalendarDays, Check, Clock, Copy, ExternalLink, HandHeart, MapPin, ShieldCheck, Users } from 'lucide-react'
import { Alert, Badge, Button, Card, Coverage, EmptyState, Reveal, SearchInput, Select, Skeleton, cn, fmt, formatMoney, useToast } from '../components/ui'
import { CtaBand } from '../components/SiteLayout'
import { fmtDate, type FundingTrackingMode } from '../lib/data'
import { buildDirectionsUrl, safeImageSrc } from '../lib/trust'

export interface DiscoverAppeal {
  eventId: string
  eventName: string
  day: number
  date: string
  time: string
  venue: string
  orgName: string
  city: string
  country: string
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
  country: string
  expected: number
  orgName: string
  logoUrl: string
  verification: 'unverified' | 'in_review' | 'verified'
  mapsUrl: string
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

function IftarVenueCard({ ev }: { ev: DiscoverIftar }) {
  const mapsHref = buildDirectionsUrl(ev.mapsUrl, [ev.venue, ev.address, ev.city, ev.country])
  const fullLoc = [ev.venue, ev.address, ev.city].filter(Boolean).join(', ')
  return (
    <Card className={cn('flex flex-col justify-between gap-4 hover:shadow-pop transition-shadow', ev.isToday && 'border-pine-500 ring-1 ring-pine-500/30')}>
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
            </div>
            <p className="text-xs text-muted mt-0.5">{[ev.city, ev.country].filter(Boolean).join(', ')}</p>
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

      <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-sand-200">
        <Button size="sm" variant={ev.isToday ? 'primary' : 'secondary'} className="flex-1 min-w-0" to={`/e/${ev.eventId}`}>
          {ev.hasOpenNeeds ? 'Details & support' : 'View event'}
          <ArrowRight size={14} />
        </Button>
        {mapsHref && (
          <a
            href={mapsHref}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center justify-center gap-1.5 min-h-9 px-3.5 py-1.5 rounded-full border border-sand-300 bg-white text-[13px] font-semibold text-pine-800 hover:bg-ivory-50 whitespace-nowrap"
          >
            <ExternalLink size={13} />
            Directions
          </a>
        )}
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

  useEffect(() => {
    let active = true
    setLoading(true)
    fetch('/api/public/discover')
      .then(async (r) => (r.ok && (r.headers.get('content-type') || '').includes('json') ? (r.json() as Promise<DiscoverPayload>) : null))
      .then((json) => {
        if (active && json) setData(json)
      })
      .catch(() => null)
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  const matches = (item: { orgName: string; eventName: string; venue: string; city: string }) => {
    if (city !== 'all' && item.city.toLowerCase() !== city.toLowerCase()) return false
    const needle = q.trim().toLowerCase()
    if (!needle) return true
    return [item.orgName, item.eventName, item.venue, item.city].some((s) => s.toLowerCase().includes(needle))
  }

  const filteredAppeals = useMemo(() => (data?.appeals || []).filter(matches), [data, q, city])
  const filteredIftars = useMemo(() => (data?.iftars || []).filter(matches), [data, q, city])
  const todayIftars = filteredIftars.filter((x) => x.isToday)
  const upcomingIftars = filteredIftars.filter((x) => !x.isToday)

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

      <section className="max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-10 space-y-5 sm:space-y-6">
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

          <div className="flex flex-col sm:flex-row gap-2.5 w-full lg:w-auto">
            <div className="w-full sm:w-64">
              <SearchInput value={q} onChange={setQ} placeholder="Search mosque, event or city" />
            </div>
            <div className="w-full sm:w-44">
              <Select aria-label="Filter by city" value={city} onChange={(e) => setCity(e.target.value)}>
                <option value="all">All cities</option>
                {(data?.cities || []).map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </Select>
            </div>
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
                  title="No verified public appeals match yet"
                  desc="Organisations currently completing verification can still share their direct WhatsApp links. Check Iftars today & upcoming or register your mosque."
                  action={
                    <div className="flex flex-wrap justify-center gap-2.5">
                      <Button variant="secondary" onClick={() => setTab('iftars')}>Browse all iftars</Button>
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
                  const hasSupplyTrack = (a.itemsCount ?? a.topItems.length) > 0 || itemsCovered > 0 || a.funding.target === 0
                  const fundReceivedOnly = Math.max(0, a.funding.received)
                  const fundPledgedOnly = Math.max(a.funding.pledged - a.funding.received, 0)
                  const bannerImg = safeImageSrc(a.flyerUrl) || '/images/explore-community.jpg?v=2'
                  return (
                    <Reveal key={a.eventId} dir="up" delay={(idx % 3) * 70} className="h-full">
                    <Card pad={false} className="h-full overflow-hidden flex flex-col justify-between hover:shadow-pop transition-shadow">
                      <div>
                        <div className="relative h-32 bg-pine-900 overflow-hidden">
                          <img src={bannerImg} alt={a.orgName} className="w-full h-full object-cover opacity-90 block" />
                          <div className="absolute inset-0 bg-linear-to-t from-pine-950/75 via-transparent to-transparent" />
                          <div className="absolute bottom-2.5 left-3 right-3 flex items-center justify-between gap-2">
                            <Badge tone="green"><ShieldCheck size={11} />Verified</Badge>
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
                              <p className="text-xs text-muted mt-0.5">{[a.city, a.country].filter(Boolean).join(', ')}</p>
                            </div>
                          </div>

                          <div>
                            <h3 className="font-bold text-base sm:text-lg text-pine-950 leading-snug">{a.eventName}</h3>
                            <p className="text-xs text-muted mt-0.5">{fmtDate(a.date, { weekday: 'short', day: 'numeric', month: 'short' })} · {a.time}</p>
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

                      <div className="px-4 sm:px-5 pb-4 sm:pb-5">
                        <Button size="md" variant={a.completed ? 'secondary' : 'primary'} className="w-full" to={`/e/${a.eventId}`}>
                          {a.completed ? 'View completed appeal' : 'Donate or pledge'}
                          <ArrowRight size={15} />
                        </Button>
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
                  title="No public iftars match this search"
                  desc="Try clearing your city filter or check back as more mosques publish their Ramadan schedules."
                  action={<Button variant="secondary" onClick={() => { setQ(''); setCity('all') }}>Reset filters</Button>}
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
                          <IftarVenueCard ev={ev} />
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
                          <IftarVenueCard ev={ev} />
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
      <CtaBand />
    </>
  )
}
