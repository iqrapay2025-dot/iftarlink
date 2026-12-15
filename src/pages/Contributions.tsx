import { useMemo, useState } from 'react'
import { Banknote, CalendarDays, Copy, Landmark, Lock, MoreHorizontal, Phone, Plus, PackageCheck } from 'lucide-react'
import { Alert, Badge, Button, Card, Checkbox, ConfirmDialog, Coverage, CoverageLegend, EmptyState, Field, Input, Menu, Modal, PageHeader, SearchInput, Segmented, Select, Skeleton, Stat, StatusBadge, Table, Tabs, Textarea, WhatsAppIcon, cn, fmt, formatMoney, useLoading, useToast } from '../components/ui'
import { useStore } from '../lib/store'
import { fmtDate, todayIso, type Contribution, type Requirement } from '../lib/data'

export const UNITS = ['packs', 'bags', 'bottles', 'litres', 'trays', 'portions', 'kilograms', 'cartons']
const ITEM_PRESETS = ['Dates', 'Bottled water', 'Rice', 'Beans', 'Cooking oil', 'Chicken', 'Takeaway packs', 'Zobo drink']

/* ---------- Requirement form ---------- */
export function RequirementModal({ eventId, req, onClose }: { eventId: string; req?: Requirement; onClose: () => void }) {
  const st = useStore(); const toast = useToast()
  const [f, setF] = useState({ item: req?.item ?? '', required: String(req?.required ?? ''), unit: req?.unit ?? 'packs', category: req?.category ?? 'Staples', notes: req?.notes ?? '' })
  const [err, setErr] = useState<Record<string, string>>({})
  const pledges = req ? st.contributions.filter((c) => c.reqId === req.id && c.status !== 'withdrawn' && c.status !== 'cancelled').length : 0
  const submit = () => {
    const n: Record<string, string> = {}
    if (!f.item.trim()) n.item = 'Name the item, e.g. Rice'
    if (!(Number(f.required) > 0)) n.required = 'Enter a quantity greater than zero'
    if (!f.unit.trim()) n.unit = 'Choose or type a unit'
    setErr(n)
    if (Object.keys(n).length) return
    if (req) {
      const flagged = st.updateRequirement(req.id, { item: f.item, required: Number(f.required), unit: f.unit, category: f.category, notes: f.notes })
      toast(flagged ? `Requirement updated. ${flagged} existing pledges kept and flagged for review.` : 'Requirement updated')
    } else { st.addRequirement({ eventId, item: f.item, required: Number(f.required), unit: f.unit, category: f.category, notes: f.notes }); toast('Requirement added') }
    onClose()
  }
  return (
    <Modal open onClose={onClose} wide title={req ? 'Edit requirement' : 'Add requirement'} desc={`For ${st.eventName(eventId)}`}
      footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button onClick={submit}>{req ? 'Save changes' : 'Add requirement'}</Button></>}>
      <div className="space-y-2">
        <Field label="Item" required error={err.item}>
          <Input value={f.item} invalid={!!err.item} onChange={(e) => { setF({ ...f, item: e.target.value }); setErr((x) => ({ ...x, item: '' })) }} placeholder="e.g. Bottled water" />
        </Field>
        <div className="flex flex-wrap gap-1.5">
          {ITEM_PRESETS.map((item) => (
            <button key={item} type="button" onClick={() => { setF({ ...f, item }); setErr((x) => ({ ...x, item: '' })) }}
              className={cn('px-2.5 py-1 rounded-full text-xs font-semibold border transition', f.item === item ? 'bg-pine-900 text-white border-pine-900' : 'bg-ivory-100 text-ink border-sand-200 hover:border-pine-500 hover:bg-pine-50')}>
              {item}
            </button>
          ))}
        </div>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Field label="Quantity needed" required error={err.required}>
          <Input type="number" min={1} inputMode="numeric" value={f.required} invalid={!!err.required} placeholder="e.g. 50" onChange={(e) => { setF({ ...f, required: e.target.value }); setErr((x) => ({ ...x, required: '' })) }} />
        </Field>
        <Field label="Unit" required error={err.unit} hint="Pick a preset below or type your own.">
          <Input value={f.unit} invalid={!!err.unit} placeholder="e.g. packs" onChange={(e) => { setF({ ...f, unit: e.target.value }); setErr((x) => ({ ...x, unit: '' })) }} />
        </Field>
      </div>
      <div className="-mt-2 flex flex-wrap gap-1.5">
        {UNITS.map((u) => (
          <button key={u} type="button" onClick={() => { setF({ ...f, unit: u }); setErr((x) => ({ ...x, unit: '' })) }}
            className={cn('px-2.5 py-1 rounded-full text-xs font-semibold border transition', f.unit === u ? 'bg-pine-900 text-white border-pine-900' : 'bg-ivory-100 text-ink border-sand-200 hover:border-pine-500 hover:bg-pine-50')}>
            {u}
          </button>
        ))}
      </div>
      <Field label="Category" hideOptional><Select value={f.category} onChange={(e) => setF({ ...f, category: e.target.value })}>{['Staples', 'Fruit & snacks', 'Drinks', 'Protein', 'Packaging', 'Other'].map((c) => <option key={c}>{c}</option>)}</Select></Field>
      <Field label="Notes for contributors" hideOptional hint="Shown on the public page, e.g. brand or size."><Textarea value={f.notes} placeholder="e.g. 500 g packs or preferred brand" onChange={(e) => setF({ ...f, notes: e.target.value })} /></Field>
      {req && pledges > 0 && <Alert tone="warn" title={`${pledges} existing pledges`}>Changing the quantity never removes pledges. They stay as they are and are flagged for you to review and, if needed, tell contributors.</Alert>}
    </Modal>
  )
}

