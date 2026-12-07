import { useMemo, useState } from 'react'
import { CalendarClock, Copy, Phone, Plus, Repeat, Truck } from 'lucide-react'
import { Alert, Badge, Button, Card, CardHeader, Checkbox, ConfirmDialog, Coverage, EmptyState, Field, Input, Modal, OptionCards, PageHeader, Segmented, Select, Stat, StatusBadge, Textarea, WhatsAppIcon, cn, fmt, formatMoney, useToast, useLoading, Skeleton } from '../components/ui'
import { useStore } from '../lib/store'
import { addDays, fmtDate, todayIso, type Entry, type Sponsorship } from '../lib/data'

const ARR = { bulk: 'Bulk (one delivery)', daily: 'Daily', periodic: 'Periodic' }
export const sumSp = (s: Sponsorship) => {
  const live = s.entries.filter((e) => e.status !== 'cancelled')
  const committed = live.reduce((a, e) => a + e.qty, 0)
  const delivered = live.reduce((a, e) => a + (e.actual ?? 0), 0)
  const missedQty = live.filter((e) => e.status === 'missed' || e.status === 'partial').reduce((a, e) => a + (e.qty - (e.actual ?? 0)), 0)
  return { committed, delivered, outstanding: Math.max(committed - delivered - 0, 0), shortfall: missedQty, live }
}

function batches(s: Sponsorship) {
  const m = new Map<string, Entry[]>()
  s.entries.forEach((e) => m.set(e.batch, [...(m.get(e.batch) ?? []), e]))
  return [...m.entries()].sort((a, b) => a[0].localeCompare(b[0]))
}
const batchStatus = (es: Entry[]) => {
  if (es.every((e) => e.status === 'cancelled')) return 'cancelled'
  const live = es.filter((e) => e.status !== 'cancelled')
  if (live.every((e) => e.status === 'expected')) return 'expected'
  if (live.every((e) => e.status === 'received')) return 'received'
  if (live.every((e) => e.status === 'missed')) return 'missed'
  return 'partial'
}

