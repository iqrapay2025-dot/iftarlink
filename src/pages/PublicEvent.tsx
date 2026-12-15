import { useCallback, useEffect, useState } from 'react'
import { AlertTriangle, Banknote, CalendarDays, Check, Clock, Copy, ExternalLink, Flag, HandHeart, Lock, MapPin, Phone, ShieldCheck, Users } from 'lucide-react'
import { Alert, Badge, Button, Checkbox, Coverage, CoverageLegend, EmptyState, Field, Input, Logo, Modal, Select, Skeleton, Textarea, WhatsAppIcon, cn, fmt, formatMoney, useToast } from '../components/ui'
import { Link } from '../lib/router'
import { useStore } from '../lib/store'
import { fmtDate, todayIso, type FundingTrackingMode } from '../lib/data'
import { buildDirectionsUrl, checkAccountNameMatch, safeHttpUrl, safeImageSrc } from '../lib/trust'

interface PublicReq {
  id: string
  item: string
  category: string
  required: number
  unit: string
  notes: string
  pledged: number
  received: number
  stillNeeded: number
}

interface PublicRole {
  id: string
  name: string
  desc: string
  shift: string
  needed: number
  location: string
  confirmed: number
  gap: number
}

interface PublicFunding {
  target: number
  tracking: FundingTrackingMode
  note: string
  received: number
  expected: number
  pledged: number
  stillNeeded: number
  count: number
}

interface PublicPayload {
  organisation: {
    name: string
    address: string
    city: string
    country: string
    phone: string
    email: string
    timezone: string
    currency: string
    logoUrl: string
    flyerUrl: string
    verification: 'unverified' | 'in_review' | 'verified'
    bank: { bank: string; name: string; number: string }
    trustSignals: { mapsUrl: string; imamName: string; treasurerName: string }
  }
  event: {
    id: string
    name: string
    programmeName: string
    day: number
    date: string
    time: string
    venue: string
    expected: number
    deadline: string
    contact: string
    status: string
  }
  requirements: PublicReq[]
  volunteerRoles: PublicRole[]
  funding?: PublicFunding
}

function PledgeSheet({ req, eventId, isPreview, onDoneReload, onClose }: { req: PublicReq; eventId: string; isPreview: boolean; onDoneReload: () => void; onClose: () => void }) {
  const st = useStore()
  const toast = useToast()
  const [f, setF] = useState({ qty: '', name: '', phone: '', email: '', delivery: 'dropoff', ack: false })
  const [err, setErr] = useState<Record<string, string>>({})
  const [submitErr, setSubmitErr] = useState('')
  const [busy, setBusy] = useState(false)
  const [doneToken, setDoneToken] = useState<string | null>(null)
  const q = Number(f.qty) || 0

  const submit = async () => {
    setSubmitErr('')
    const n: Record<string, string> = {}
    if (!(q > 0)) n.qty = 'Enter how many ' + req.unit + ' you can give'
    if (!f.name.trim()) n.name = 'Please tell the organisers your name'
    if (!f.phone.trim() && !f.email.trim()) n.phone = 'Add a phone number or an email so they can reach you'
    if (f.email && !/^\S+@\S+\.\S+$/.test(f.email)) n.email = 'That email does not look right'
    setErr(n)
    if (Object.keys(n).length) return

    const delivery = f.delivery === 'dropoff' ? 'Drop-off at the centre' : 'Please arrange collection'
    const anonymous = !f.ack // f.ack = "Mention my name in thanks"; unchecked => anonymous

    setBusy(true)
    try {
      let manageToken = ''
      if (!isPreview) {
        const res = await fetch(`/api/public/events/${encodeURIComponent(eventId)}/pledge`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            reqId: req.id,
            qty: q,
            who: f.name.trim(),
            phone: f.phone.trim() || f.email.trim(),
            email: f.email.trim(),
            delivery,
            anonymous,
          }),
        })
        const json = await res.json().catch(() => null)
        if (!res.ok) throw new Error(json?.error || 'Could not record pledge')
        manageToken = json?.manageToken || json?.id || ''
        void st.refreshWorkspace()
      } else if (st.requirements.some((r) => r.id === req.id)) {
        const localId = st.addPledge({
          reqId: req.id,
          who: f.name.trim(),
          phone: f.phone.trim() || f.email.trim(),
          qty: q,
          source: 'public',
          delivery,
          anonymous,
        })
        if (!manageToken) manageToken = localId
      }
      setDoneToken(manageToken || req.id)
      onDoneReload()
    } catch (ex) {
      const msg = ex instanceof Error ? ex.message : 'Could not send pledge'
      setSubmitErr(msg)
      toast(msg, 'error')
    } finally {
      setBusy(false)
    }
  }

  if (doneToken) {
    const managePath = `/e/${eventId}/manage/${doneToken}`
    return (
      <Modal open onClose={onClose} title="Jazakumullahu khayran" footer={<Button onClick={onClose}>Done</Button>}>
        <div className="text-center py-2">
          <span className="mx-auto size-14 rounded-full bg-pine-100 text-pine-700 flex items-center justify-center mb-3"><Check size={28} /></span>
          <p className="font-semibold text-lg">Your pledge has been sent</p>
          <p className="text-sm text-muted mt-1 leading-relaxed">
            You offered <b className="text-ink">{fmt(q)} {req.unit}</b> of {req.item.toLowerCase()}. The organisers will confirm it with you. It counts as <b>pledged</b> until they record that it has arrived.
          </p>
        </div>
        <div className="flex flex-wrap justify-center gap-2.5">
          <Button variant="secondary" size="sm" to={managePath} onClick={onClose}>Manage or change your pledge</Button>
          <Button type="button" variant="secondary" size="sm" onClick={() => { navigator.clipboard?.writeText(`${window.location.origin}${managePath}`); toast('Private link copied') }}>
            <Copy size={14} />Copy private link
          </Button>
        </div>
        <p className="text-xs text-muted text-center">Keep this private link to update or withdraw your pledge later.</p>
      </Modal>
    )
  }

  return (
    <Modal
      open
      onClose={onClose}
      title={`Pledge ${req.item.toLowerCase()}`}
      desc={`${fmt(req.stillNeeded)} ${req.unit} still needed${req.notes ? ` · ${req.notes}` : ''}`}
      footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button onClick={() => void submit()} size="lg" loading={busy}>Send pledge</Button></>}
    >
      {submitErr && <Alert tone="error">{submitErr}</Alert>}
      <Field label={`How many ${req.unit}?`} required error={err.qty}><Input type="number" inputMode="numeric" min={1} value={f.qty} invalid={!!err.qty} placeholder="e.g. 20" onChange={(e) => setF({ ...f, qty: e.target.value })} /></Field>
      {req.stillNeeded > 0 && q > req.stillNeeded && <Alert tone="info">That is a little more than is still needed. The organisers will gratefully accept it and decide how best to use the extra.</Alert>}
      {req.stillNeeded === 0 && <Alert tone="info">This item is already fully pledged, but extra is welcome. The organisers will let you know how it can be used.</Alert>}
      <Field label="Your name" required error={err.name}><Input autoComplete="name" value={f.name} invalid={!!err.name} placeholder="e.g. Alhaji Musa Adeleke" onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
      <div className="grid sm:grid-cols-2 gap-4">
        <Field label="Phone or WhatsApp" hideOptional error={err.phone}><Input type="tel" autoComplete="tel" inputMode="tel" value={f.phone} invalid={!!err.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} placeholder="+234 80x xxx xxxx" /></Field>
        <Field label="Email" hideOptional error={err.email}><Input type="email" autoComplete="email" value={f.email} invalid={!!err.email} onChange={(e) => setF({ ...f, email: e.target.value })} placeholder="name@example.com" /></Field>
      </div>
      <p className="rounded-lg bg-ivory-100 px-3 py-2 text-xs text-muted flex items-center gap-2"><Lock size={13} className="shrink-0" />Only the organisers see your details. They are never shown publicly.</p>
      <Field label="How will it reach the centre?" required><Select value={f.delivery} onChange={(e) => setF({ ...f, delivery: e.target.value })}><option value="dropoff">I will drop it off</option><option value="collect">Please arrange collection</option></Select></Field>
      <Checkbox checked={f.ack} onChange={(v) => setF({ ...f, ack: v })} label="Mention my name in the organisers’ thanks. (Optional. Your name is kept private unless you tick this.)" />
    </Modal>
  )
}