/* ---------- Pledge (organiser-recorded) ---------- */
export function PledgeModal({ req, onClose }: { req: Requirement; onClose: () => void }) {
  const st = useStore(); const toast = useToast()
  const s = st.statsFor(req)
  const [f, setF] = useState({ who: '', phone: '', qty: '', delivery: 'Drop-off at the centre', confirmed: true, received: false })
  const [err, setErr] = useState<Record<string, string>>({})
  const q = Number(f.qty) || 0
  const submit = () => {
    const n: Record<string, string> = {}
    if (!f.who.trim()) n.who = 'Enter the contributor’s name (kept private)'
    if (!(q > 0)) n.qty = 'Enter how much they are offering'
    setErr(n)
    if (Object.keys(n).length) return
    st.addPledge({ reqId: req.id, who: f.who, phone: f.phone, qty: q, delivery: f.delivery, source: 'organiser', autoConfirm: f.confirmed || f.received, received: f.received ? q : 0 })
    toast(f.received ? 'Pledge recorded and marked as received' : 'Pledge recorded'); onClose()
  }
  return (
    <Modal open onClose={onClose} title="Record a pledge" desc={`${req.item} · ${st.eventName(req.eventId)}`}
      footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button onClick={submit}>Record pledge</Button></>}>
      <div className="rounded-md bg-ivory-100 border border-sand-200 px-4 py-3 text-sm flex justify-between items-center"><span>Still needed</span><b className="tabular-nums text-pine-900">{fmt(s.stillNeeded)} {req.unit}</b></div>
      <Field label="Contributor name" required error={err.who} hint="Private. Never shown on public pages."><Input value={f.who} invalid={!!err.who} placeholder="e.g. Alhaji Musa Adeleke" onChange={(e) => setF({ ...f, who: e.target.value })} /></Field>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Field label={`Quantity (${req.unit})`} required error={err.qty}><Input type="number" min={1} inputMode="numeric" value={f.qty} invalid={!!err.qty} placeholder="e.g. 10" onChange={(e) => setF({ ...f, qty: e.target.value })} /></Field>
        <Field label="Phone or WhatsApp" hideOptional hint="Visible to organisers only."><Input type="tel" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} placeholder="+234 80x xxx xxxx" /></Field>
      </div>
      <Field label="Delivery arrangement" hideOptional>
        <Select value={f.delivery} onChange={(e) => setF({ ...f, delivery: e.target.value })}>
          <option value="Drop-off at the centre">Drop-off at the centre</option>
          <option value="Please arrange collection">Please arrange collection</option>
        </Select>
      </Field>
      {q > s.stillNeeded && <Alert tone="warn" title="This goes beyond the remaining need">{q - s.stillNeeded > 0 && `It exceeds what is still needed by ${fmt(q - s.stillNeeded)} ${req.unit}. It will be accepted and flagged as surplus, so you can decide how to use it.`}</Alert>}
      <div className="rounded-md bg-ivory-50 border border-sand-200 p-4 space-y-3">
        <Checkbox checked={f.confirmed || f.received} onChange={(v) => setF({ ...f, confirmed: v, received: v ? f.received : false })} label="Confirm this pledge now" />
        <Checkbox checked={f.received} onChange={(v) => setF({ ...f, received: v, confirmed: v ? true : f.confirmed })} label="Items have already arrived: record as received" />
      </div>
    </Modal>
  )
}

