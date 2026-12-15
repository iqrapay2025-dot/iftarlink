import { useEffect, useState } from 'react'
import { AlertTriangle, ArrowRight, Banknote, CalendarDays, CalendarRange, CheckCircle2, Circle, Clock, HandCoins, ImageDown, Plus, ShieldCheck, Truck, Users } from 'lucide-react'
import { Alert, Badge, Button, Card, CardHeader, Coverage, CoverageLegend, EmptyState, Field, Input, Modal, PageHeader, Select, Skeleton, Stat, StatusBadge, cn, fmt, formatMoney, useLoading, useToast } from '../components/ui'
import { UpdateGraphicModal } from '../components/UpdateGraphicModal'
import { Link, navigate } from '../lib/router'
import { useStore, type Store } from '../lib/store'
import { addDays, fmtDate, todayIso, type FundingTrackingMode } from '../lib/data'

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
  const toast = useToast()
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
  const submittedForReview = st.org.verification === 'in_review' && Boolean(vp?.submittedAt) && hasBank && hasEndorsement

  const [verifyModal, setVerifyModal] = useState(false)
  const [graphicOpen, setGraphicOpen] = useState(false)
  const [goalAlertDismissed, setGoalAlertDismissed] = useState(() =>
    typeof sessionStorage !== 'undefined' && sessionStorage.getItem('iftarlink_goal_alert_dismissed') === '1',
  )
  const [goalModal, setGoalModal] = useState({
    open: false,
    scope: 'programme' as 'programme' | 'per_night',
    amount: '',
    tracking: 'pledged_and_received' as FundingTrackingMode,
    note: '',
    err: '',
  })
  const [quickLog, setQuickLog] = useState({
    open: false,
    amount: '',
    method: 'bank' as 'bank' | 'cash',
    eventId: 'all',
    who: '',
    note: '',
    err: '',
  })
  useEffect(() => {
    if (loading || !needsVerification || typeof sessionStorage === 'undefined') return
    if (sessionStorage.getItem('iftarlink_verify_modal_seen') === '1') return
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
        title={
          submittedForReview
            ? 'Your verification submission is in review'
            : st.org.verification === 'in_review'
              ? 'Complete your verification checklist before approval'
              : 'Verify your organisation to accept donations safely'
        }
        action={
          <>
            <Button size="sm" variant="secondary" onClick={() => setVerifyModal(true)}>View checklist</Button>
            <Button size="sm" onClick={goVerify}>{submittedForReview ? 'View submission' : 'Go to Verification'}</Button>
          </>
        }
      >
        {submittedForReview
          ? hasFlyer
            ? 'We have received your bank and leadership endorsement details and our team is reviewing your submission.'
            : 'We have received your verification details and our team is reviewing your submission. Adding an official donation flyer helps speed up approval.'
          : 'Before IftarLink approves your submission, make sure you add your receiving bank account, leadership endorsement details, and donation flyer (letterhead is optional).'}
      </Alert>
    </div>
  ) : null

  const progFund = prog ? st.programmeFundingSummary(prog.id) : null
  const missingFundingGoal = Boolean(prog && progFund && progFund.target === 0 && !goalAlertDismissed)

  const dismissGoalAlert = () => {
    if (typeof sessionStorage !== 'undefined') sessionStorage.setItem('iftarlink_goal_alert_dismissed', '1')
    setGoalAlertDismissed(true)
  }

  const openGoalModal = () => {
    setGoalModal({
      open: true,
      scope: progFund?.source === 'events_sum' && upcoming.length > 0 ? 'per_night' : 'programme',
      amount: progFund && progFund.target > 0 ? String(progFund.target) : '',
      tracking: progFund?.tracking || 'pledged_and_received',
      note: progFund?.note || '',
      err: '',
    })
  }

  const saveGoalModal = () => {
    if (!prog) return
    const amt = Number(goalModal.amount)
    if (!(amt > 0)) {
      setGoalModal((g) => ({ ...g, err: 'Enter the amount needed greater than zero' }))
      return
    }
    if (goalModal.scope === 'programme' || upcoming.length === 0) {
      st.setProgrammeFunding(prog.id, { target: amt, tracking: goalModal.tracking, note: goalModal.note.trim() })
      toast('Programme funding goal saved')
    } else {
      st.applyEventsFunding(upcoming.map((e) => e.id), { target: amt, tracking: goalModal.tracking, note: goalModal.note.trim() })
      toast(`Applied ${formatMoney(amt, st.org.currency, st.org.locale)} goal to ${upcoming.length} upcoming events`)
    }
    dismissGoalAlert()
    setGoalModal((g) => ({ ...g, open: false, err: '' }))
  }

  const openQuickLog = () => {
    setQuickLog({
      open: true,
      amount: '',
      method: 'bank',
      eventId: upcoming[0]?.id || 'all',
      who: '',
      note: '',
      err: '',
    })
  }

  const submitQuickLog = () => {
    const amt = Number(quickLog.amount)
    if (!(amt > 0)) {
      setQuickLog((q) => ({ ...q, err: 'Enter an amount received greater than zero' }))
      return
    }
    st.addFinancial({
      date: currentDay,
      amount: amt,
      method: quickLog.method,
      status: 'received',
      eventId: quickLog.eventId,
      who: quickLog.who.trim() || 'Anonymous contributor',
      ref: '',
      note: quickLog.note.trim() || 'Logged as received from Overview',
      source: 'organiser',
    })
    toast(`Recorded ${formatMoney(amt, st.org.currency, st.org.locale)} as received — progress bar updated`)
    setQuickLog((q) => ({ ...q, open: false, err: '' }))
  }

  const fundingGoalModalEl = (
    <Modal
      open={goalModal.open}
      onClose={() => setGoalModal((g) => ({ ...g, open: false }))}
      title="Set amount needed for iftar"
      desc="Set a target amount so donors and your team see a live progress bar."
      footer={
        <>
          <Button variant="secondary" onClick={() => setGoalModal((g) => ({ ...g, open: false }))}>Cancel</Button>
          <Button onClick={saveGoalModal}>Save amount needed</Button>
        </>
      }
    >
      {upcoming.length > 0 && (
        <Field label="Apply target to">
          <Select value={goalModal.scope} onChange={(e) => setGoalModal((g) => ({ ...g, scope: e.target.value as 'programme' | 'per_night' }))}>
            <option value="programme">Whole programme ({prog?.name || 'Ramadan'})</option>
            <option value="per_night">Each upcoming iftar event ({upcoming.length} nights)</option>
          </Select>
        </Field>
      )}
      <Field label={`Amount needed (${st.org.currency || 'NGN'})`} required error={goalModal.err}>
        <Input
          type="number"
          min={1}
          inputMode="numeric"
          value={goalModal.amount}
          invalid={!!goalModal.err}
          placeholder="e.g. 500000"
          onChange={(e) => setGoalModal((g) => ({ ...g, amount: e.target.value, err: '' }))}
        />
      </Field>
      <Field label="How should the progress bar track?">
        <Select value={goalModal.tracking} onChange={(e) => setGoalModal((g) => ({ ...g, tracking: e.target.value as FundingTrackingMode }))}>
          <option value="pledged_and_received">Show donor pledges + confirmed received (Recommended)</option>
          <option value="received_only">Count confirmed received only on public bar</option>
        </Select>
      </Field>
      <Field label="What it covers" hideOptional>
        <Input
          value={goalModal.note}
          placeholder="e.g. Daily meals, bottled water, gas & dates"
          onChange={(e) => setGoalModal((g) => ({ ...g, note: e.target.value }))}
        />
      </Field>
    </Modal>
  )

  const quickLogModalEl = (
    <Modal
      open={quickLog.open}
      onClose={() => setQuickLog((q) => ({ ...q, open: false }))}
      title="Log amount received"
      desc="Enter money realised in your account or cash box to move your progress bar forward immediately."
      footer={
        <>
          <Button variant="secondary" onClick={() => setQuickLog((q) => ({ ...q, open: false }))}>Cancel</Button>
          <Button onClick={submitQuickLog}>Add to received</Button>
        </>
      }
    >
      <Field label={`Amount realised (${st.org.currency || 'NGN'})`} required error={quickLog.err}>
        <Input
          type="number"
          min={1}
          inputMode="numeric"
          value={quickLog.amount}
          invalid={!!quickLog.err}
          placeholder="e.g. 2000"
          onChange={(e) => setQuickLog((q) => ({ ...q, amount: e.target.value, err: '' }))}
        />
      </Field>
      <div className="grid sm:grid-cols-2 gap-4">
        <Field label="Method">
          <Select value={quickLog.method} onChange={(e) => setQuickLog((q) => ({ ...q, method: e.target.value as 'bank' | 'cash' }))}>
            <option value="bank">Bank transfer</option>
            <option value="cash">Cash</option>
          </Select>
        </Field>
        <Field label="Event">
          <Select value={quickLog.eventId} onChange={(e) => setQuickLog((q) => ({ ...q, eventId: e.target.value }))}>
            <option value="all">Whole programme</option>
            {upcoming.map((ev) => (
              <option key={ev.id} value={ev.id}>{ev.name}</option>
            ))}
          </Select>
        </Field>
      </div>
      <div className="grid sm:grid-cols-2 gap-4">
        <Field label="Contributor name" hideOptional>
          <Input value={quickLog.who} placeholder="Leave blank for anonymous" onChange={(e) => setQuickLog((q) => ({ ...q, who: e.target.value }))} />
        </Field>
        <Field label="Note" hideOptional>
          <Input value={quickLog.note} placeholder="e.g. Today’s collection" onChange={(e) => setQuickLog((q) => ({ ...q, note: e.target.value }))} />
        </Field>
      </div>
    </Modal>
  )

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
        actions={<><Button variant="secondary" onClick={() => setGraphicOpen(true)}><ImageDown size={15} />Update graphic</Button><Button variant="secondary" to="/app/contributions">Record contribution</Button><Button to="/app/events/new">New iftar event</Button></>} />
      {verifyBanner}
      {missingFundingGoal && (
        <div className="mb-6">
          <Alert
            tone="info"
            title="New: Set the amount needed for your iftar"
            action={
              <>
                <Button size="sm" variant="secondary" onClick={dismissGoalAlert}>Remind me later</Button>
                <Button size="sm" onClick={openGoalModal}>Set amount needed</Button>
              </>
            }
          >
            You haven’t set a monetary target for <b>{prog.name}</b> yet. Add the amount you need so donors and your team see a live progress bar as funds arrive.
          </Alert>
        </div>
      )}

      {/* Active programme */}
      <Card className="mb-6 p-0! overflow-hidden">
        <div className="bg-pine-900 text-white p-4 sm:p-6 flex flex-wrap gap-6 items-center justify-between">
          <div className="min-w-0">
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

      {progFund && (progFund.target > 0 || received > 0 || expected > 0) && (
        <Card className="mb-6">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="flex-1 min-w-0 space-y-2">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div>
                  <h3 className="text-[17px] font-semibold text-ink">Monetary funding progress</h3>
                  <p className="text-xs text-muted mt-0.5">
                    {progFund.target > 0
                      ? progFund.note || (progFund.source === 'events_sum' ? 'Combined target across events in this programme.' : 'Whole Ramadan programme monetary target.')
                      : 'Set a target amount to track progress towards your goal.'}
                  </p>
                </div>
                {progFund.target > 0 && (
                  <p className="text-sm font-semibold tabular-nums">
                    <span className="font-display text-xl text-pine-900">{formatMoney(progFund.tracking === 'received_only' ? progFund.received : progFund.pledged, st.org.currency, st.org.locale)}</span>
                    <span className="text-muted font-normal"> of {formatMoney(progFund.target, st.org.currency, st.org.locale)}</span>
                  </p>
                )}
              </div>
              {progFund.target > 0 && (
                <Coverage
                  required={progFund.target}
                  pledged={progFund.tracking === 'received_only' ? progFund.received : progFund.pledged}
                  received={progFund.received}
                  height={10}
                />
              )}
              <div className="flex flex-wrap gap-x-5 gap-y-1 text-xs text-muted">
                <span>Realised (confirmed): <b className="text-pine-800">{formatMoney(progFund.received, st.org.currency, st.org.locale)}</b></span>
                <span>Awaiting confirmation: <b className="text-ink">{formatMoney(progFund.expected, st.org.currency, st.org.locale)}</b></span>
                {progFund.target > 0 && (
                  <span>{progFund.stillNeeded > 0 ? `${formatMoney(progFund.stillNeeded, st.org.currency, st.org.locale)} still needed` : 'Goal reached'}</span>
                )}
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <Button size="sm" onClick={openQuickLog}><Plus size={15} />Log amount received</Button>
              <Button size="sm" variant="secondary" onClick={openGoalModal}><Banknote size={15} />{progFund.target > 0 ? 'Edit target' : 'Set target'}</Button>
            </div>
          </div>
        </Card>
      )}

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
                        <div className="flex flex-wrap justify-between gap-x-3 gap-y-0.5 text-xs text-muted mb-1.5"><span>{Math.round(s.covered * 100)}% pledged · {Math.round(s.received * 100)}% received</span><span>{s.openItems} items still needed</span></div>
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
                  <div className="flex justify-between gap-2 text-sm"><span className="font-medium min-w-0">{r.name}</span><span className="text-clay-600 font-semibold shrink-0">{f.gap} needed</span></div>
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
      {fundingGoalModalEl}
      {quickLogModalEl}
      <UpdateGraphicModal open={graphicOpen} onClose={() => setGraphicOpen(false)} initialScope="programme" />
    </div>
  )
}