function DonateSheet({
  funding,
  currency,
  eventId,
  orgName,
  hasBank,
  bank,
  isPreview,
  onFundingUpdate,
  onDoneReload,
  onClose,
}: {
  funding: PublicFunding
  currency: string
  eventId: string
  orgName: string
  hasBank: boolean
  bank: { bank: string; name: string; number: string }
  isPreview: boolean
  onFundingUpdate: (next: PublicFunding) => void
  onDoneReload: () => void
  onClose: () => void
}) {
  const st = useStore()
  const toast = useToast()
  const [f, setF] = useState({
    amount: '',
    transferState: 'sent' as 'sent' | 'pledged',
    method: 'bank' as 'bank' | 'cash',
    ref: '',
    name: '',
    phone: '',
    email: '',
    note: '',
    ack: false,
  })
  const [err, setErr] = useState<Record<string, string>>({})
  const [submitErr, setSubmitErr] = useState('')
  const [busy, setBusy] = useState(false)
  const [doneFunding, setDoneFunding] = useState<PublicFunding | null>(null)

  const amt = Number(f.amount) || 0
  const baseShown = funding.tracking === 'received_only' ? funding.received : funding.pledged
  const liveShown = baseShown + Math.max(0, amt)
  const livePledged = funding.pledged + Math.max(0, amt)
  const livePct = funding.target > 0 ? Math.min(Math.round((liveShown / funding.target) * 100), 100) : 0
  const liveGap = Math.max(funding.target - liveShown, 0)

  const presets = currency === 'GBP' || currency === 'USD' ? [10, 25, 50, 100] : [5000, 10000, 25000, 50000]

  const submit = async () => {
    setSubmitErr('')
    const n: Record<string, string> = {}
    if (!(amt > 0)) n.amount = 'Enter the amount you are donating or pledging'
    if (f.email.trim() && !/^\S+@\S+\.\S+$/.test(f.email.trim())) n.email = 'That email does not look right'
    setErr(n)
    if (Object.keys(n).length) return

    const anonymous = !f.ack
    const contributorName = anonymous || !f.name.trim() ? 'Anonymous contributor' : f.name.trim()
    const stateNote = f.transferState === 'sent' ? 'Donor marked as already sent — confirm in account' : 'Donor pledged to send'
    const fullNote = [stateNote, f.note.trim()].filter(Boolean).join(' · ')

    setBusy(true)
    try {
      let nextFunding: PublicFunding | null = null
      if (!isPreview) {
        const res = await fetch(`/api/public/events/${encodeURIComponent(eventId)}/donate`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            amount: amt,
            method: f.method,
            transferState: f.transferState,
            ref: f.ref.trim(),
            who: f.name.trim(),
            phone: f.phone.trim(),
            email: f.email.trim(),
            note: f.note.trim(),
            anonymous,
          }),
        })
        const json = await res.json().catch(() => null)
        if (!res.ok) throw new Error(json?.error || 'Could not record monetary donation')
        if (json?.funding) nextFunding = json.funding as PublicFunding
        void st.refreshWorkspace()
      } else {
        st.addFinancial({
          date: todayIso(st.org.timezone),
          amount: amt,
          method: f.method,
          status: 'expected',
          eventId,
          who: contributorName,
          ref: f.ref.trim(),
          note: fullNote,
          source: 'public',
        })
        const nextExpected = funding.expected + amt
        const nextPledged = funding.received + nextExpected
        const effective = funding.tracking === 'received_only' ? funding.received : nextPledged
        nextFunding = {
          ...funding,
          expected: nextExpected,
          pledged: nextPledged,
          stillNeeded: Math.max(funding.target - effective, 0),
          count: funding.count + 1,
        }
      }

      if (nextFunding) {
        onFundingUpdate(nextFunding)
        setDoneFunding(nextFunding)
      } else {
        setDoneFunding({
          ...funding,
          expected: funding.expected + amt,
          pledged: funding.pledged + amt,
          stillNeeded: liveGap,
          count: funding.count + 1,
        })
      }
      onDoneReload()
    } catch (ex) {
      const msg = ex instanceof Error ? ex.message : 'Could not record monetary donation'
      setSubmitErr(msg)
      toast(msg, 'error')
    } finally {
      setBusy(false)
    }
  }

  if (doneFunding) {
    const shownAfter = doneFunding.tracking === 'received_only' ? doneFunding.received : doneFunding.pledged
    const pctAfter = doneFunding.target > 0 ? Math.min(Math.round((shownAfter / doneFunding.target) * 100), 100) : 0
    return (
      <Modal open onClose={onClose} title="Jazakumullahu khayran" footer={<Button onClick={onClose}>Done</Button>}>
        <div className="text-center py-2">
          <span className="mx-auto size-14 rounded-full bg-pine-100 text-pine-700 flex items-center justify-center mb-3"><Check size={28} /></span>
          <p className="font-semibold text-lg">Your contribution has been logged</p>
          <p className="text-sm text-muted mt-1 leading-relaxed">
            You recorded <b className="text-ink">{formatMoney(amt, currency)}</b> ({f.transferState === 'sent' ? 'marked as sent' : 'pledged'}). {orgName} will confirm receipt once verified in their account.
          </p>
        </div>
        {doneFunding.target > 0 && (
          <div className="rounded-lg bg-ivory-100 border border-sand-200 p-4 space-y-2">
            <div className="flex justify-between items-baseline text-sm">
              <span className="font-semibold text-ink">Updated progress</span>
              <span className="font-semibold text-pine-800 tabular-nums">{pctAfter}%</span>
            </div>
            <Coverage
              required={doneFunding.target}
              pledged={doneFunding.tracking === 'received_only' ? doneFunding.received : doneFunding.pledged}
              received={doneFunding.received}
              height={10}
            />
            <p className="text-xs text-muted tabular-nums">
              {formatMoney(shownAfter, currency)} of {formatMoney(doneFunding.target, currency)}
              {doneFunding.stillNeeded > 0 ? ` · ${formatMoney(doneFunding.stillNeeded, currency)} still needed` : ' · Goal reached'}
            </p>
          </div>
        )}
      </Modal>
    )
  }

  return (
    <Modal
      open
      onClose={onClose}
      wide
      title="Record a monetary donation or pledge"
      desc={funding.target > 0 ? `${formatMoney(funding.stillNeeded, currency)} still needed towards ${formatMoney(funding.target, currency)} goal` : `Send directly to ${orgName} and log your amount here`}
      footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button size="lg" loading={busy} onClick={() => void submit()}>Submit {amt > 0 ? formatMoney(amt, currency) : 'contribution'}</Button></>}
    >
      {submitErr && <Alert tone="error">{submitErr}</Alert>}

      {hasBank && (
        <div className="rounded-md bg-ivory-100 border border-sand-200 px-3.5 py-2.5 text-xs space-y-0.5">
          <p className="font-semibold text-ink">Transfer directly to official account</p>
          <p className="text-muted">{[bank.bank, bank.number, bank.name].filter(Boolean).join(' · ')}</p>
        </div>
      )}

      <div className="space-y-2.5">
        <Field label={`Amount (${currency})`} required error={err.amount}>
          <Input
            type="number"
            inputMode="numeric"
            min={1}
            value={f.amount}
            invalid={!!err.amount}
            placeholder="e.g. 25000"
            onChange={(e) => { setF({ ...f, amount: e.target.value }); setErr((x) => ({ ...x, amount: '' })) }}
          />
        </Field>
        <div className="flex flex-wrap gap-1.5">
          {presets.map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => { setF({ ...f, amount: String(p) }); setErr((x) => ({ ...x, amount: '' })) }}
              className={cn(
                'px-2.5 py-1 rounded-full text-xs font-semibold border transition',
                Number(f.amount) === p ? 'bg-pine-900 text-white border-pine-900' : 'bg-ivory-100 text-ink border-sand-200 hover:border-pine-500 hover:bg-pine-50',
              )}
            >
              {formatMoney(p, currency)}
            </button>
          ))}
          {funding.stillNeeded > 0 && !presets.includes(funding.stillNeeded) && (
            <button
              type="button"
              onClick={() => { setF({ ...f, amount: String(funding.stillNeeded) }); setErr((x) => ({ ...x, amount: '' })) }}
              className={cn(
                'px-2.5 py-1 rounded-full text-xs font-semibold border transition',
                Number(f.amount) === funding.stillNeeded ? 'bg-pine-900 text-white border-pine-900' : 'bg-gold-50 text-gold-700 border-gold-400/60 hover:bg-gold-100',
              )}
            >
              Fill remaining ({formatMoney(funding.stillNeeded, currency)})
            </button>
          )}
        </div>
      </div>

      {funding.target > 0 && (
        <div className="rounded-lg border border-sand-200 bg-ivory-50 p-3.5 space-y-2">
          <div className="flex flex-wrap justify-between items-baseline gap-2 text-xs">
            <span className="font-semibold text-ink">
              {amt > 0 ? 'Live progress preview with your donation' : 'Current progress'}
            </span>
            <span className="font-semibold text-pine-800 tabular-nums">
              {livePct}% {amt > 0 && <span className="text-pine-700">(+{formatMoney(amt, currency)})</span>}
            </span>
          </div>
          <Coverage
            required={funding.target}
            pledged={funding.tracking === 'received_only' ? funding.received + Math.max(0, amt) : livePledged}
            received={funding.received}
            height={10}
          />
          <div className="flex flex-wrap justify-between gap-2 text-xs text-muted tabular-nums">
            <span>{formatMoney(liveShown, currency)} of {formatMoney(funding.target, currency)}</span>
            <span>{liveGap > 0 ? `${formatMoney(liveGap, currency)} still needed` : 'Goal reached'}</span>
          </div>
          {funding.tracking === 'received_only' && (
            <p className="text-[11px] text-muted">
              Note: This organiser tracks confirmed receipts on the public bar. Your submission waits as expected until they confirm receipt.
            </p>
          )}
        </div>
      )}

      <div>
        <p className="text-sm font-semibold mb-2">Donation status</p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5" role="radiogroup">
          {[
            ['sent', 'I have sent it', 'Already transferred to the account or handed over'],
            ['pledged', 'I am pledging to send', 'Will transfer or hand over soon'],
          ].map(([v, t, d]) => (
            <button
              key={v}
              type="button"
              role="radio"
              aria-checked={f.transferState === v}
              onClick={() => setF({ ...f, transferState: v as 'sent' | 'pledged' })}
              className={cn(
                'text-left rounded-md border p-3 transition',
                f.transferState === v ? 'border-pine-700 bg-pine-50 ring-1 ring-pine-700' : 'border-sand-300 hover:border-pine-500',
              )}
            >
              <span className="block text-sm font-semibold">{t}</span>
              <span className="text-xs text-muted">{d}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="grid sm:grid-cols-2 gap-4">
        <Field label="Method" required>
          <Select value={f.method} onChange={(e) => setF({ ...f, method: e.target.value as 'bank' | 'cash' })}>
            <option value="bank">Bank transfer</option>
            <option value="cash">Cash at the mosque</option>
          </Select>
        </Field>
        <Field label={f.method === 'bank' ? 'Transfer reference' : 'Receipt / note'} hideOptional>
          <Input value={f.ref} onChange={(e) => setF({ ...f, ref: e.target.value })} placeholder={f.method === 'bank' ? 'Optional sender/session ID' : 'Optional note'} />
        </Field>
      </div>

      <Field label="Your name" hideOptional hint="Only seen by the organisers unless you opt in below.">
        <Input autoComplete="name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="Leave blank to give anonymously" />
      </Field>

      <div className="grid sm:grid-cols-2 gap-4">
        <Field label="Phone or WhatsApp" hideOptional>
          <Input type="tel" autoComplete="tel" inputMode="tel" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} placeholder="+234 80x xxx xxxx" />
        </Field>
        <Field label="Email" hideOptional error={err.email}>
          <Input type="email" autoComplete="email" value={f.email} invalid={!!err.email} onChange={(e) => { setF({ ...f, email: e.target.value }); setErr((x) => ({ ...x, email: '' })) }} placeholder="name@example.com" />
        </Field>
      </div>

      <p className="rounded-lg bg-ivory-100 px-3 py-2 text-xs text-muted flex items-center gap-2"><Lock size={13} className="shrink-0" />Only the organisers see your details and amount. They are never shown publicly.</p>
      <Checkbox checked={f.ack} onChange={(v) => setF({ ...f, ack: v })} label="Mention my name in the organisers’ thanks. (Optional. Unchecked keeps your entry private.)" />
    </Modal>
  )
}