/* ---------- Receipt ---------- */
export function ReceiptModal({ c, onClose }: { c: Contribution; onClose: () => void }) {
  const st = useStore(); const toast = useToast()
  const r = st.requirements.find((x) => x.id === c.reqId)
  const unit = r?.unit ?? 'units'
  const itemTitle = r?.item ?? 'Contribution'
  const owed = Math.max(c.qty - c.received, 0)
  const [q, setQ] = useState(String(owed))
  const [note, setNote] = useState('')
  const [err, setErr] = useState('')
  const n = Number(q)
  const submit = () => {
    if (!(n > 0)) return setErr('Enter the quantity that actually arrived')
    st.recordReceipt(c.id, n)
    if (note.trim()) st.updateContribution(c.id, { note: c.note ? `${c.note} · ${note.trim()}` : note.trim() })
    toast(`Recorded ${fmt(n)} ${unit} as received`); onClose()
  }
  return (
    <Modal open onClose={onClose} title="Record items received" desc={`${itemTitle} · ${st.eventName(c.eventId)}`}
      footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button onClick={submit}><PackageCheck size={16} />Record receipt</Button></>}>
      <div className="grid grid-cols-3 gap-2.5 text-center text-sm">
        {[['Pledged', c.qty], ['Received so far', c.received], ['Still to come', owed]].map(([l, v]) => <div key={l as string} className="rounded-md bg-ivory-50 border border-sand-200 p-3"><p className="text-xs text-muted">{l}</p><p className="font-display text-xl font-semibold mt-0.5">{fmt(v as number)}</p></div>)}
      </div>
      <div className="space-y-2">
        <Field label={`Quantity received now (${unit})`} required error={err}>
          <Input type="number" min={1} inputMode="numeric" value={q} invalid={!!err} placeholder="e.g. 5" onChange={(e) => { setQ(e.target.value); setErr('') }} />
        </Field>
        {owed > 0 && Number(q) !== owed && (
          <Button type="button" size="sm" variant="ghost" onClick={() => { setQ(String(owed)); setErr('') }}>
            Fill remaining ({fmt(owed)} {unit})
          </Button>
        )}
      </div>
      {n > owed && owed >= 0 && n > 0 && <Alert tone="info">This is more than was pledged. The pledge will be updated to match what actually arrived.</Alert>}
      {n > 0 && n < owed && <Alert tone="info">The rest stays outstanding as a partial contribution until you record it.</Alert>}
      <Field label="Receipt note" hideOptional><Textarea rows={2} value={note} placeholder="Condition, who delivered or received it" onChange={(e) => setNote(e.target.value)} /></Field>
    </Modal>
  )
}

export function receiptStatus(c: Contribution) { return c.received <= 0 ? 'notreceived' : c.received >= c.qty ? 'received' : 'partial' }

/* ---------- Requirements panel (used on event page and Contributions) ---------- */
export function RequirementsPanel({ eventId }: { eventId: string }) {
  const st = useStore(); const toast = useToast()
  const [edit, setEdit] = useState<Requirement | 'new' | null>(null)
  const [pledge, setPledge] = useState<Requirement | null>(null)
  const [del, setDel] = useState<Requirement | null>(null)
  const reqs = st.eventReqs(eventId)
  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4"><CoverageLegend /><Button size="sm" onClick={() => setEdit('new')}><Plus size={15} />Add requirement</Button></div>
      {reqs.length === 0 ? <EmptyState title="No requirements yet" desc="List the food and supplies this iftar needs. You can split each across several contributors." action={<Button onClick={() => setEdit('new')}>Add the first requirement</Button>} /> : (
        <div className="border border-sand-200 rounded-[14px] bg-white shadow-card">
          <div className="hidden md:grid grid-cols-[minmax(160px,1.5fr)_76px_76px_76px_112px_minmax(120px,1.1fr)_40px] gap-3 px-4 py-3 text-xs uppercase tracking-wide font-semibold text-muted border-b border-sand-200 bg-ivory-50 rounded-t-[14px]">
            <span>Item</span><span className="text-right">Required</span><span className="text-right">Pledged</span><span className="text-right">Received</span><span className="text-right">Outstanding</span><span>Coverage</span><span />
          </div>
          <ul className="divide-y divide-sand-200">
            {reqs.map((r) => {
              const s = st.statsFor(r)
              return (
                <li key={r.id} className="px-4 py-3.5 grid md:grid-cols-[minmax(160px,1.5fr)_76px_76px_76px_112px_minmax(120px,1.1fr)_40px] gap-x-3 gap-y-2.5 items-center">
                  <div className="flex items-start justify-between gap-2 md:contents">
                    <div className="min-w-0"><p className="font-semibold text-sm">{r.item}</p><p className="text-xs text-muted">{r.unit}{r.notes ? ` · ${r.notes}` : ''}</p></div>
                    <div className="md:order-last md:justify-self-end shrink-0">
                      <Menu items={[{ label: 'Record a pledge', onClick: () => setPledge(r) }, { label: 'Edit requirement', onClick: () => setEdit(r) }, 'sep', { label: 'Remove requirement', danger: true, onClick: () => setDel(r) }]}
                        trigger={<span aria-label={`Actions for ${r.item}`} className="p-1.5 rounded-md hover:bg-ivory-200 block"><MoreHorizontal size={18} /></span>} />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 bg-ivory-50 rounded-lg p-2.5 md:bg-transparent md:p-0 md:contents text-sm tabular-nums">
                    <Num l="Required" v={r.required} /><Num l="Pledged" v={s.pledged} /><Num l="Received" v={s.received} strong /><Num l="Outstanding" v={s.stillNeeded > 0 ? s.stillNeeded : s.surplus} tone={s.stillNeeded > 0 ? 'red' : s.surplus > 0 ? 'gold' : 'green'} suffix={s.stillNeeded > 0 ? '' : s.surplus > 0 ? ' surplus' : ''} />
                  </div>
                  <Coverage required={r.required} pledged={s.pledged} received={s.received} />
                </li>
              )
            })}
          </ul>
        </div>
      )}
      {edit && <RequirementModal eventId={eventId} req={edit === 'new' ? undefined : edit} onClose={() => setEdit(null)} />}
      {pledge && <PledgeModal req={pledge} onClose={() => setPledge(null)} />}
      <ConfirmDialog open={!!del} onClose={() => setDel(null)} title="Remove this requirement?" confirmLabel="Remove requirement" onConfirm={() => { st.removeRequirement(del!.id); toast('Requirement removed') }}>
        <p>“{del?.item}” will be removed from {st.eventName(eventId)} and from the public page. Pledges already recorded against it stay in your contribution records so nobody’s offer is lost.</p>
      </ConfirmDialog>
    </div>
  )
}
function Num({ l, v, strong, tone, suffix }: { l: string; v: number; strong?: boolean; tone?: 'red' | 'gold' | 'green'; suffix?: string }) {
  return <div className="md:text-right"><span className="md:hidden block text-[11px] text-muted">{l}</span><span className={cn(strong && 'font-semibold', tone === 'red' && 'text-clay-600 font-semibold', tone === 'gold' && 'text-gold-700 font-semibold', tone === 'green' && 'text-pine-700 font-semibold')}>{fmt(v)}{suffix}</span></div>
}