/* ---------- New sponsorship ---------- */
function NewSponsorship({ onClose }: { onClose: () => void }) {
  const st = useStore(); const toast = useToast()
  const up = st.events.filter((e) => e.status !== 'completed')
  const [f, setF] = useState({ sponsor: '', phone: '', email: '', item: 'Bottled water', unit: 'bottles', qty: '', arrangement: 'daily' as 'bulk' | 'daily' | 'periodic', every: '3', bulkDate: addDays(todayIso(st.org.timezone), 1), note: '' })
  const [days, setDays] = useState<Set<string>>(new Set())
  const [err, setErr] = useState<Record<string, string>>({})
  const toggle = (id: string) => setDays((d) => { const n = new Set(d); n.has(id) ? n.delete(id) : n.add(id); return n })
  const submit = () => {
    const n: Record<string, string> = {}
    if (!f.sponsor.trim()) n.sponsor = 'Enter the sponsor’s name'
    if (!f.item.trim()) n.item = 'Enter the item'
    if (!(Number(f.qty) > 0)) n.qty = 'Enter the quantity per event'
    if (days.size === 0) n.days = 'Choose at least one event this sponsor will cover'
    setErr(n)
    if (Object.keys(n).length) return
    const chosen = up.filter((e) => days.has(e.id))
    const every = Math.max(1, Number(f.every) || 1)
    const entries: Entry[] = chosen.map((e, i) => ({ eventId: e.id, qty: Number(f.qty), actual: null, status: 'expected', batch: f.arrangement === 'bulk' ? f.bulkDate : f.arrangement === 'daily' ? e.date : chosen[Math.floor(i / every) * every].date }))
    st.addSponsorship({ sponsor: f.sponsor, phone: f.phone, email: f.email, item: f.item, unit: f.unit, category: 'Other', arrangement: f.arrangement, status: 'active', entries, changes: [], note: f.note })
    toast(`Sponsorship recorded for ${chosen.length} events`); onClose()
  }
  return (
    <Modal open onClose={onClose} wide title="Add recurring sponsorship" desc="For a sponsor who commits to supply an item across several iftar days."
      footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button onClick={submit}>Save sponsorship</Button></>}>
      <div className="grid sm:grid-cols-2 gap-4">
        <Field label="Sponsor name" required error={err.sponsor}><Input value={f.sponsor} invalid={!!err.sponsor} placeholder="e.g. Bello & Sons Ventures" onChange={(e) => setF({ ...f, sponsor: e.target.value })} /></Field>
        <Field label="Phone or WhatsApp" hideOptional hint="Private to organisers."><Input type="tel" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} placeholder="+234 80x xxx xxxx" /></Field>
      </div>
      <Field label="Email" hideOptional><Input type="email" value={f.email} placeholder="accounts@example.com" onChange={(e) => setF({ ...f, email: e.target.value })} /></Field>
      <div className="grid grid-cols-1 sm:grid-cols-[1.4fr_1fr_1fr] gap-4">
        <Field label="Item" required error={err.item}><Input value={f.item} invalid={!!err.item} placeholder="e.g. Bottled water" onChange={(e) => setF({ ...f, item: e.target.value })} /></Field>
        <Field label="Qty per event" required error={err.qty}><Input type="number" min={1} inputMode="numeric" value={f.qty} invalid={!!err.qty} placeholder="e.g. 100" onChange={(e) => setF({ ...f, qty: e.target.value })} /></Field>
        <Field label="Unit" required><Input value={f.unit} placeholder="e.g. bottles" onChange={(e) => setF({ ...f, unit: e.target.value })} /></Field>
      </div>
      <div className="rounded-md bg-ivory-50 border border-sand-200 p-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5"><p className="text-sm font-semibold">Days covered <span className="text-clay-600">*</span></p>
          <div className="flex gap-1.5"><Button size="sm" variant="secondary" onClick={() => setDays(new Set(up.map((e) => e.id)))}>All upcoming</Button><Button size="sm" variant="ghost" onClick={() => setDays(new Set())}>Clear</Button></div></div>
        <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
          {up.map((e) => <button type="button" key={e.id} aria-pressed={days.has(e.id)} onClick={() => toggle(e.id)} className={cn('rounded-lg border py-1.5 text-xs font-semibold transition', days.has(e.id) ? 'bg-pine-800 text-white border-pine-800' : 'bg-white border-sand-300 hover:border-pine-500')}>Day {e.day}<span className="block font-normal opacity-80">{fmtDate(e.date, { day: 'numeric', month: 'short' })}</span></button>)}
        </div>
        {err.days && <p className="text-[13px] text-clay-600 mt-2" role="alert">{err.days}</p>}
      </div>
      <div><p className="text-sm font-semibold mb-2">How will it be delivered?</p>
        <OptionCards value={f.arrangement} onChange={(v) => setF({ ...f, arrangement: v })} options={[{ value: 'bulk', title: 'Bulk', desc: 'All at once, one delivery' }, { value: 'daily', title: 'Daily', desc: 'Delivered before each event' }, { value: 'periodic', title: 'Periodic', desc: 'Every few events' }]} /></div>
      {f.arrangement === 'bulk' && <Field label="Expected bulk delivery date" required><Input type="date" value={f.bulkDate} onChange={(e) => setF({ ...f, bulkDate: e.target.value })} /></Field>}
      {f.arrangement === 'periodic' && <Field label="Deliver every how many events?" required hint="e.g. 3 means one delivery covers three iftars."><Input type="number" min={1} inputMode="numeric" value={f.every} onChange={(e) => setF({ ...f, every: e.target.value })} /></Field>}
      <Field label="Delivery notes" hideOptional><Textarea value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} placeholder="Time, gate, contact person" /></Field>
      {days.size > 0 && Number(f.qty) > 0 && <Alert tone="info">Total commitment: <b>{fmt(days.size * Number(f.qty))} {f.unit}</b> across {days.size} events. This is a promise. Nothing counts as received until you record each delivery.</Alert>}
    </Modal>
  )
}