function VolunteerSheet({ eventId, roles, isPreview, onDoneReload, onClose }: { eventId: string; roles: PublicRole[]; isPreview: boolean; onDoneReload: () => void; onClose: () => void }) {
  const st = useStore()
  const toast = useToast()
  const [f, setF] = useState({ name: '', phone: '', email: '', roles: [] as string[], note: '' })
  const [err, setErr] = useState<Record<string, string>>({})
  const [submitErr, setSubmitErr] = useState('')
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState(false)

  const submit = async () => {
    setSubmitErr('')
    const n: Record<string, string> = {}
    if (!f.name.trim()) n.name = 'Please enter your name'
    if (!f.phone.trim()) n.phone = 'A phone number lets the coordinator confirm your shift'
    if (!f.roles.length) n.roles = 'Choose at least one role'
    if (f.email.trim() && !/^\S+@\S+\.\S+$/.test(f.email.trim())) n.email = 'Enter a valid email address'
    setErr(n)
    if (Object.keys(n).length) return

    setBusy(true)
    try {
      if (!isPreview) {
        const res = await fetch(`/api/public/events/${encodeURIComponent(eventId)}/volunteer`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: f.name.trim(),
            phone: f.phone.trim(),
            email: f.email.trim(),
            roleIds: f.roles,
            note: f.note.trim(),
          }),
        })
        const json = await res.json().catch(() => null)
        if (!res.ok) throw new Error(json?.error || 'Could not submit registration')
        void st.refreshWorkspace()
      } else if (st.vroles.some((r) => f.roles.includes(r.id))) {
        st.addVolunteerSignup({ name: f.name.trim(), phone: f.phone.trim(), email: f.email.trim(), roleIds: f.roles })
      }
      setDone(true)
      onDoneReload()
    } catch (ex) {
      const msg = ex instanceof Error ? ex.message : 'Could not register interest'
      setSubmitErr(msg)
      toast(msg, 'error')
    } finally {
      setBusy(false)
    }
  }

  if (done) {
    return (
      <Modal open onClose={onClose} title="Thank you" footer={<Button onClick={onClose}>Done</Button>}>
        <div className="text-center py-2">
          <span className="mx-auto size-14 rounded-full bg-pine-100 text-pine-700 flex items-center justify-center mb-3"><Check size={28} /></span>
          <p className="font-semibold text-lg">Interest registered</p>
          <p className="text-sm text-muted mt-1">A coordinator will contact you to confirm your shift. You are not confirmed until they do.</p>
        </div>
      </Modal>
    )
  }

  return (
    <Modal open onClose={onClose} title="Volunteer for this iftar" desc="Choose the shifts you can help with." footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button size="lg" loading={busy} disabled={roles.length === 0} onClick={() => void submit()}>Register interest</Button></>}>
      {submitErr && <Alert tone="error">{submitErr}</Alert>}
      <div className="grid sm:grid-cols-2 gap-4">
        <Field label="Your name" required error={err.name}><Input value={f.name} invalid={!!err.name} placeholder="e.g. Abdullahi Yusuf" onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
        <Field label="Phone or WhatsApp" required error={err.phone} hint="Only volunteer coordinators can see this."><Input type="tel" inputMode="tel" value={f.phone} invalid={!!err.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} placeholder="+234 80x xxx xxxx" /></Field>
      </div>
      <Field label="Email" error={err.email} hint="Receive a confirmation email when you apply."><Input type="email" value={f.email} invalid={!!err.email} onChange={(e) => setF({ ...f, email: e.target.value })} placeholder="name@example.com" /></Field>
      <div>
        <p className="text-sm font-semibold mb-2">Roles <span className="text-clay-600">*</span></p>
        {roles.length === 0 ? (
          <p className="text-sm text-muted rounded-md border border-sand-200 bg-ivory-50 p-3">No volunteer shifts have been published for this event yet.</p>
        ) : (
          <div className="space-y-2.5">
            {roles.map((r) => {
              const on = f.roles.includes(r.id)
              return (
                <label key={r.id} className={cn('flex gap-3 rounded-md border p-3.5 cursor-pointer transition-colors', on ? 'border-pine-700 bg-pine-50' : 'border-sand-300 hover:border-pine-500')}>
                  <input type="checkbox" className="mt-1 accent-[#135a40]" checked={on} onChange={() => setF({ ...f, roles: on ? f.roles.filter((x) => x !== r.id) : [...f.roles, r.id] })} />
                  <span className="text-sm">
                    <b>{r.name}</b> <span className="text-muted">· {r.shift}</span>
                    {r.desc && <span className="block text-[13px] text-muted mt-0.5">{r.desc}</span>}
                    <span className={cn('inline-block mt-1 text-xs font-semibold', r.gap ? 'text-gold-700' : 'text-pine-700')}>
                      {r.gap ? `${r.gap} places open` : 'Full, join the waiting list'}
                    </span>
                  </span>
                </label>
              )
            })}
          </div>
        )}
        {err.roles && <p className="text-[13px] text-clay-600 mt-1.5" role="alert">{err.roles}</p>}
      </div>
      <Field label="Anything we should know?" hideOptional><Textarea value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} placeholder="e.g. I can only come after 6 PM" /></Field>
    </Modal>
  )
}