/* ---------- Pledges & receipts table ---------- */
export function ContributionsTable({ eventId }: { eventId?: string }) {
  const st = useStore(); const toast = useToast()
  const [q, setQ] = useState(''); const [ev, setEv] = useState(eventId ?? 'all'); const [status, setStatus] = useState('all')
  const [rc, setRc] = useState<Contribution | null>(null); const [wd, setWd] = useState<Contribution | null>(null); const [cnl, setCnl] = useState<Contribution | null>(null); const [open, setOpen] = useState<Contribution | null>(null)
  const rows = useMemo(() => st.contributions.filter((c) => {
    const r = st.requirements.find((x) => x.id === c.reqId)
    const itemLabel = r?.item ?? ''
    if (ev !== 'all' && c.eventId !== ev) return false
    if (status === 'awaiting' && c.status !== 'submitted') return false
    if (status === 'withdrawn' && c.status !== 'withdrawn') return false
    if (status === 'cancelled' && c.status !== 'cancelled') return false
    if (status === 'toreceive' && !(c.status !== 'withdrawn' && c.status !== 'cancelled' && c.received < c.qty)) return false
    if (status === 'received' && !(c.received >= c.qty && c.status !== 'withdrawn' && c.status !== 'cancelled')) return false
    if (q && !(c.who + itemLabel).toLowerCase().includes(q.toLowerCase())) return false
    return true
  }).sort((a, b) => st.events.findIndex((e) => e.id === a.eventId) - st.events.findIndex((e) => e.id === b.eventId)).slice(0, 80), [st.contributions, st.requirements, st.events, ev, status, q])
  const pendingCount = useMemo(
    () => st.contributions.filter((c) => c.status === 'submitted' && (ev === 'all' || c.eventId === ev)).length,
    [st.contributions, ev],
  )
  const upcomingFirst = st.events.filter((e) => e.status !== 'completed')
  const openFresh = open ? st.contributions.find((x) => x.id === open.id) ?? open : null
  return (
    <div>
      {pendingCount > 0 ? (
        <Alert
          tone="warn"
          title={`${pendingCount} ${pendingCount === 1 ? 'pledge is' : 'pledges are'} awaiting confirmation`}
          action={status !== 'awaiting' ? <Button size="sm" onClick={() => setStatus('awaiting')}>Show awaiting only</Button> : <Button size="sm" variant="secondary" onClick={() => setStatus('all')}>Show all pledges</Button>}
        >
          Click <b>Accept pledge</b> on any awaiting pledge below to confirm the donor’s offer, then click <b>Record receipt</b> once items arrive.
        </Alert>
      ) : (
        <Alert tone="info" title="Pledges are promises, not receipts.">Quantities count as received only after you record them. Names and phone numbers below are private to organisers.</Alert>
      )}
      <div className="grid sm:flex flex-wrap items-center gap-2.5 my-4">
        <SearchInput value={q} onChange={setQ} placeholder="Search contributor or item" />
        {!eventId && <div className="w-full sm:w-48"><Select aria-label="Event" value={ev} onChange={(e) => setEv(e.target.value)}><option value="all">All events</option>{[...upcomingFirst, ...st.events.filter((e) => e.status === 'completed')].map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}</Select></div>}
        <div className="w-full sm:w-52"><Select aria-label="Status" value={status} onChange={(e) => setStatus(e.target.value)}><option value="all">Any status</option><option value="awaiting">Awaiting confirmation</option><option value="toreceive">Not fully received</option><option value="received">Received in full</option><option value="withdrawn">Withdrawn</option><option value="cancelled">Cancelled</option></Select></div>
      </div>
      <Card pad={false}>
        {rows.length === 0 ? <EmptyState title="No matching contributions" desc="Try a different filter, or record a pledge from an event’s requirements." /> : (
          <Table head={['Contributor (private)', 'Item', 'Event', 'Pledged', 'Received', 'Status', '']}>
            {rows.map((c) => {
              const r = st.requirements.find((x) => x.id === c.reqId)
              const itemLabel = r?.item ?? 'Food / supply item'
              const unitLabel = r?.unit ?? 'units'
              const inactive = c.status === 'withdrawn' || c.status === 'cancelled'
              return (
                <tr key={c.id} className={cn(inactive && 'opacity-60')}>
                  <td><button onClick={() => setOpen(c)} className="text-left"><span className="font-semibold flex items-center gap-1.5"><Lock size={12} className="text-faint" />{c.who}</span><span className="text-xs text-muted">{c.source === 'public' ? 'Via public page' : 'Recorded by organiser'}</span></button></td>
                  <td>{itemLabel}</td><td className="whitespace-nowrap text-muted">{st.eventName(c.eventId).replace('Iftar · ', '')}</td>
                  <td className="tabular-nums whitespace-nowrap">{fmt(c.qty)} {unitLabel}</td>
                  <td className="tabular-nums whitespace-nowrap font-semibold">{fmt(c.received)}</td>
                  <td><div className="flex flex-col gap-1 items-start"><StatusBadge status={c.status} />{!inactive && <StatusBadge status={receiptStatus(c)} />}</div></td>
                  <td className="text-right">
                    <div className="inline-flex items-center justify-end gap-1.5">
                      {c.status === 'submitted' && (
                        <Button size="sm" onClick={() => { st.updateContribution(c.id, { status: 'confirmed' }); toast('Pledge accepted & confirmed') }}>
                          Accept pledge
                        </Button>
                      )}
                      {!inactive && c.status !== 'submitted' && c.received < c.qty && (
                        <Button size="sm" variant="secondary" onClick={() => setRc(c)}>
                          Record receipt
                        </Button>
                      )}
                      <Menu items={[
                        ...(c.status === 'submitted' ? [{ label: 'Accept / confirm pledge', onClick: () => { st.updateContribution(c.id, { status: 'confirmed' }); toast('Pledge accepted & confirmed') } }] : []),
                        ...(!inactive && c.received < c.qty ? [{ label: 'Record items received', onClick: () => setRc(c) }] : []),
                        { label: 'View details & contact', onClick: () => setOpen(c) },
                        ...(!inactive ? ['sep' as const, { label: 'Mark as withdrawn', danger: true, onClick: () => setWd(c) }, { label: 'Mark as cancelled', danger: true, onClick: () => setCnl(c) }] : []),
                      ]} trigger={<span aria-label="Actions" className="p-1.5 rounded-md hover:bg-ivory-200 block"><MoreHorizontal size={18} /></span>} />
                    </div>
                  </td>
                </tr>
              )
            })}
          </Table>
        )}
      </Card>
      {rows.length === 80 && <p className="text-xs text-muted mt-2">Showing the first 80 records. Use filters to narrow down.</p>}
      {rc && <ReceiptModal c={rc} onClose={() => setRc(null)} />}
      <ConfirmDialog open={!!wd} onClose={() => setWd(null)} title="Mark this pledge as withdrawn?" confirmLabel="Mark as withdrawn"
        onConfirm={() => { st.updateContribution(wd!.id, { status: 'withdrawn', note: 'Withdrawn by organiser after contributor notice.' }, `Pledge from a contributor withdrawn for ${st.eventName(wd!.eventId)}`); toast('Pledge withdrawn. The requirement shows the gap again.') }}>
        <p>The requirement will show this quantity as outstanding again. Anything already received stays recorded. Please contact the contributor first if you can, and keep the reason in the note.</p>
      </ConfirmDialog>
      <ConfirmDialog open={!!cnl} onClose={() => setCnl(null)} title="Mark this pledge as cancelled?" confirmLabel="Mark as cancelled"
        onConfirm={() => { st.updateContribution(cnl!.id, { status: 'cancelled', note: 'Cancelled by organiser.' }, `Pledge cancelled for ${st.eventName(cnl!.eventId)}`); toast('Pledge cancelled. The requirement shows the gap again.') }}>
        <p>The requirement will show this quantity as outstanding again. Anything already received stays recorded.</p>
      </ConfirmDialog>
      {openFresh && (() => {
        const r = st.requirements.find((x) => x.id === openFresh.reqId)
        const itemLabel = r?.item ?? 'Item'
        const unitLabel = r?.unit ?? 'units'
        const inactive = openFresh.status === 'withdrawn' || openFresh.status === 'cancelled'
        const digits = openFresh.phone.replace(/[^\d]/g, '')
        const waText = `Assalamu alaikum ${openFresh.who}. Following up on your pledge of ${fmt(openFresh.qty)} ${unitLabel} of ${itemLabel.toLowerCase()} for ${st.eventName(openFresh.eventId)}.`
        return (
          <Modal open onClose={() => setOpen(null)} side title={openFresh.who} desc="Private contributor record. Visible to authorised organisers only."
            footer={
              <>
                <Button variant="secondary" onClick={() => setOpen(null)}>Close</Button>
                {openFresh.status === 'submitted' && (
                  <Button variant="secondary" onClick={() => { st.updateContribution(openFresh.id, { status: 'confirmed' }); toast('Pledge accepted & confirmed') }}>
                    Accept pledge
                  </Button>
                )}
                {!inactive && openFresh.received < openFresh.qty && (
                  <Button onClick={() => { setOpen(null); setRc(openFresh) }}>
                    <PackageCheck size={16} />Record receipt
                  </Button>
                )}
              </>
            }>
            <div className="flex flex-wrap gap-2"><StatusBadge status={openFresh.status} />{!inactive && <StatusBadge status={receiptStatus(openFresh)} />}</div>
            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm rounded-md bg-ivory-50 border border-sand-200 p-4">
              {[['Item', `${fmt(openFresh.qty)} ${unitLabel} of ${itemLabel}`], ['Received', `${fmt(openFresh.received)} ${unitLabel}`], ['Event', st.eventName(openFresh.eventId)], ['Created', fmtDate(openFresh.created)], ['Delivery', openFresh.delivery], ['Public acknowledgement', openFresh.anonymous ? 'No (private)' : 'Opted in']].map(([k, v]) => <div key={k}><dt className="text-xs text-muted">{k}</dt><dd className="font-medium mt-0.5">{v}</dd></div>)}
            </dl>
            {openFresh.note && <Alert tone="warn">{openFresh.note}</Alert>}
            {openFresh.phone && (
              <div className="flex flex-wrap gap-2.5">
                <a href={`tel:${openFresh.phone.replace(/\s+/g, '')}`} className="inline-flex items-center gap-2 min-h-9 px-3.5 py-1.5 rounded-full bg-white border border-sand-300 text-[13px] font-semibold text-ink hover:bg-ivory-50"><Phone size={14} />Call {openFresh.phone}</a>
                <Button type="button" variant="secondary" size="sm" onClick={() => { navigator.clipboard?.writeText(openFresh.phone); toast('Contact copied') }}><Copy size={14} />Copy contact</Button>
                {digits.length >= 7 && (
                  <a target="_blank" rel="noreferrer" href={`https://wa.me/${digits}?text=${encodeURIComponent(waText)}`} className="inline-flex items-center gap-2 min-h-9 px-3.5 py-1.5 rounded-full bg-[#1f8f4f] text-white text-[13px] font-semibold hover:bg-[#177a42]"><WhatsAppIcon size={14} />WhatsApp</a>
                )}
              </div>
            )}
          </Modal>
        )
      })()}
    </div>
  )
}