/* ---------- Record delivery ---------- */
function DeliveryModal({ sp, batch, onClose }: { sp: Sponsorship; batch: string; onClose: () => void }) {
  const st = useStore(); const toast = useToast()
  const es = sp.entries.filter((e) => e.batch === batch && e.status !== 'cancelled')
  const exp = es.reduce((a, e) => a + e.qty, 0)
  const [q, setQ] = useState(String(exp)); const [note, setNote] = useState(''); const [err, setErr] = useState('')
  const submit = () => {
    if (q === '' || Number(q) < 0) return setErr('Enter the quantity that actually arrived, or 0 if nothing came')
    st.recordDelivery(sp.id, batch, Number(q), note); toast(Number(q) >= exp ? 'Delivery recorded as received' : Number(q) === 0 ? 'Marked as missed' : 'Partial delivery recorded'); onClose()
  }
  return (
    <Modal open onClose={onClose} title="Record delivery" desc={`${sp.sponsor} · ${sp.item}`}
      footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button onClick={submit}>Save delivery</Button></>}>
      <div className="rounded-md bg-ivory-50 border border-sand-200 p-3.5 text-sm"><p className="font-semibold">Expected {fmtDate(batch)}: {fmt(exp)} {sp.unit}</p><p className="text-muted mt-0.5">Covers {es.map((e) => st.eventName(e.eventId).replace('Iftar · ', '')).join(', ')}</p></div>
      <Field label={`Quantity actually received (${sp.unit})`} required error={err}><Input type="number" min={0} inputMode="numeric" value={q} invalid={!!err} placeholder="e.g. 100" onChange={(e) => { setQ(e.target.value); setErr('') }} /></Field>
      {Number(q) < exp && <Alert tone="warn">Less than expected. The shortfall of {fmt(exp - Number(q))} {sp.unit} will show as outstanding for the affected events so you can arrange cover.</Alert>}
      <Field label="Note" hideOptional><Textarea value={note} onChange={(e) => setNote(e.target.value)} placeholder="Condition, who delivered, receipt number" /></Field>
    </Modal>
  )
}

