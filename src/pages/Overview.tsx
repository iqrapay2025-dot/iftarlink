import { useEffect, useState } from 'react'
import { AlertTriangle, ArrowRight, CalendarDays, CalendarRange, CheckCircle2, Circle, Clock, HandCoins, ShieldCheck, Truck, Users } from 'lucide-react'
import { Alert, Badge, Button, Card, CardHeader, Coverage, CoverageLegend, EmptyState, Modal, PageHeader, Skeleton, Stat, StatusBadge, cn, fmt, formatMoney, useLoading } from '../components/ui'
import { Link, navigate } from '../lib/router'
import { useStore, type Store } from '../lib/store'
import { addDays, fmtDate, todayIso } from '../lib/data'

export function aggregateItems(st: Store, eventIds: string[]) {
  const map = new Map<string, { item: string; unit: string; required: number; pledged: number; received: number; still: number; surplus: number }>()
  st.requirements.filter((r) => eventIds.includes(r.eventId)).forEach((r) => {
    const s = st.statsFor(r)
    const k = r.item + '|' + r.unit
    const m = map.get(k) ?? { item: r.item, unit: r.unit, required: 0, pledged: 0, received: 0, still: 0, surplus: 0 }
    m.required += r.required; m.pledged += s.pledged; m.received += s.received; m.still += s.stillNeeded; m.surplus += s.surplus
    map.set(k, m)
  })
  return [...map.values()]
}
export const isLate = (due: string, currentDay = todayIso()) => Boolean(due) && due.slice(0, 10) < currentDay