/* ---------- Financial ---------- */
function FinancialModal({ onClose }: { onClose: () => void }) {
  const st = useStore(); const toast = useToast()
  const [f, setF] = useState({ amount: '', method: 'bank' as 'bank' | 'cash', date: todayIso(st.org.timezone), status: 'received' as 'received' | 'expected', eventId: 'all', who: '', ref: '', note: '' })
  const [err, setErr] = useState<Record<string, string>>({})
  const submit = () => {
    const n: Record<string, string> = {}
    if (!(Number(f.amount) > 0)) n.amount = 'Enter an amount greater than zero'
    if (!f.date) n.date = 'Choose the date'
    setErr(n)
    if (Object.keys(n).length) return
    st.addFinancial({ ...f, who: f.who.trim() || 'Anonymous contributor', amount: Number(f.amount) }); toast(f.status === 'received' ? 'Recorded as received' : 'Saved as expected, not counted as received'); onClose()
  }
  return (
    <Modal open onClose={onClose} wide title="Record a financial contribution" desc="Record-keeping only. IftarLink does not collect or process money."
      footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button onClick={submit}>Save record</Button></>}>
      <div>
        <p className="text-sm font-semibold mb-2">Has this money actually been received?</p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3" role="radiogroup">
          {[['received', 'Received', 'It is in the account or in hand'], ['expected', 'Expected', 'Promised, not yet received']].map(([v, t, d]) => (
            <button key={v} type="button" role="radio" aria-checked={f.status === v} onClick={() => setF({ ...f, status: v as 'received' })} className={cn('text-left rounded-md border p-3.5 transition', f.status === v ? 'border-pine-700 bg-pine-50 ring-1 ring-pine-700' : 'border-sand-300 hover:border-pine-500')}>
              <span className="block text-sm font-semibold">{t}</span><span className="text-[13px] text-muted">{d}</span></button>
          ))}
        </div>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Field label={`Amount (${st.org.currency || 'NGN'})`} required error={err.amount}><Input type="number" min={1} inputMode="numeric" value={f.amount} invalid={!!err.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} placeholder="e.g. 100000" /></Field>
        <Field label="Date" required error={err.date}><Input type="date" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} /></Field>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Field label="Method" required><Select value={f.method} onChange={(e) => setF({ ...f, method: e.target.value as 'bank' })}><option value="bank">Bank transfer</option><option value="cash">Physical cash</option></Select></Field>
        <Field label="Related to" hideOptional><Select value={f.eventId} onChange={(e) => setF({ ...f, eventId: e.target.value })}><option value="all">Whole programme</option>{st.events.filter((e) => e.status !== 'completed').map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}</Select></Field>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Field label="Contributor" hideOptional hint="Private. Leave blank for anonymous."><Input value={f.who} placeholder="e.g. Mrs. Aisha Balogun" onChange={(e) => setF({ ...f, who: e.target.value })} /></Field>
        <Field label={f.method === 'bank' ? 'Transfer reference' : 'Receipt number'} hideOptional><Input value={f.ref} placeholder={f.method === 'bank' ? 'e.g. TRF/0301/11820' : 'e.g. Receipt #0055'} onChange={(e) => setF({ ...f, ref: e.target.value })} /></Field>
      </div>
      <Field label="Internal note" hideOptional><Textarea value={f.note} placeholder="Internal context for the treasurer" onChange={(e) => setF({ ...f, note: e.target.value })} /></Field>
    </Modal>
  )
}
export function FinancialPanel() {
  const st = useStore(); const toast = useToast()
  const [add, setAdd] = useState(false); const [confirm, setConfirm] = useState<string | null>(null); const [adj, setAdj] = useState<string | null>(null)
  const rec = st.financials.filter((f) => f.status === 'received')
  const sum = (a: typeof rec) => a.reduce((x, f) => x + f.amount, 0)
  return (
    <div>
      <div className="grid sm:grid-cols-3 gap-4 mb-5">
        <Stat label="Received (confirmed)" value={formatMoney(sum(rec), st.org.currency, st.org.locale)} sub={`${rec.length} ${rec.length === 1 ? 'record' : 'records'}`} />
        <Stat label="Bank transfers received" value={formatMoney(sum(rec.filter((f) => f.method === 'bank')), st.org.currency, st.org.locale)} sub="Counted after confirmation" />
        <Stat label="Cash received" value={formatMoney(sum(rec.filter((f) => f.method === 'cash')), st.org.currency, st.org.locale)} sub={`Expected, not counted: ${formatMoney(sum(st.financials.filter((f) => f.status === 'expected')), st.org.currency, st.org.locale)}`} />
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <Alert tone="info">Financial records are private to authorised members. Expected donations from the public page stay unconfirmed until you mark them received.</Alert>
        <Button onClick={() => setAdd(true)}><Plus size={16} />Record contribution</Button>
      </div>
      {st.financials.length === 0 ? (
        <Card><EmptyState title="No financial records yet" desc="Record bank transfers or cash donations received for your programme." action={<Button onClick={() => setAdd(true)}>Record contribution</Button>} /></Card>
      ) : (
        <Card pad={false}>
          <Table head={['Date', 'Contributor (private)', 'Method', 'Related to', 'Amount', 'Status', '']}>
            {st.financials.map((f) => (
              <tr key={f.id}>
                <td className="whitespace-nowrap">{fmtDate(f.date)}</td>
                <td><span className="font-semibold">{f.who || 'Anonymous'}</span>{(f.ref || f.source === 'public') && <span className="block text-xs text-muted">{[f.source === 'public' ? 'Via public page' : '', f.ref].filter(Boolean).join(' · ')}</span>}</td>
                <td><span className="inline-flex items-center gap-1.5 whitespace-nowrap">{f.method === 'bank' ? <Landmark size={15} /> : <Banknote size={15} />}{f.method === 'bank' ? 'Bank transfer' : 'Cash'}</span></td>
                <td className="text-muted whitespace-nowrap">{st.eventName(f.eventId === 'all' ? '' : f.eventId)}</td>
                <td className={cn('tabular-nums font-semibold whitespace-nowrap', f.status === 'adjusted' ? 'text-muted line-through' : f.status === 'expected' && 'text-muted')}>{formatMoney(f.amount, st.org.currency, st.org.locale)}</td>
                <td><StatusBadge status={f.status} /></td>
                <td className="text-right">
                  <div className="inline-flex items-center justify-end gap-1">
                    {f.status === 'expected' && (
                      <Button size="sm" variant="secondary" onClick={() => setConfirm(f.id)}>Confirm</Button>
                    )}
                    <Menu items={[...(f.status === 'expected' ? [{ label: 'Confirm money received', onClick: () => setConfirm(f.id) }] : []), ...(f.status === 'received' ? [{ label: 'Adjust or reverse', danger: true, onClick: () => setAdj(f.id) }] : []), { label: 'View note', onClick: () => toast(f.note || 'No note on this record') }]}
                      trigger={<span aria-label="Actions" className="p-1.5 rounded-md hover:bg-ivory-200 block"><MoreHorizontal size={18} /></span>} />
                  </div>
                </td>
              </tr>
            ))}
          </Table>
        </Card>
      )}
      {add && <FinancialModal onClose={() => setAdd(false)} />}
      <ConfirmDialog danger={false} open={!!confirm} onClose={() => setConfirm(null)} title="Confirm money received?" confirmLabel="Yes, it was received" onConfirm={() => { st.updateFinancial(confirm!, { status: 'received', date: todayIso(st.org.timezone) }); toast('Marked as received') }}>
        <p>Only confirm if the money is in the organisation’s account or has been handed to the treasurer. It will then count towards the total received.</p></ConfirmDialog>
      <ConfirmDialog open={!!adj} onClose={() => setAdj(null)} title="Adjust or reverse this record?" confirmLabel="Mark as adjusted" onConfirm={() => { st.updateFinancial(adj!, { status: 'adjusted' }); toast('Record marked as adjusted') }}>
        <p>The amount will no longer count as received. The change is saved in the activity log. Use this for returned, duplicate or mistaken transfers.</p></ConfirmDialog>
    </div>
  )
}