/* ---------- Change commitment ---------- */
function ChangeModal({ sp, onClose }: { sp: Sponsorship; onClose: () => void }) {
  const st = useStore(); const toast = useToast()
  const [mode, setMode] = useState<'qty' | 'withdraw'>('qty')
  const remaining = sp.entries.filter((e) => e.status === 'expected')
  const [qty, setQty] = useState(String(remaining[0]?.qty ?? ''))
  const [reason, setReason] = useState(''); const [cash, setCash] = useState(false); const [amount, setAmount] = useState('')
  const [err, setErr] = useState(''); const [confirm, setConfirm] = useState(false)
  const apply = () => {
    if (mode === 'qty') {
      st.updateSponsorship(sp.id, { status: 'changed', entries: sp.entries.map((e) => (e.status === 'expected' ? { ...e, qty: Number(qty) } : e)) }, `Quantity changed from ${remaining[0]?.qty} to ${qty} ${sp.unit} per event for ${remaining.length} upcoming deliveries.${reason ? ' Reason: ' + reason : ''}`)
      toast('Commitment updated. Affected requirements show the new gap.')
    } else {
      const currMoney = cash && Number(amount) > 0 ? formatMoney(Number(amount), st.org.currency, st.org.locale) : ''
      st.updateSponsorship(sp.id, { status: 'withdrawn', entries: sp.entries.map((e) => (e.status === 'expected' ? { ...e, status: 'cancelled' } : e)) }, `Withdrawn.${reason ? ' Reason: ' + reason : ''}${currMoney ? ` Proposed alternative: ${currMoney} cash. Counts only once received.` : ''}`)
      if (cash && Number(amount) > 0) st.addFinancial({ date: todayIso(st.org.timezone), amount: Number(amount), method: 'cash', status: 'expected', eventId: 'all', who: sp.sponsor, ref: '', note: `Proposed alternative to withdrawn ${sp.item}. Not received yet.` })
      toast('Sponsorship withdrawn. The needs remain visible as outstanding.')
    }
    onClose()
  }
  const submit = () => {
    if (mode === 'qty' && !(Number(qty) > 0)) return setErr('Enter the new quantity per event')
    if (mode === 'withdraw' && cash && !(Number(amount) > 0)) return setErr('Enter the amount proposed')
    setErr(''); mode === 'withdraw' ? setConfirm(true) : apply()
  }
  return (
    <Modal open onClose={onClose} title="Change commitment" desc={`${sp.sponsor} · ${sp.item}`} footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button variant={mode === 'withdraw' ? 'danger' : 'primary'} onClick={submit}>{mode === 'withdraw' ? 'Withdraw sponsorship' : 'Save change'}</Button></>}>
      <Alert tone="info">Deliveries already recorded are never changed. Only upcoming expected deliveries are affected, and the gap is flagged on each event.</Alert>
      <Segmented value={mode} onChange={setMode} options={[{ value: 'qty', label: 'Change quantity' }, { value: 'withdraw', label: 'Withdraw' }]} />
      {mode === 'qty' ? <Field label={`New quantity per remaining event (${sp.unit})`} required error={err} hint={`Applies to ${remaining.length} upcoming deliveries.`}><Input type="number" min={1} inputMode="numeric" value={qty} invalid={!!err} placeholder="e.g. 50" onChange={(e) => setQty(e.target.value)} /></Field> : (
        <div className="space-y-3">
          <Checkbox checked={cash} onChange={setCash} label="Sponsor offered money instead" />
          {cash && <Field label={`Proposed amount (${st.org.currency || 'NGN'})`} required error={err} hint="Saved as expected. It becomes received only when you confirm the money arrived."><Input type="number" min={1} inputMode="numeric" value={amount} invalid={!!err} placeholder="e.g. 120000" onChange={(e) => setAmount(e.target.value)} /></Field>}
        </div>
      )}
      <Field label="Internal reason" hideOptional hint="Private. Helps the committee plan; never shown publicly."><Textarea value={reason} placeholder="e.g. Supplier delay or schedule change" onChange={(e) => setReason(e.target.value)} /></Field>
      <ConfirmDialog open={confirm} onClose={() => setConfirm(false)} title="Withdraw this sponsorship?" confirmLabel="Withdraw" onConfirm={apply}>
        <p>All {remaining.length} expected deliveries will be cancelled and the items return to “still needed”. Past deliveries stay on record. Please speak to the sponsor first if you can.</p></ConfirmDialog>
    </Modal>
  )
}