export function Overview() {
  const st = useStore()
  const loading = useLoading(400)
  const prog = st.programmes.find((p) => p.status === 'active') ?? st.programmes[0]
  const currentDay = todayIso(st.org.timezone)
  const upcoming = prog ? st.events.filter((e) => e.programmeId === prog.id && e.status !== 'completed') : []
  const next = upcoming.slice(0, 4)
  const items = aggregateItems(st, upcoming.map((e) => e.id)).sort((a, b) => (b.still / Math.max(b.required, 1)) - (a.still / Math.max(a.required, 1)))
  const totalReq = items.length
  const received = st.financials.filter((f) => f.status === 'received').reduce((a, f) => a + f.amount, 0)
  const expected = st.financials.filter((f) => f.status === 'expected').reduce((a, f) => a + f.amount, 0)
  const vols = upcoming.map((e) => st.eventVolunteers(e.id))
  const vNeed = vols.reduce((a, v) => a + v.needed, 0), vConf = vols.reduce((a, v) => a + v.confirmed, 0)
  const openTasks = st.tasks.filter((t) => t.status !== 'delivered' && t.status !== 'cancelled')
  const lateTasks = openTasks.filter((t) => t.due && (t.due.slice(0, 10) < currentDay || (t.due.slice(0, 10) === currentDay && t.status === 'collection')))
  const sums = upcoming.map((e) => st.eventSummary(e.id))
  const cov = sums.length ? sums.reduce((a, s) => a + s.covered, 0) / sums.length : 0
  const rec = sums.length ? sums.reduce((a, s) => a + s.received, 0) / sums.length : 0
  const awaiting = st.contributions.filter((c) => c.status === 'submitted' && st.events.find((e) => e.id === c.eventId)?.status !== 'completed').length
  const withdrawn = st.contributions.filter((c) => c.status === 'withdrawn').length
  const gapCutoff = addDays(currentDay, 7)
  const gaps = st.vroles.map((r) => ({ r, f: st.roleFill(r.id) })).filter((x) => {
    const ev = st.events.find((e) => e.id === x.r.eventId)
    return x.f.gap > 0 && Boolean(ev && ev.status !== 'completed' && ev.date >= currentDay && ev.date <= gapCutoff)
  }).sort((a, b) => (st.events.find((e) => e.id === a.r.eventId)?.date ?? '').localeCompare(st.events.find((e) => e.id === b.r.eventId)?.date ?? '') || b.f.gap - a.f.gap).slice(0, 5)
  const firstName = st.currentUser?.name?.trim().split(/\s+/)[0] || ''
  const greeting = firstName ? `Assalamu alaikum, ${firstName}` : 'Assalamu alaikum'
  const totalDays = prog ? Math.max(1, Math.round((new Date(prog.end + 'T12:00:00Z').getTime() - new Date(prog.start + 'T12:00:00Z').getTime()) / 864e5) + 1) : 30
  const rawDay = prog ? Math.round((new Date(currentDay + 'T12:00:00Z').getTime() - new Date(prog.start + 'T12:00:00Z').getTime()) / 864e5) + 1 : 0
  const day = Math.min(Math.max(rawDay, 0), totalDays)
  const pctDone = prog ? Math.round((day / totalDays) * 100) : 0

  const vp = st.org.verificationProof
  const hasBank = Boolean(st.org.bank?.bank?.trim() && st.org.bank?.name?.trim() && st.org.bank?.number?.trim())
  const hasEndorsement = Boolean(vp?.imamName?.trim() && vp?.imamPhone?.trim() && vp?.regRef?.trim())
  const hasFlyer = Boolean(st.org.flyerUrl || Object.values(st.org.eventFlyers || {}).some(Boolean))
  const hasLetterhead = Boolean(vp?.proofDoc)
  const needsVerification = st.org.verification !== 'verified'

  const [verifyModal, setVerifyModal] = useState(false)
  useEffect(() => {
    if (loading || !needsVerification || typeof sessionStorage === 'undefined') return
    if (sessionStorage.getItem('iftarlink_verify_modal_seen') === '1') return
    sessionStorage.setItem('iftarlink_verify_modal_seen', '1')
    setVerifyModal(true)
  }, [loading, needsVerification])

  const closeVerifyModal = () => {
    if (typeof sessionStorage !== 'undefined') sessionStorage.setItem('iftarlink_verify_modal_seen', '1')
    setVerifyModal(false)
  }

  const goVerify = () => {
    closeVerifyModal()
    navigate('/app/settings?tab=verify')
  }

  const checklist = [
    {
      title: 'Receiving bank account details',
      desc: 'Bank name, 10-digit account number, and organisation account name matching your mosque or committee.',
      badge: 'Required' as const,
      done: hasBank,
    },
    {
      title: 'Leadership & signed endorsement details',
      desc: 'Imam / Amir contact, CAC/MSA or landmark reference, plus a second officer (Secretary or Treasurer) who receives a confirmation alert.',
      badge: 'Required' as const,
      done: hasEndorsement,
    },
    {
      title: 'Official donation flyer',
      desc: 'Upload your Ramadan appeal or iftar flyer so our review team and donors can verify your programme.',
      badge: 'Recommended' as const,
      done: hasFlyer,
    },
    {
      title: 'Organisation letterhead / CAC certificate',
      desc: 'Upload an official letterhead photo or CAC certificate if available to speed up approval.',
      badge: 'Optional' as const,
      done: hasLetterhead,
    },
  ]

  const verifyBanner = needsVerification ? (
    <div className="mb-6">
      <Alert
        tone="info"
        title={st.org.verification === 'in_review' ? 'Complete your verification checklist before approval' : 'Verify your organisation to accept donations safely'}
        action={
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="secondary" onClick={() => setVerifyModal(true)}>View checklist</Button>
            <Button size="sm" onClick={goVerify}>Go to Verification</Button>
          </div>
        }
      >
        Before IftarLink approves your submission, make sure you add your receiving bank account, leadership endorsement details, and donation flyer (letterhead is optional).
      </Alert>
    </div>
  ) : null

  const verifyChecklistModal = (
    <Modal
      open={verifyModal}
      onClose={closeVerifyModal}
      wide
      title="Before we can approve your submission"
      desc="To protect donors from fraud and impersonation, our review team checks these items before issuing a Verified badge."
      footer={
        <>
          <Button variant="secondary" onClick={closeVerifyModal}>Remind me later</Button>
          <Button onClick={goVerify}><ShieldCheck size={16} /> Complete Verification Now</Button>
        </>
      }
    >
      <div className="space-y-3">
        {checklist.map((item) => (
          <div
            key={item.title}
            className={cn(
              'flex items-start gap-3 rounded-lg border p-3.5',
              item.done ? 'border-pine-200 bg-pine-50/50' : 'border-sand-200 bg-ivory-50',
            )}
          >
            {item.done ? (
              <CheckCircle2 size={18} className="text-pine-700 shrink-0 mt-0.5" />
            ) : (
              <Circle size={18} className="text-faint shrink-0 mt-0.5" />
            )}
            <div className="flex-1 min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-sm font-semibold text-ink">{item.title}</p>
                <Badge tone={item.badge === 'Required' ? 'gold' : item.badge === 'Recommended' ? 'green' : 'neutral'}>
                  {item.badge}
                </Badge>
              </div>
              <p className="text-xs text-muted mt-1 leading-relaxed">{item.desc}</p>
            </div>
          </div>
        ))}
      </div>
    </Modal>
  )

  if (loading) return (
    <div>
      <Skeleton className="h-9 w-full max-w-72 mb-3" /><Skeleton className="h-4 w-full max-w-96 mb-8" />
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">{[1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-28" />)}</div>
      <div className="grid lg:grid-cols-3 gap-6"><Skeleton className="h-96 lg:col-span-2" /><Skeleton className="h-96" /></div>
    </div>
  )

  if (!prog) return (
    <div>
      <PageHeader title={greeting} desc={st.org.name ? `Welcome to ${st.org.name}. Set up your first Ramadan programme to start coordinating iftars.` : 'Welcome to your workspace. Set up your first Ramadan programme to start coordinating iftars.'}
        actions={<Button to="/app/programmes/new">Create Ramadan programme</Button>} />
      {verifyBanner}
      <Card>
        <EmptyState
          icon={<CalendarRange size={22} />}
          title="No Ramadan programme yet"
          desc="Create your organisation’s programme, add iftar nights, and publish shareable pledge links for your community."
          action={<Button to="/app/programmes/new">Create first programme</Button>}
        />
      </Card>
      {verifyChecklistModal}
    </div>
  )

  return (
    <div>
      <PageHeader title={greeting} desc={`Here is where ${prog.name} stands today, ${fmtDate(currentDay, { weekday: 'long', day: 'numeric', month: 'long' })}.`}
        actions={<><Button variant="secondary" to="/app/contributions">Record contribution</Button><Button to="/app/events/new">New iftar event</Button></>} />
      {verifyBanner}

      {/* Active programme */}
      <Card className="mb-6 p-0! overflow-hidden">
        <div className="bg-pine-900 text-white p-5 sm:p-6 flex flex-wrap gap-6 items-center justify-between">
          <div>
            <div className="flex items-center gap-2 mb-1"><Badge tone="gold">{prog.status === 'active' ? 'Active programme' : prog.status === 'completed' ? 'Archived programme' : 'Draft programme'}</Badge></div>
            <h2 className="text-2xl font-semibold text-ivory-50">{prog.name}</h2>
            <p className="text-pine-200 text-sm mt-1">
              {fmtDate(prog.start, { day: 'numeric', month: 'short' })} – {fmtDate(prog.end, { day: 'numeric', month: 'short', year: 'numeric' })}
              {' · '}
              {day === 0 ? `Starts ${fmtDate(prog.start, { day: 'numeric', month: 'short' })}` : `Day ${day} of ${totalDays}`}
              {' · '}
              {upcoming.length} upcoming {upcoming.length === 1 ? 'iftar' : 'iftars'}
            </p>
          </div>
          <div className="w-full sm:w-72">
            <div className="flex justify-between text-xs text-pine-200 mb-1.5"><span>Programme progress</span><span>{pctDone}%</span></div>
            <div className="h-2 rounded-full bg-white/15"><div className="h-full rounded-full bg-gold-400" style={{ width: pctDone + '%' }} /></div>
            <Link to={`/app/programmes/${prog.id}`} className="inline-flex items-center gap-1 text-sm font-semibold text-gold-400 mt-3 hover:underline">Open programme <ArrowRight size={14} /></Link>
          </div>
        </div>
      </Card>

      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <Stat label="Upcoming food coverage (pledged)" value={Math.round(cov * 100) + '%'} sub={`${Math.round(rec * 100)}% actually received so far`} />
        <Stat label="Money recorded as received" value={formatMoney(received, st.org.currency, st.org.locale)} sub={`${formatMoney(expected, st.org.currency, st.org.locale)} expected, not yet received`} />
        <Stat label="Volunteer places confirmed" value={`${vConf}/${vNeed}`} sub={`${Math.max(vNeed - vConf, 0)} places still open`} tone={vNeed - vConf > 40 ? 'warn' : undefined} />
        <Stat label="Logistics tasks outstanding" value={openTasks.length} sub={lateTasks.length ? `${lateTasks.length} overdue or at risk` : 'None overdue'} tone={lateTasks.length ? 'warn' : undefined} />
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          {/* Attention */}
          <Card>
            <CardHeader title="Needs your attention" desc="Things that could affect the next iftars." />
            {lateTasks.length === 0 && withdrawn === 0 && awaiting === 0 && vNeed - vConf <= 0 ? (
              <p className="text-sm text-muted">Everything looks calm right now — no urgent gaps or overdue items.</p>
            ) : (
              <ul className="divide-y divide-sand-200 -my-2">
                {[
                  lateTasks.length > 0 && { icon: Truck, t: `${lateTasks.length} logistics ${lateTasks.length === 1 ? 'task is' : 'tasks are'} overdue or collection is pending`, d: lateTasks[0].items, to: '/app/logistics', tone: 'red' as const },
                  withdrawn > 0 && { icon: AlertTriangle, t: `${withdrawn} withdrawn pledge needs an alternative`, d: 'The requirement stays outstanding until covered.', to: '/app/contributions', tone: 'red' as const },
                  awaiting > 0 && { icon: HandCoins, t: `${awaiting} pledges are awaiting your confirmation`, d: 'Confirm or decline so quantities are accurate.', to: '/app/contributions', tone: 'gold' as const },
                  vNeed - vConf > 0 && { icon: Users, t: `${vNeed - vConf} volunteer places still open`, d: 'Fill serving, setup and kitchen shifts.', to: '/app/volunteers', tone: 'gold' as const },
                ].filter(Boolean).map((x, i) => {
                const a = x as { icon: typeof Truck; t: string; d: string; to: string; tone: 'red' | 'gold' }
                return (
                  <li key={i}><Link to={a.to} className="flex items-center gap-3 py-3 hover:bg-ivory-100 -mx-2 px-2 rounded-md">
                    <span className={`size-9 rounded-md flex items-center justify-center ${a.tone === 'red' ? 'bg-clay-50 text-clay-600' : 'bg-gold-50 text-gold-700'}`}><a.icon size={18} /></span>
                    <span className="flex-1 min-w-0"><span className="block text-sm font-semibold">{a.t}</span><span className="block text-[13px] text-muted truncate">{a.d}</span></span>
                    <ArrowRight size={16} className="text-faint" />
                  </Link></li>
                )
              })}
            </ul>
            )}
          </Card>

          {/* Upcoming events */}
          <Card pad={false}>
            <div className="p-5 pb-3"><CardHeader title="Upcoming iftar events" desc="Coverage counts each item up to its target." action={<Button variant="ghost" size="sm" to="/app/events">All events</Button>} /></div>
            {next.length === 0 ? (
              <p className="px-5 pb-5 text-sm text-muted">No upcoming events in this programme yet.</p>
            ) : (
              <ul className="divide-y divide-sand-200">
                {next.map((e) => {
                  const s = st.eventSummary(e.id), v = st.eventVolunteers(e.id)
                  return (
                    <li key={e.id}><Link to={`/app/events/${e.id}`} className="grid sm:grid-cols-[150px_1fr_auto] gap-x-6 gap-y-2 items-center px-5 py-4 hover:bg-ivory-100">
                      <div><p className="font-semibold">{e.name}</p><p className="text-[13px] text-muted">{fmtDate(e.date)} · {e.time}</p></div>
                      <div>
                        <div className="flex justify-between text-xs text-muted mb-1.5"><span>{Math.round(s.covered * 100)}% pledged · {Math.round(s.received * 100)}% received</span><span>{s.openItems} items still needed</span></div>
                        <Coverage required={100} pledged={s.covered * 100} received={s.received * 100} />
                      </div>
                      <div className="text-[13px] text-muted flex flex-wrap items-center gap-2 sm:justify-end"><span className="inline-flex items-center gap-1"><Users size={14} />{v.confirmed}/{v.needed}</span> <StatusBadge status={e.status} /></div>
                    </Link></li>
                  )
                })}
              </ul>
            )}
          </Card>

          {/* Requirements */}
          <Card pad={false}>
            <div className="p-5 pb-3"><CardHeader title="Food and supply coverage" desc="Totals across all upcoming events, sorted by largest gap." action={<Button variant="ghost" size="sm" to="/app/contributions">Details</Button>} /><CoverageLegend /></div>
            {items.length === 0 ? (
              <p className="px-5 pb-5 text-sm text-muted">No requirements added yet.</p>
            ) : (
              <div className="divide-y divide-sand-200">
                {items.map((i) => (
                  <div key={`${i.item}|${i.unit}`} className="px-5 py-3.5 grid sm:grid-cols-[170px_1fr_160px] gap-x-6 gap-y-1.5 items-center">
                    <p className="font-semibold text-sm">{i.item}</p>
                    <Coverage required={i.required} pledged={i.pledged} received={i.received} />
                    <p className="text-[13px] tabular-nums text-muted sm:text-right">
                      {i.still > 0 ? <b className="text-clay-600">{fmt(i.still)} {i.unit} needed</b> : <b className="text-pine-700">Covered</b>}
                      <span className="block">{fmt(i.received)} recv · {fmt(i.pledged)} pledged / {fmt(i.required)}</span>
                    </p>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader title="Volunteer gaps" desc="Next few events" action={<Button variant="ghost" size="sm" to="/app/volunteers">Manage</Button>} />
            <ul className="space-y-3.5">
              {gaps.map(({ r, f }) => (
                <li key={r.id}>
                  <div className="flex justify-between text-sm"><span className="font-medium">{r.name}</span><span className="text-clay-600 font-semibold">{f.gap} needed</span></div>
                  <p className="text-xs text-muted mb-1.5">{st.eventName(r.eventId)} · {r.shift}</p>
                  <Coverage required={f.needed} pledged={f.confirmed + f.pending} received={f.confirmed} height={6} />
                </li>
              ))}
            </ul>
          </Card>
          <Card>
            <CardHeader title="Logistics outstanding" action={<Button variant="ghost" size="sm" to="/app/logistics">Open</Button>} />
            {openTasks.length === 0 ? (
              <p className="text-sm text-muted">No open logistics tasks.</p>
            ) : (
              <ul className="space-y-3">
                {openTasks.slice(0, 4).map((t) => (
                  <li key={t.id} className="text-sm"><div className="flex justify-between gap-2"><span className="font-medium truncate">{t.items}</span><StatusBadge status={t.status} /></div>
                    <p className="text-xs text-muted flex items-center gap-1 mt-0.5"><Clock size={12} />{t.due ? `${fmtDate(t.due.slice(0, 10))}${t.due.length > 11 ? `, ${t.due.slice(11)}` : ''}` : 'No due time'} · {t.assignee || 'No one assigned'}</p></li>
                ))}
              </ul>
            )}
          </Card>
          <Card>
            <CardHeader title="Recent activity" />
            {st.activity.length === 0 ? (
              <p className="text-sm text-muted">No activity recorded yet.</p>
            ) : (
              <ol className="space-y-3.5 border-l border-sand-300 ml-1.5">
                {st.activity.slice(0, 7).map((a) => (
                  <li key={a.id} className="pl-4 relative text-sm"><span className="absolute -left-[4.5px] top-1.5 size-2 rounded-full bg-gold-400" />
                    <p className="leading-snug">{a.text}</p><p className="text-xs text-muted mt-0.5">{a.time}</p></li>
                ))}
              </ol>
            )}
          </Card>
        </div>
      </div>
      <p className="text-xs text-faint mt-8 flex items-center gap-1.5"><CalendarDays size={13} />{`${totalReq} item types tracked across ${upcoming.length} upcoming ${upcoming.length === 1 ? 'event' : 'events'}.`}</p>
      {verifyChecklistModal}
    </div>
  )
}