/* ---------- Page ---------- */
export function ContributionsPage() {
  const st = useStore()
  const [tab, setTab] = useState<'req' | 'pledges' | 'money'>('req')
  const [addFin, setAddFin] = useState(false)
  const loading = useLoading(450)
  const upcoming = st.events.filter((e) => e.status !== 'completed')
  const [ev, setEv] = useState('')
  const eventId = st.events.find((e) => e.id === ev)?.id ?? upcoming[0]?.id ?? st.events[0]?.id ?? ''
  const awaiting = st.contributions.filter((c) => c.status === 'submitted').length
  const expectedFin = st.financials.filter((f) => f.status === 'expected').length
  const evSummary = st.eventSummary(eventId)
  return (
    <div>
      <PageHeader title="Contributions" desc="What each iftar needs, what has been pledged, and what has actually arrived."
        actions={tab !== 'money' ? (
          <div className="flex flex-wrap items-center gap-2">
            {tab !== 'pledges' && <Button variant="secondary" onClick={() => setTab('pledges')}>{awaiting > 0 ? `Review pledges (${awaiting})` : 'View pledges'}</Button>}
            {expectedFin > 0 && <Button variant="secondary" onClick={() => setTab('money')}>Confirm transfers ({expectedFin})</Button>}
            <Button onClick={() => setAddFin(true)}><Plus size={16} />Record cash / transfer</Button>
          </div>
        ) : undefined} />
      <Tabs value={tab} onChange={setTab} tabs={[{ value: 'req', label: 'Food & supplies' }, { value: 'pledges', label: 'Pledges & receipts', count: awaiting > 0 ? awaiting : st.contributions.length || undefined }, { value: 'money', label: 'Financial records', count: expectedFin > 0 ? expectedFin : undefined }]} />
      {loading ? <div className="space-y-3">{[1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-16" />)}</div> : <>
        {tab === 'req' && (
          <div>
            {!eventId ? (
              <Card><EmptyState title="No iftar events yet" desc="Create an event before listing the food and supplies it needs." action={<Button to="/app/events/new">Create first event</Button>} /></Card>
            ) : (
              <>
                <Card className="p-4! mb-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div className="flex flex-col sm:flex-row sm:items-center gap-3 min-w-0">
                    <div className="flex items-center gap-2.5 shrink-0">
                      <span className="size-9 rounded-lg bg-pine-50 text-pine-700 flex items-center justify-center"><CalendarDays size={17} /></span>
                      <span className="text-sm font-semibold text-ink">Viewing event</span>
                    </div>
                    <div className="w-full sm:w-80">
                      <Select aria-label="Viewing event" value={eventId} onChange={(e) => setEv(e.target.value)}>
                        {st.events.map((e) => <option key={e.id} value={e.id}>{e.name} · {fmtDate(e.date)}{e.status === 'completed' ? ' (completed)' : ''}</option>)}
                      </Select>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {evSummary.items.length === 0 ? (
                      <Badge tone="neutral">No requirements yet</Badge>
                    ) : (
                      <>
                        <Badge tone="gold">{Math.round(evSummary.covered * 100)}% pledged</Badge>
                        <Badge tone="green">{Math.round(evSummary.received * 100)}% received</Badge>
                        <Badge tone={evSummary.openItems > 0 ? 'red' : 'solid'}>{evSummary.openItems > 0 ? `${evSummary.openItems} items still needed` : 'All items covered'}</Badge>
                      </>
                    )}
                  </div>
                </Card>
                <RequirementsPanel eventId={eventId} />
              </>
            )}
          </div>
        )}
        {tab === 'pledges' && <ContributionsTable />}
        {tab === 'money' && <FinancialPanel />}
      </>}
      {addFin && <FinancialModal onClose={() => setAddFin(false)} />}
    </div>
  )
}
export { Badge }