/* ---------- Detail ---------- */
function Detail({ id, onClose }: { id: string; onClose: () => void }) {
  const st = useStore(); const toast = useToast()
  const sp = st.sponsorships.find((s) => s.id === id)
  const [rec, setRec] = useState<string | null>(null); const [chg, setChg] = useState(false)
  if (!sp) return null
  const m = sumSp(sp)
  const digits = sp.phone.replace(/[^\d]/g, '')
  return (
    <Modal open onClose={onClose} side title={sp.sponsor} desc={`${sp.item} · ${ARR[sp.arrangement]} delivery`} footer={<><Button variant="secondary" onClick={onClose}>Close</Button>{sp.status !== 'withdrawn' && <Button variant="secondary" onClick={() => setChg(true)}>Change commitment</Button>}</>}>
      <div className="flex flex-wrap items-center gap-2"><StatusBadge status={sp.status} /><span className="text-sm text-muted">{sp.phone} {sp.email && `· ${sp.email}`} <span className="text-faint">(private)</span></span></div>
      {sp.phone && (
        <div className="flex flex-wrap gap-2">
          <a href={`tel:${sp.phone.replace(/\s+/g, '')}`} className="inline-flex items-center gap-1.5 min-h-9 px-3.5 py-1.5 rounded-full bg-white border border-sand-300 text-[13px] font-semibold text-ink hover:bg-ivory-50"><Phone size={14} />Call</a>
          <Button type="button" variant="secondary" size="sm" onClick={() => { navigator.clipboard?.writeText(sp.phone); toast('Phone copied') }}><Copy size={14} />Copy phone</Button>
          {digits.length >= 7 && <a target="_blank" rel="noreferrer" href={`https://wa.me/${digits}`} className="inline-flex items-center gap-1.5 min-h-9 px-3.5 py-1.5 rounded-full bg-[#1f8f4f] text-white text-[13px] font-semibold hover:bg-[#177a42]"><WhatsAppIcon size={14} />WhatsApp</a>}
        </div>
      )}
      <div className="grid grid-cols-3 gap-2 text-center">
        {[['Committed', m.committed], ['Delivered', m.delivered], ['Outstanding', m.outstanding]].map(([l, v]) => <div key={l as string} className="rounded-md bg-ivory-100 p-3"><p className="text-xs text-muted">{l}</p><p className="font-display text-xl font-semibold">{fmt(v as number)} <span className="text-xs font-sans text-muted">{sp.unit}</span></p></div>)}
      </div>
      <Coverage required={Math.max(m.committed, 1)} pledged={m.committed} received={m.delivered} />
      {sp.note && <p className="text-sm text-muted bg-ivory-100 rounded-md p-3">{sp.note}</p>}
      <div><h3 className="font-semibold mb-2">Delivery schedule</h3>
        <ul className="divide-y divide-sand-200 border border-sand-200 rounded-lg">
          {batches(sp).map(([b, es]) => {
            const stt = batchStatus(es); const exp = es.reduce((a, e) => a + (e.status === 'cancelled' ? 0 : e.qty), 0); const act = es.reduce((a, e) => a + (e.actual ?? 0), 0)
            return (
              <li key={b} className="p-3 flex flex-wrap items-center gap-x-4 gap-y-2 justify-between">
                <div className="min-w-0"><p className="text-sm font-semibold">{fmtDate(b)}{sp.arrangement === 'bulk' && ' · bulk'}</p><p className="text-xs text-muted">Covers {es.map((e) => 'Day ' + st.events.find((x) => x.id === e.eventId)?.day).join(', ')}</p></div>
                <div className="flex flex-wrap items-center gap-2 sm:gap-3 text-sm"><span className="tabular-nums text-muted">{stt === 'expected' ? `${fmt(exp)} expected` : `${fmt(act)} of ${fmt(exp)} received`}</span><StatusBadge status={stt} />
                  {(stt === 'expected' || stt === 'partial' || stt === 'missed') && sp.status !== 'withdrawn' && <Button size="sm" variant="secondary" onClick={() => setRec(b)}>{stt === 'expected' ? 'Record delivery' : 'Update'}</Button>}</div>
              </li>
            )
          })}
        </ul>
      </div>
      {sp.changes.length > 0 && <div><h3 className="font-semibold mb-2">Changes to this commitment</h3><ul className="space-y-2">{sp.changes.map((c, i) => <li key={i} className="text-sm border-l-2 border-gold-400 pl-3"><span className="text-xs text-muted">{fmtDate(c.date)}</span><br />{c.text}</li>)}</ul></div>}
      {rec && <DeliveryModal sp={sp} batch={rec} onClose={() => setRec(null)} />}
      {chg && <ChangeModal sp={sp} onClose={() => setChg(false)} />}
    </Modal>
  )
}