export function PublicEvent({ id }: { id: string }) {
  const st = useStore()
  const toast = useToast()
  const isPreview = typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('preview') === '1'

  const [remote, setRemote] = useState<PublicPayload | null>(null)
  const [loading, setLoading] = useState(true)
  const [pledge, setPledge] = useState<PublicReq | null>(null)
  const [donateOpen, setDonateOpen] = useState(false)
  const [vol, setVol] = useState(false)
  const [report, setReport] = useState(false)
  const [reportForm, setReportForm] = useState({ reason: '', detail: '', err: '' })

  const fetchPublic = useCallback(async () => {
    setLoading(true)
    try {
      const res = await fetch(`/api/public/events/${encodeURIComponent(id)}`)
      const ct = res.headers.get('content-type') || ''
      if (res.ok && ct.includes('application/json')) {
        const json = (await res.json()) as PublicPayload
        setRemote(json)
        return
      }
      setRemote(null)
    } catch {
      setRemote(null)
    } finally {
      setLoading(false)
    }
  }, [id])

  useEffect(() => {
    void fetchPublic()
  }, [fetchPublic])

  // Build local preview payload only when organiser is signed in and viewing their own event
  const localEv = st.events.find((x) => x.id === id)
  const canUseLocal = Boolean(localEv && (isPreview || localEv.status !== 'draft'))
  const localPayload: PublicPayload | null = canUseLocal && localEv
    ? {
        organisation: {
          name: st.org.name || st.currentUser?.name || 'Iftar Organiser',
          address: st.org.address,
          city: st.org.city,
          country: st.org.country,
          phone: st.org.phone,
          email: st.org.email,
          timezone: st.org.timezone || 'Africa/Lagos',
          currency: st.org.currency || 'NGN',
          logoUrl: st.org.logoUrl || '',
          flyerUrl: localEv.flyerUrl || st.org.flyerUrl || '',
          verification: st.org.verification,
          bank: st.org.bank,
          trustSignals: {
            mapsUrl: st.org.verificationProof?.mapsUrl || '',
            imamName: st.org.verificationProof?.imamName || '',
            treasurerName: st.org.verificationProof?.treasurerName || '',
          },
        },
        event: {
          id: localEv.id,
          name: localEv.name,
          programmeName: st.programmes.find((p) => p.id === localEv.programmeId)?.name || '',
          day: localEv.day,
          date: localEv.date,
          time: localEv.time,
          venue: localEv.venue,
          expected: localEv.expected,
          deadline: localEv.deadline,
          contact: localEv.contact,
          status: localEv.status,
        },
        requirements: st.eventReqs(localEv.id).map((r) => {
          const x = st.statsFor(r)
          return { ...r, ...x }
        }),
        volunteerRoles: st.vroles
          .filter((r) => r.eventId === localEv.id)
          .map((r) => {
            const f = st.roleFill(r.id)
            return { ...r, confirmed: f.confirmed, gap: f.gap }
          }),
        funding: st.eventFundingSummary(localEv.id),
      }
    : null

  const data = remote ?? localPayload

  const closeReport = () => { setReport(false); setReportForm({ reason: '', detail: '', err: '' }) }
  const submitReport = async () => {
    if (!reportForm.reason) return setReportForm((r) => ({ ...r, err: 'Please choose a reason for reporting this page' }))
    try {
      await fetch(`/api/public/events/${encodeURIComponent(id)}/report`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason: reportForm.reason, detail: reportForm.detail }),
      })
    } catch {
      // ignore network fallback
    }
    closeReport()
    toast('Thank you. Our team will review this page.')
  }

  const Header = (
    <>
      {isPreview && (
        <div className="bg-pine-950 text-ivory-100 text-xs">
          <div className="max-w-5xl mx-auto px-4 sm:px-6 py-2 flex items-center justify-between gap-3">
            <span className="truncate">Organiser preview · Public event page</span>
            <Link to="/app" className="font-semibold text-gold-400 hover:underline whitespace-nowrap">
              ← Back to workspace
            </Link>
          </div>
        </div>
      )}
      <header className="bg-white border-b border-sand-200">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between">
          <Link to="/"><Logo /></Link>
          <button onClick={() => setReport(true)} className="text-xs font-semibold text-muted inline-flex items-center gap-1 hover:text-clay-600">
            <Flag size={13} />Report this page
          </button>
        </div>
      </header>
    </>
  )

  if (loading && !data) {
    return (
      <div className="min-h-screen bg-ivory-100">
        {Header}
        <div className="max-w-5xl mx-auto p-4 sm:p-6 space-y-4"><Skeleton className="h-52" /><Skeleton className="h-28" /><Skeleton className="h-64" /></div>
      </div>
    )
  }

  if (!data || (data.event.status === 'draft' && !isPreview)) {
    return (
      <div className="min-h-screen bg-ivory-100">
        {Header}
        <div className="max-w-md mx-auto pt-16">
          <EmptyState
            icon={<AlertTriangle size={22} />}
            title="This page is not available"
            desc="The organisers may not have published it yet, or the link may be wrong. Please check the link with the organisation."
            action={<Button to="/">Go to IftarLink</Button>}
          />
        </div>
      </div>
    )
  }

  if (data.organisation.verification !== 'verified' && !isPreview) {
    return (
      <div className="min-h-screen bg-ivory-100">
        {Header}
        <div className="max-w-lg mx-auto px-4 pt-16">
          <EmptyState
            icon={<ShieldCheck size={22} />}
            title="Awaiting IftarLink verification"
            desc={`${data.organisation.name || 'This organisation'} has not been approved by IftarLink Admin yet. Once verification is complete, this iftar appeal will open publicly.`}
            action={
              <div className="flex flex-wrap justify-center gap-2.5">
                <Button to="/explore">Explore verified iftars</Button>
                <Button variant="secondary" to="/">Go home</Button>
              </div>
            }
          />
        </div>
      </div>
    )
  }

  const { organisation: org, event: e, requirements: reqs, volunteerRoles: roles } = data
  const orgName = org.name.trim() || 'Community Iftar Organiser'
  const currentDay = todayIso(org.timezone)
  const closed = e.status === 'completed' || Boolean(e.deadline && e.deadline < currentDay)

  const reqSummaries = reqs.map((r) => ({
    r,
    covered: r.required > 0 ? Math.min(r.pledged / r.required, 1) : 0,
    received: r.required > 0 ? Math.min(r.received / r.required, 1) : 0,
  }))
  const overallCovered = reqSummaries.length ? reqSummaries.reduce((a, x) => a + x.covered, 0) / reqSummaries.length : 0
  const overallReceived = reqSummaries.length ? reqSummaries.reduce((a, x) => a + x.received, 0) / reqSummaries.length : 0
  const openPlaces = roles.reduce((a, r) => a + r.gap, 0)

  const url = `${typeof window !== 'undefined' ? window.location.origin : 'https://iftarlink.vercel.app'}/e/${e.id}`
  const shareText = `Assalamu alaikum. ${orgName} is serving iftar on ${fmtDate(e.date, { weekday: 'long', day: 'numeric', month: 'long' })}. See what is needed and how you can help: ${url}`
  const shown = reqs.slice().sort((a, b) => b.stillNeeded / Math.max(b.required, 1) - a.stillNeeded / Math.max(a.required, 1))
  const displayFlyer = safeImageSrc(org.flyerUrl)
  const logoSrc = safeImageSrc(org.logoUrl)
  const mapsHref = buildDirectionsUrl(org.trustSignals?.mapsUrl, [e.venue, org.address, org.city, org.country])
  const explicitPinHref = safeHttpUrl(org.trustSignals?.mapsUrl)
  const hasBank = Boolean(org.bank?.bank || org.bank?.name || org.bank?.number)
  const nameMatch = checkAccountNameMatch(orgName, org.bank?.name || '')
  const venueLocation = [e.venue, org.address || org.city].filter(Boolean).join(', ')
  const funding: PublicFunding = data.funding ?? {
    target: 0,
    tracking: 'pledged_and_received',
    note: '',
    received: 0,
    expected: 0,
    pledged: 0,
    stillNeeded: 0,
    count: 0,
  }
  const fundingShown = funding.tracking === 'received_only' ? funding.received : funding.pledged
  const fundingPct = funding.target > 0 ? Math.min(Math.round((fundingShown / funding.target) * 100), 100) : 0

  const overallCoveredPct = Math.round(overallCovered * 100)
  const overallReceivedPct = Math.round(overallReceived * 100)
  const overallPledgedOnlyPct = Math.max(overallCoveredPct - overallReceivedPct, 0)
  const overallNeededPct = Math.max(100 - overallCoveredPct, 0)
  const heroArt = displayFlyer || '/images/explore-community.jpg?v=2'

  return (
    <div className="min-h-screen bg-ivory-100 pb-28 md:pb-16 text-left">
      {Header}
      <div className="relative bg-pine-900 text-white overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_80%_100%,rgba(63,200,120,.28),transparent_60%)]" aria-hidden />
        <div className="relative max-w-5xl mx-auto px-4 sm:px-6 py-8 sm:py-10 grid lg:grid-cols-[1.2fr_0.8fr] gap-6 lg:gap-8 items-center">
          <div className="text-left">
            <div className="text-sm text-pine-200 flex items-center gap-2.5 flex-wrap">
              {logoSrc ? (
                <img src={logoSrc} alt={orgName} className="size-8 rounded-md object-cover bg-white shrink-0 border border-white/20" />
              ) : (
                <span className="size-8 rounded-md bg-gold-400 text-pine-950 font-display font-bold inline-flex items-center justify-center text-base shrink-0">{orgName[0] ?? 'I'}</span>
              )}
              <b className="text-white text-base">{orgName}</b>
              <Badge tone={org.verification === 'verified' ? 'green' : 'gold'}>
                <ShieldCheck size={12} />
                {org.verification === 'verified' ? 'Verified organisation' : org.verification === 'in_review' ? 'Verification in review' : 'Not yet verified'}
              </Badge>
            </div>
            <h1 className="text-2xl sm:text-4xl font-semibold text-ivory-50 mt-4 leading-tight">{e.name}</h1>
            <p className="text-pine-100 mt-1 text-sm sm:text-base">{[e.programmeName, `Day ${e.day}`].filter(Boolean).join(' · ')}</p>
            <ul className="mt-4 space-y-2 text-sm sm:text-[15px]">
              <li className="flex gap-2.5"><CalendarDays size={18} className="text-gold-400 mt-0.5 shrink-0" /><span>{fmtDate(e.date, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</span></li>
              <li className="flex gap-2.5"><Clock size={18} className="text-gold-400 mt-0.5 shrink-0" /><span>Iftar served at {e.time}{org.timezone ? ` (${org.timezone})` : ''}</span></li>
              {venueLocation && (
                <li className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
                  <span className="inline-flex gap-2.5"><MapPin size={18} className="text-gold-400 mt-0.5 shrink-0" /><span>{venueLocation}</span></span>
                  {mapsHref && (
                    <a href={mapsHref} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs font-semibold text-gold-400 hover:underline whitespace-nowrap">
                      <ExternalLink size={12} />Get directions
                    </a>
                  )}
                </li>
              )}
              <li className="flex gap-2.5"><Users size={18} className="text-gold-400 mt-0.5 shrink-0" /><span>About {e.expected} guests expected</span></li>
            </ul>
            {!closed && (
              <div className="mt-5 flex flex-wrap gap-2.5">
                {reqs.length > 0 && (
                  <Button variant="gold" size="sm" onClick={() => document.getElementById('needs')?.scrollIntoView({ behavior: 'smooth' })}>
                    <HandHeart size={15} />Pledge food or supplies
                  </Button>
                )}
                {(funding.target > 0 || hasBank) && (
                  <Button size="sm" onClick={() => setDonateOpen(true)} className="bg-white! text-pine-950! hover:bg-ivory-50!">
                    <Banknote size={15} />Donate directly
                  </Button>
                )}
                <a target="_blank" rel="noreferrer" href={`https://wa.me/?text=${encodeURIComponent(shareText)}`} className="inline-flex items-center gap-1.5 min-h-8 sm:min-h-9 px-3 sm:px-3.5 py-1.5 rounded-full border border-white/25 bg-white/10 hover:bg-white/15 text-xs sm:text-[13px] font-semibold text-white whitespace-nowrap">
                  <WhatsAppIcon size={14} />Share on WhatsApp
                </a>
              </div>
            )}
          </div>

          <div className="relative rounded-2xl overflow-hidden border border-white/15 bg-pine-950/60 shadow-pop aspect-video">
            <img src={heroArt} alt={`${orgName} community iftar`} className="w-full h-full object-cover block" />
            <div className="absolute inset-0 bg-linear-to-t from-pine-950/70 via-transparent to-transparent" />
            <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between gap-2 text-xs">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-pine-950/85 border border-white/15 px-3 py-1 text-ivory-50 font-medium backdrop-blur">
                {closed ? 'Contributions closed' : 'Open for community support'}
              </span>
              {org.city && <span className="rounded-full bg-gold-400 px-2.5 py-0.5 text-pine-950 font-bold">{org.city}</span>}
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6 text-left">
        {e.status === 'draft' && isPreview && (
          <Alert tone="info" title="Draft preview">This event is currently a private draft. Publish it from your workspace so donors can open this link.</Alert>
        )}
        {closed ? (
          <Alert tone="warn" title="Contributions are closed">
            {e.status === 'completed'
              ? 'This iftar has taken place. JazakAllahu khayran to everyone who helped.'
              : `The contribution deadline was ${fmtDate(e.deadline)}. Please call the organisers if you would still like to help.`}
          </Alert>
        ) : null}

        <div className="grid lg:grid-cols-[1.25fr_0.85fr] gap-6 items-start">
          <div className="space-y-6 min-w-0">
            <section className="bg-white rounded-xl border border-sand-200 shadow-card p-5 text-left">
              <p className="text-[15px] leading-relaxed text-ink">{orgName} coordinates free community iftar meals for worshippers and neighbours. Your support with food, supplies, donations, or volunteering helps keep every night calm and organised.</p>
              <div className="mt-5 rounded-lg bg-ivory-50 border border-sand-200 p-4 space-y-2.5">
                <div className="flex flex-wrap justify-between items-baseline gap-2">
                  <p className="font-semibold text-pine-950">Overall supplies progress</p>
                  <p className="text-sm text-muted"><b className="text-pine-800 text-lg font-display">{overallCoveredPct}%</b> covered</p>
                </div>
                <Coverage required={100} pledged={overallCoveredPct} received={overallReceivedPct} height={12} />
                <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted pt-0.5">
                  <span className="inline-flex items-center gap-1.5"><i className="size-2.5 rounded-sm bg-pine-700" />Have (received): <b className="text-ink tabular-nums">{overallReceivedPct}%</b></span>
                  <span className="inline-flex items-center gap-1.5"><i className="size-2.5 rounded-sm bg-gold-400 stripe" />Pledged: <b className="text-ink tabular-nums">{overallPledgedOnlyPct}%</b></span>
                  <span className="inline-flex items-center gap-1.5"><i className="size-2.5 rounded-sm bg-ivory-200 border border-sand-300" />Still needed: <b className="text-ink tabular-nums">{overallNeededPct}%</b></span>
                </div>
                <p className="text-xs text-muted">Individual donor names and amounts are never listed publicly.</p>
              </div>
            </section>

            <section aria-labelledby="needs" className="text-left">
              <div className="mb-4">
                <h2 id="needs" className="text-xl sm:text-2xl font-semibold text-pine-950">What is needed</h2>
                <p className="text-sm text-muted mt-0.5">Tap an item to pledge any amount, in full or in part.</p>
              </div>
              {shown.length === 0 ? (
                <div className="bg-white rounded-xl border border-sand-200 p-5 text-sm text-muted">
                  No food or supply items have been listed for this night yet. You can still support financially or contact the organisers on the right.
                </div>
              ) : (
                <ul className="space-y-3">
                  {shown.map((r) => (
                    <li key={r.id} className="bg-white rounded-xl border border-sand-200 shadow-card p-4 text-left hover:border-pine-500/40 transition-colors">
                      <div className="flex flex-wrap justify-between gap-3 items-start">
                        <div className="min-w-0">
                          <p className="font-semibold text-ink text-base">{r.item}</p>
                          <p className="text-[13px] text-muted">{r.notes || `${fmt(r.required)} ${r.unit} total needed`}</p>
                        </div>
                        {r.stillNeeded > 0 ? (
                          <div className="text-left sm:text-right">
                            <span className="font-display text-xl font-semibold text-clay-600 tabular-nums">{fmt(r.stillNeeded)}</span>
                            <span className="block text-xs text-muted">{r.unit} still needed</span>
                          </div>
                        ) : (
                          <Badge tone="green"><Check size={12} />Fully pledged</Badge>
                        )}
                      </div>
                      <div className="my-3"><Coverage required={r.required} pledged={r.pledged} received={r.received} height={9} /></div>
                      <div className="flex flex-wrap justify-between items-center gap-2">
                        <div className="text-xs text-muted tabular-nums space-x-2">
                          <span><b className="text-pine-800">{fmt(r.received)}</b> have</span>
                          <span>·</span>
                          <span><b className="text-ink">{fmt(r.pledged)}</b> pledged</span>
                          <span>·</span>
                          <span>{fmt(r.required)} {r.unit} goal</span>
                        </div>
                        <Button size="sm" variant={r.stillNeeded > 0 ? 'primary' : 'secondary'} disabled={!!closed} onClick={() => setPledge(r)}><HandHeart size={15} />{r.stillNeeded > 0 ? 'Pledge' : 'Offer extra'}</Button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
              {shown.length > 0 && <div className="mt-3"><CoverageLegend /></div>}
            </section>

            <section id="volunteer" className="bg-white rounded-xl border border-sand-200 shadow-card p-5 text-left">
              <div className="flex items-start gap-3">
                <span className="size-10 rounded-full bg-gold-400 text-pine-950 flex items-center justify-center shrink-0"><Users size={19} /></span>
                <div>
                  <h2 className="text-xl sm:text-2xl font-semibold text-pine-950">Volunteer with us</h2>
                  <p className="text-sm text-muted mt-0.5">{roles.length === 0 ? 'No volunteer roles have been opened for this event yet.' : openPlaces > 0 ? `${openPlaces} ${openPlaces === 1 ? 'place' : 'places'} still open across ${roles.length} ${roles.length === 1 ? 'role' : 'roles'}.` : 'All roles are currently full, but you can join the waiting list.'}</p>
                </div>
              </div>
              {roles.length > 0 && (
                <>
                  <ul className="mt-4 divide-y divide-sand-200">
                    {roles.map((r) => (
                      <li key={r.id} className="py-2.5 flex justify-between items-center gap-3 text-sm">
                        <span className="min-w-0"><b className="text-ink">{r.name}</b><span className="block text-xs text-muted">{r.shift}</span></span>
                        {r.gap > 0 ? <Badge tone="gold">{r.gap} needed</Badge> : <Badge tone="green">Full</Badge>}
                      </li>
                    ))}
                  </ul>
                  <Button className="w-full sm:w-auto mt-4" size="lg" variant="secondary" disabled={!!closed} onClick={() => setVol(true)}><Users size={17} />Register to volunteer</Button>
                </>
              )}
            </section>
          </div>

          <div className="space-y-6 lg:sticky lg:top-6 text-left">
            <section id="donate" className="bg-white rounded-xl border border-sand-200 shadow-card p-5 text-left">
              <div className="flex items-start gap-3">
                <span className="size-10 rounded-full bg-pine-900 text-gold-400 flex items-center justify-center shrink-0"><Banknote size={19} /></span>
                <div>
                  <h2 className="text-xl font-semibold text-pine-950">Support financially</h2>
                  <p className="text-xs sm:text-sm text-muted mt-0.5">Send directly to the mosque’s own account below, then log your amount so progress updates.</p>
                </div>
              </div>

              {funding.target > 0 && (
                <div className="mt-4 rounded-lg border border-sand-200 bg-ivory-50 p-4 space-y-2.5">
                  <div className="flex flex-wrap justify-between items-start gap-2">
                    <div>
                      <p className="font-semibold text-ink">Monetary goal</p>
                      {funding.note && <p className="text-xs text-muted mt-0.5">{funding.note}</p>}
                    </div>
                    {funding.stillNeeded > 0 ? (
                      <p className="text-left sm:text-right">
                        <span className="font-display text-lg font-semibold text-clay-600 tabular-nums">{formatMoney(funding.stillNeeded, org.currency)}</span>
                        <span className="block text-[11px] text-muted">still needed</span>
                      </p>
                    ) : (
                      <Badge tone="green"><Check size={12} />Goal reached</Badge>
                    )}
                  </div>
                  <Coverage
                    required={funding.target}
                    pledged={funding.tracking === 'received_only' ? funding.received : funding.pledged}
                    received={funding.received}
                    height={12}
                  />
                  <div className="flex flex-wrap justify-between gap-2 text-xs text-muted tabular-nums">
                    <span>
                      <b className="text-ink">{formatMoney(fundingShown, org.currency)}</b> of {formatMoney(funding.target, org.currency)} ({fundingPct}%)
                    </span>
                    <span>{funding.count} {funding.count === 1 ? 'contribution' : 'contributions'} logged</span>
                  </div>
                  <p className="text-[11px] text-muted leading-relaxed">
                    {funding.tracking === 'received_only'
                      ? `Showing confirmed receipts only.${funding.expected > 0 ? ` ${formatMoney(funding.expected, org.currency)} reported by donors awaiting organiser confirmation.` : ''}`
                      : 'Light green shows donor-reported transfers & pledges. Solid dark green is confirmed received by the organisers.'}
                  </p>
                </div>
              )}

              {org.verification !== 'verified' && (
                <div className="mt-3">
                  <Alert tone="warn" title="Verification not yet completed">
                    IftarLink has not completed independent verification for this organisation yet. Call the official mosque phone below to confirm these bank details before transferring money.
                  </Alert>
                </div>
              )}
              {hasBank ? (
                <div className="rounded-lg bg-ivory-100 border border-sand-200 p-4 mt-3 text-sm space-y-1.5">
                  <p><b>Bank:</b> {org.bank.bank || '—'}</p>
                  <p><b>Account name:</b> {org.bank.name || '—'}</p>
                  <div className="flex items-center justify-between gap-2">
                    <p><b>Account number:</b> <span className="font-mono font-semibold text-pine-950">{org.bank.number || '—'}</span></p>
                    {org.bank.number && (
                      <button type="button" onClick={() => { navigator.clipboard?.writeText(org.bank.number); toast('Account number copied') }} className="inline-flex items-center gap-1 text-xs font-semibold text-pine-700 hover:underline shrink-0">
                        <Copy size={12} />Copy
                      </button>
                    )}
                  </div>
                </div>
              ) : (
                <div className="rounded-md bg-ivory-100 p-4 mt-3 text-sm text-muted">
                  No receiving bank account listed yet. Contact the organisers directly using the official phone/email below before sending money.
                </div>
              )}
              {(funding.target > 0 || hasBank) && (
                <div className="mt-4">
                  <Button className="w-full" size="lg" disabled={!!closed} onClick={() => setDonateOpen(true)}>
                    <Banknote size={18} />
                    {funding.target > 0 ? 'I donated / want to pledge an amount' : 'Record a monetary donation'}
                  </Button>
                </div>
              )}
              {displayFlyer && (
                <div className="mt-4">
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted mb-2">Official Donation Flyer</p>
                  <a href={displayFlyer} target="_blank" rel="noreferrer" className="block rounded-lg border border-sand-200 bg-ivory-50 p-2 hover:border-pine-500">
                    <img src={displayFlyer} alt={`${orgName} donation flyer`} className="max-h-80 w-full object-contain rounded" />
                  </a>
                </div>
              )}
              <div className="mt-4 rounded-lg border border-sand-200 bg-ivory-50 p-3.5 space-y-2 text-xs">
                <p className="font-semibold text-ink flex items-center gap-1.5"><ShieldCheck size={14} className="text-pine-700" /> Anti-fraud transparency checks</p>
                <ul className="space-y-1.5 text-muted">
                  <li className="flex items-center gap-2">
                    <Badge tone={org.verification === 'verified' ? 'green' : 'gold'}>{org.verification === 'verified' ? 'Passed' : 'Pending'}</Badge>
                    <span>IftarLink human leadership &amp; institutional review</span>
                  </li>
                  {hasBank && (
                    <li className="flex items-center gap-2">
                      <Badge tone={nameMatch.status === 'match' ? 'green' : 'gold'}>{nameMatch.status === 'match' ? 'Matched' : 'Caution'}</Badge>
                      <span>{nameMatch.label}</span>
                    </li>
                  )}
                  {org.trustSignals?.imamName && (
                    <li className="flex items-center gap-2">
                      <Badge tone="green">Listed</Badge>
                      <span>Lead contact: {org.trustSignals.imamName}{org.trustSignals.treasurerName ? ` · 2nd officer: ${org.trustSignals.treasurerName}` : ''}</span>
                    </li>
                  )}
                  {explicitPinHref && (
                    <li className="flex items-center gap-2">
                      <Badge tone="green">Location</Badge>
                      <a href={explicitPinHref} target="_blank" rel="noreferrer" className="text-pine-700 font-semibold hover:underline">Verify physical mosque/venue on Google Maps</a>
                    </li>
                  )}
                </ul>
              </div>
              <div className="mt-3"><Alert tone="warn" title="Stay safe">Before sending any money, call the official number below to confirm these details. We will never ask for payment through a private chat.</Alert></div>
            </section>

            <section className="bg-white rounded-xl border border-sand-200 shadow-card p-5 text-left space-y-4">
              <div>
                <h2 className="text-xl font-semibold text-pine-950">Official contact &amp; share</h2>
                {e.contact && <p className="text-sm text-ink mt-2">{e.contact}</p>}
                {org.email && <p className="text-sm text-muted">{org.email}</p>}
                <div className="flex flex-wrap gap-2 mt-3">
                  {org.phone && (
                    <a href={`tel:${org.phone.replace(/\s+/g, '')}`} className="inline-flex items-center gap-2 min-h-9 px-3.5 py-1.5 rounded-full border border-sand-300 bg-white text-xs sm:text-sm font-semibold hover:bg-ivory-50">
                      <Phone size={14} />Call
                    </a>
                  )}
                  {mapsHref && (
                    <a href={mapsHref} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 min-h-9 px-3.5 py-1.5 rounded-full border border-sand-300 bg-white text-xs sm:text-sm font-semibold hover:bg-ivory-50">
                      <ExternalLink size={14} />Directions
                    </a>
                  )}
                </div>
              </div>
              <div className="pt-4 border-t border-sand-200 space-y-2.5">
                <p className="text-sm font-semibold text-ink">Help spread the word</p>
                <div className="flex flex-wrap gap-2">
                  <a target="_blank" rel="noreferrer" href={`https://wa.me/?text=${encodeURIComponent(shareText)}`} className="flex-1 inline-flex items-center justify-center gap-2 min-h-10 px-4 py-2 rounded-full bg-[#1f8f4f] hover:bg-[#177a42] text-white text-xs sm:text-sm font-semibold whitespace-nowrap"><WhatsAppIcon size={16} />Share on WhatsApp</a>
                  <Button size="md" variant="secondary" onClick={() => { navigator.clipboard?.writeText(url); toast('Link copied') }}><Copy size={15} />Copy link</Button>
                </div>
              </div>
            </section>
            <p className="text-xs text-muted leading-relaxed"><Lock size={12} className="inline mr-1" />Your details are only seen by the organisers. Pages never show donor names, phone numbers or amounts.</p>
          </div>
        </div>
      </div>

      <div className="md:hidden fixed bottom-0 inset-x-0 bg-white/95 backdrop-blur border-t border-sand-200 px-4 pt-3.5 pb-safe shadow-[0_-8px_24px_-12px_rgb(11_43_35/0.12)] z-30">
        <div className="max-w-2xl mx-auto flex gap-2.5">
          {reqs.length > 0 ? (
            <Button className="flex-1 min-w-0" size="lg" disabled={!!closed} onClick={() => document.getElementById('needs')?.scrollIntoView({ behavior: 'smooth' })}><HandHeart size={18} />Pledge items</Button>
          ) : (funding.target > 0 || hasBank) ? (
            <Button className="flex-1 min-w-0" size="lg" disabled={!!closed} onClick={() => setDonateOpen(true)}><Banknote size={18} />Donate</Button>
          ) : null}
          {reqs.length > 0 && funding.target > 0 && (
            <Button size="lg" variant="secondary" disabled={!!closed} onClick={() => setDonateOpen(true)}><Banknote size={18} />Donate</Button>
          )}
          {roles.length > 0 && <Button size="lg" variant="secondary" disabled={!!closed} onClick={() => setVol(true)}>Volunteer</Button>}
        </div>
      </div>

      {pledge && <PledgeSheet req={pledge} eventId={e.id} isPreview={isPreview && !remote} onDoneReload={() => void fetchPublic()} onClose={() => setPledge(null)} />}
      {donateOpen && (
        <DonateSheet
          funding={funding}
          currency={org.currency || 'NGN'}
          eventId={e.id}
          orgName={orgName}
          hasBank={hasBank}
          bank={org.bank}
          isPreview={isPreview && !remote}
          onFundingUpdate={(next) => setRemote((prev) => (prev ? { ...prev, funding: next } : prev))}
          onDoneReload={() => void fetchPublic()}
          onClose={() => setDonateOpen(false)}
        />
      )}
      {vol && <VolunteerSheet eventId={e.id} roles={roles} isPreview={isPreview && !remote} onDoneReload={() => void fetchPublic()} onClose={() => setVol(false)} />}
      <Modal
        open={report}
        onClose={closeReport}
        title="Report this page"
        desc="Tell us if something looks suspicious or the organisation’s details are wrong."
        footer={<><Button variant="secondary" onClick={closeReport}>Cancel</Button><Button variant="danger" onClick={() => void submitReport()}>Send report</Button></>}
      >
        <Field label="What is wrong?" required error={reportForm.err}>
          <Select value={reportForm.reason} onChange={(e) => setReportForm({ ...reportForm, reason: e.target.value, err: '' })}>
            <option value="">Choose a reason</option>
            <option value="scam">I think this is a scam</option>
            <option value="details">Incorrect organisation details</option>
            <option value="payment">Payment details look wrong</option>
            <option value="other">Other</option>
          </Select>
        </Field>
        <Field label="More detail" hideOptional><Textarea value={reportForm.detail} placeholder="Share anything that will help us review this page" onChange={(e) => setReportForm({ ...reportForm, detail: e.target.value })} /></Field>
      </Modal>
    </div>
  )
}

export function ManagePledge({ eventId, cid }: { eventId: string; cid: string }) {
  const st = useStore()
  const toast = useToast()
  const localContrib = st.contributions.find((x) => x.id === cid)
  const localReq = localContrib && st.requirements.find((x) => x.id === localContrib.reqId)

  const [remote, setRemote] = useState<{
    id: string
    eventId: string
    eventName: string
    orgName: string
    item: string
    unit: string
    qty: number
    received: number
    status: string
  } | null>(null)
  const [loading, setLoading] = useState(!localContrib)
  const [mode, setMode] = useState<'' | 'change' | 'postpone' | 'withdraw'>('')
  const [note, setNote] = useState('')
  const [sent, setSent] = useState(false)

  useEffect(() => {
    if (localContrib) return
    let active = true
    fetch(`/api/public/pledges/${encodeURIComponent(cid)}`)
      .then(async (res) => (res.ok && (res.headers.get('content-type') || '').includes('json') ? res.json() : null))
      .then((json) => { if (active && json) setRemote(json) })
      .catch(() => null)
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [cid, localContrib])

  const itemData = remote || (localContrib && localReq
    ? {
        id: localContrib.id,
        eventId: localContrib.eventId,
        eventName: st.eventName(localContrib.eventId),
        orgName: st.org.name || 'Organiser',
        item: localReq.item,
        unit: localReq.unit,
        qty: localContrib.qty,
        received: localContrib.received,
        status: localContrib.status,
      }
    : null)

  const handleUpdate = async () => {
    if (!itemData || !mode) return
    try {
      if (remote) {
        const res = await fetch(`/api/public/pledges/${encodeURIComponent(cid)}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ mode, note }),
        })
        if (!res.ok) throw new Error('Could not update pledge')
      }
      if (localContrib) {
        st.updateContribution(
          localContrib.id,
          { status: mode === 'withdraw' ? 'withdrawn' : 'changed', note: `Contributor asked to ${mode}. ${note}` },
          `A contributor asked to ${mode === 'change' ? 'change' : mode} a pledge for ${st.eventName(localContrib.eventId)}`,
        )
      }
      setSent(true)
      toast('Organisers notified')
    } catch {
      toast('Could not notify organisers — please contact them directly', 'error')
    }
  }

  return (
    <div className="min-h-screen bg-ivory-100">
      <header className="bg-white border-b border-sand-200"><div className="max-w-xl mx-auto px-4 h-14 flex items-center"><Logo /></div></header>
      <div className="max-w-xl mx-auto p-4 py-8 space-y-5">
        {loading ? (
          <Skeleton className="h-44" />
        ) : !itemData ? (
          <EmptyState icon={<AlertTriangle size={22} />} title="This link has expired or is not valid" desc="Management links are private and expire after Ramadan. Please contact the organisers directly." action={<Button to={`/e/${eventId}`}>Back to the event</Button>} />
        ) : (
          <>
            <h1 className="text-3xl font-semibold">Your pledge</h1>
            <div className="bg-white border border-sand-200 rounded-xl p-5 space-y-3">
              <p className="text-sm text-muted">{itemData.orgName} · {itemData.eventName}</p>
              <p className="font-display text-2xl font-semibold">{fmt(itemData.qty)} {itemData.unit} of {itemData.item.toLowerCase()}</p>
              <div className="flex gap-2 flex-wrap">
                <Badge tone={itemData.status === 'confirmed' ? 'blue' : 'gold'} dot>
                  {itemData.status === 'confirmed' ? 'Confirmed by organisers' : itemData.status === 'withdrawn' ? 'Withdrawn' : itemData.status === 'changed' ? 'Change requested' : 'Awaiting organiser confirmation'}
                </Badge>
                <Badge tone={itemData.received ? 'solid' : 'neutral'} dot>{itemData.received ? 'Received' : 'Not yet received'}</Badge>
              </div>
              <p className="text-xs text-muted">“Pledged” means you have offered. It becomes “Received” only when the organisers record that it arrived.</p>
            </div>
            {sent ? (
              <Alert tone="success" title="Message sent to the organisers">They will contact you to make alternative arrangements. Nothing is changed until they confirm.</Alert>
            ) : itemData.status === 'withdrawn' ? null : (
              <div className="bg-white border border-sand-200 rounded-xl p-5 space-y-4">
                <h2 className="font-semibold text-lg">Need to make a change?</h2>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {([['change', 'Change amount'], ['postpone', 'Postpone'], ['withdraw', 'Withdraw']] as const).map(([v, l]) => (
                    <button key={v} type="button" onClick={() => setMode(v)} className={cn('rounded-md border p-2.5 text-sm font-semibold', mode === v ? 'border-pine-700 bg-pine-50' : 'border-sand-300')}>{l}</button>
                  ))}
                </div>
                {mode && (
                  <>
                    <Field label="Tell the organisers more" hint="For example the new amount or date. They will follow up using the contact details you gave.">
                      <Textarea value={note} onChange={(e) => setNote(e.target.value)} />
                    </Field>
                    <Button variant={mode === 'withdraw' ? 'danger' : 'primary'} className="w-full" onClick={() => void handleUpdate()}>Send to organisers</Button>
                  </>
                )}
              </div>
            )}
            <Button variant="ghost" to={`/e/${eventId}`}>← Back to the event page</Button>
          </>
        )}
      </div>
    </div>
  )
}