export function SponsorshipsPage() {
  const st = useStore()
  const loading = useLoading(450)
  const [filter, setFilter] = useState('all'); const [add, setAdd] = useState(false); const [open, setOpen] = useState<string | null>(null)
  const rows = st.sponsorships.filter((s) => filter === 'all' || (filter === 'attention' ? s.status === 'changed' || s.status === 'withdrawn' || s.entries.some((e) => e.status === 'missed' || e.status === 'partial') : s.status === filter))
  const active = st.sponsorships.filter((s) => s.status === 'active' || s.status === 'changed')
  const dueSoon = active.flatMap((s) => s.entries.filter((e) => e.status === 'expected' && e.batch <= addDays(todayIso(st.org.timezone), 2)).map((e) => ({ s, e })))
  return (
    <div>
      <PageHeader title="Recurring sponsorships" desc="Sponsors who commit to supply an item across several iftar days. Each delivery is recorded on its own." actions={<Button onClick={() => setAdd(true)}><Plus size={16} />Add sponsorship</Button>} />
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <Stat label="Active sponsors" value={active.length} sub={`${st.sponsorships.length - active.length} withdrawn or completed`} />
        <Stat label="Deliveries recorded" value={st.sponsorships.flatMap((s) => s.entries).filter((e) => e.actual !== null).length} sub="Across all sponsors" />
        <Stat label="Deliveries expected soon" value={new Set(dueSoon.map((d) => d.s.id + d.e.batch)).size} sub="Within two days" />
        <Stat label="Shortfalls to cover" value={st.sponsorships.reduce((a, s) => a + (sumSp(s).shortfall > 0 ? 1 : 0), 0)} sub="Missed or partial deliveries" tone="warn" />
      </div>
      <div className="mb-4"><Segmented value={filter} onChange={setFilter} options={[{ value: 'all', label: 'All' }, { value: 'active', label: 'Active' }, { value: 'attention', label: 'Needs attention' }, { value: 'withdrawn', label: 'Withdrawn' }]} /></div>
      {loading ? <div className="space-y-3">{[1, 2, 3].map((i) => <Skeleton key={i} className="h-28" />)}</div> : rows.length === 0 ? <Card><EmptyState icon={<Repeat size={22} />} title="No sponsorships here" desc="Add a sponsor who will provide water, dates or food supplies over several days." action={<Button onClick={() => setAdd(true)}>Add sponsorship</Button>} /></Card> : (
        <div className="grid lg:grid-cols-2 gap-5">
          {rows.map((s) => {
            const m = sumSp(s); const next = s.entries.filter((e) => e.status === 'expected').sort((a, b) => a.batch.localeCompare(b.batch))[0]
            const first = s.entries[0] && st.events.find((e) => e.id === s.entries[0].eventId), last = s.entries.length && st.events.find((e) => e.id === s.entries[s.entries.length - 1].eventId)
            return (
              <button key={s.id} onClick={() => setOpen(s.id)} className="text-left">
                <Card className={cn('hover:border-pine-500 hover:shadow-pop transition h-full', s.status === 'withdrawn' && 'opacity-75')}>
                  <div className="flex justify-between items-start gap-3"><div><h3 className="font-semibold text-lg">{s.sponsor}</h3><p className="text-sm text-muted">{fmt(s.entries[0]?.qty ?? 0)} {s.unit} of {s.item.toLowerCase()} per event</p></div><StatusBadge status={s.status} /></div>
                  <div className="flex flex-wrap gap-2 mt-3"><Badge tone="neutral"><Repeat size={12} />{ARR[s.arrangement]}</Badge><Badge tone="neutral">{s.entries.length} days{first && last ? ` · Day ${first.day}–${last.day}` : ''}</Badge></div>
                  <div className="mt-4"><div className="flex justify-between text-xs text-muted mb-1.5"><span>{fmt(m.delivered)} delivered of {fmt(m.committed)} {s.unit}</span>{m.shortfall > 0 && <span className="text-clay-600 font-semibold">{fmt(m.shortfall)} short</span>}</div><Coverage required={Math.max(m.committed, 1)} pledged={m.committed} received={m.delivered} /></div>
                  <p className="text-[13px] text-muted mt-3 flex items-center gap-1.5">{next ? <><CalendarClock size={14} />Next delivery {fmtDate(next.batch)}</> : <><Truck size={14} />No deliveries pending</>}</p>
                </Card>
              </button>
            )
          })}
        </div>
      )}
      {add && <NewSponsorship onClose={() => setAdd(false)} />}
      {open && <Detail id={open} onClose={() => setOpen(null)} />}
    </div>
  )
}
export { CardHeader, Select }
