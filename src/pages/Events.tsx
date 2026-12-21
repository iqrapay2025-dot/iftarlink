import { useMemo, useState, type ChangeEvent } from 'react'
import { Check, ChevronLeft, ChevronRight, Copy, ExternalLink, ImageDown, MapPin, Pencil, Plus, Share2, Users, Clock, CalendarDays, Globe, EyeOff, Link2, Upload } from 'lucide-react'
import { Alert, Badge, Button, Card, CardHeader, Checkbox, ConfirmDialog, Coverage, EmptyState, Field, Input, Modal, PageHeader, SearchInput, Segmented, Select, Skeleton, StatusBadge, Tabs, Textarea, Toggle, WhatsAppIcon, cn, fmt, formatMoney, useLoading, useToast } from '../components/ui'
import { FlyerCropModal } from '../components/FlyerCropModal'
import { UpdateGraphicModal } from '../components/UpdateGraphicModal'
import { Link, navigate } from '../lib/router'
import { useStore } from '../lib/store'
import { uploadOrgAsset } from '../lib/api'
import { checkAccountNameMatch } from '../lib/trust'
import { addDays, fmtDate, todayIso, type FundingTrackingMode, type IftarEvent } from '../lib/data'
import { ContributionsTable, RequirementsPanel } from './Contributions'
import { EventRoles } from './Volunteers'
import { TaskList } from './Logistics'

/* ---------- Calendar ---------- */
export function CalendarView({ events, initial, programmeStart }: { events: IftarEvent[]; initial?: string; programmeStart?: string }) {
  const st = useStore()
  const currentDay = todayIso(st.org.timezone)
  const fallbackYm = events[0]?.date ? events[0].date.slice(0, 7) : currentDay.slice(0, 7)
  const [ym, setYm] = useState(initial || fallbackYm)
  const [y, m] = ym.split('-').map(Number)
  const first = new Date(Date.UTC(y, m - 1, 1))
  const offset = (first.getUTCDay() + 6) % 7 // Monday first
  const days = new Date(Date.UTC(y, m, 0)).getUTCDate()
  const cells = Array.from({ length: Math.ceil((offset + days) / 7) * 7 }, (_, i) => i - offset + 1)
  const shift = (n: number) => { const d = new Date(Date.UTC(y, m - 1 + n, 1)); setYm(d.toISOString().slice(0, 7)) }
  const startRef = programmeStart || st.programmes.find((p) => p.status === 'active')?.start || events[0]?.date || ''
  const dayOf = (iso: string) => startRef ? Math.round((new Date(iso + 'T12:00:00Z').getTime() - new Date(startRef + 'T12:00:00Z').getTime()) / 864e5) + 1 : 0
  return (
    <Card pad={false}>
      <div className="flex items-center justify-between px-4 py-3 border-b border-sand-200">
        <h3 className="font-semibold text-lg">{first.toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' })}</h3>
        <div className="flex gap-1"><Button variant="secondary" size="sm" aria-label="Previous month" onClick={() => shift(-1)}><ChevronLeft size={16} /></Button><Button variant="secondary" size="sm" aria-label="Next month" onClick={() => shift(1)}><ChevronRight size={16} /></Button></div>
      </div>
      <div className="grid grid-cols-7 text-center text-[11px] sm:text-xs font-semibold text-muted border-b border-sand-200">{['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => <div key={d} className="py-2">{d}</div>)}</div>
      <div className="grid grid-cols-7">
        {cells.map((d, i) => {
          const iso = d >= 1 && d <= days ? `${ym}-${String(d).padStart(2, '0')}` : ''
          const evs = iso ? events.filter((e) => e.date === iso) : []
          const rd = iso ? dayOf(iso) : 0
          return (
            <div key={i} className={cn('min-h-18 sm:min-h-24 border-b border-r border-sand-200 p-1 sm:p-1.5 nth-[7n]:border-r-0', !iso && 'bg-ivory-50', iso === currentDay && 'bg-gold-50')}>
              {iso && <div className="flex justify-between items-start"><span className={cn('text-xs font-semibold', iso === currentDay ? 'bg-pine-800 text-white rounded-full size-5 inline-flex items-center justify-center' : 'text-muted')}>{d}</span>{rd >= 1 && rd <= 30 && <span className="hidden sm:block text-[10px] text-faint">R{rd}</span>}</div>}
              {evs.map((e) => (
                <Link key={e.id} to={`/app/events/${e.id}`} className={cn('mt-1 block rounded px-1 sm:px-1.5 py-0.5 text-[10px] sm:text-xs font-semibold truncate', e.status === 'completed' ? 'bg-ivory-200 text-muted' : e.status === 'draft' ? 'border border-dashed border-pine-500 text-pine-700' : 'bg-pine-800 text-white')}>
                  <span className="sm:hidden">D{e.day}</span><span className="hidden sm:inline">{e.name.replace('Iftar · ', 'Iftar ')}</span>
                </Link>
              ))}
            </div>
          )
        })}
      </div>
      <div className="flex flex-wrap gap-4 px-4 py-3 text-xs text-muted"><span className="flex items-center gap-1.5"><i className="size-3 rounded-sm bg-pine-800" />Published</span><span className="flex items-center gap-1.5"><i className="size-3 rounded-sm border border-dashed border-pine-500" />Draft</span><span className="flex items-center gap-1.5"><i className="size-3 rounded-sm bg-ivory-200" />Completed</span></div>
    </Card>
  )
}

/* ---------- Event form ---------- */
export function midDate(start: string, end: string) {
  if (!start) return ''
  if (!end || end <= start) return addDays(start, 14)
  const days = Math.round((new Date(end + 'T12:00:00Z').getTime() - new Date(start + 'T12:00:00Z').getTime()) / 864e5)
  return addDays(start, Math.floor(days / 2))
}

function EventForm({ event, mode, onDone, onCancel }: { event?: IftarEvent; mode: 'create' | 'edit' | 'duplicate'; onDone: (id: string) => void; onCancel: () => void }) {
  const st = useStore(); const toast = useToast()
  const dup = mode === 'duplicate'
  const defaultContact = [st.currentUser?.name || st.org.name, st.org.phone].filter(Boolean).join(' · ')
  const defaultProgId = event?.programmeId || st.programmes[0]?.id || ''
  const initialProg = st.programmes.find((p) => p.id === defaultProgId) ?? st.programmes[0]
  const initialMid = initialProg ? midDate(initialProg.start, initialProg.end) : ''
  const initialEnd = initialProg?.end || ''
  const existingDeadline = dup ? '' : event?.deadline ?? ''
  const initialMode: 'open' | 'mid' | 'end' | 'custom' = !existingDeadline
    ? 'open'
    : initialMid && existingDeadline === initialMid
      ? 'mid'
      : initialEnd && existingDeadline === initialEnd
        ? 'end'
        : 'custom'
  const [deadlineMode, setDeadlineMode] = useState<'open' | 'mid' | 'end' | 'custom'>(initialMode)
  const existingFunding = event
    ? st.org.eventFunding?.[event.id] ??
      (event.fundingTarget ? { target: event.fundingTarget, tracking: event.fundingTracking || 'pledged_and_received', note: event.fundingNote || '' } : undefined)
    : undefined
  const [f, setF] = useState({
    programmeId: defaultProgId,
    name: dup ? `${event!.name} (copy)` : event?.name ?? '',
    date: dup ? addDays(event!.date, 2) : event?.date ?? '',
    time: event?.time ?? '7:05 PM',
    venue: event?.venue ?? 'Main courtyard',
    expected: String(event?.expected ?? ''),
    publish: dup ? false : event?.status === 'published',
    deadline: dup ? '' : event?.deadline ?? '',
    contact: event?.contact ?? defaultContact,
    notes: event?.notes ?? '',
    flyerUrl: dup ? (event?.flyerUrl || '') : event?.flyerUrl ?? '',
    fundingTarget: existingFunding?.target ? String(existingFunding.target) : '',
    fundingTracking: (existingFunding?.tracking || 'pledged_and_received') as FundingTrackingMode,
    fundingNote: existingFunding?.note || '',
    copyReq: true,
    copyRoles: true,
  })
  const [bank, setBank] = useState({ bank: st.org.bank.bank || '', name: st.org.bank.name || '', number: st.org.bank.number || '' })
  const [pendingFlyer, setPendingFlyer] = useState<File | null>(null)
  const [uploadingFlyer, setUploadingFlyer] = useState(false)
  const [err, setErr] = useState<Record<string, string>>({})
  const [confirmDate, setConfirmDate] = useState(false)
  const pledgeCount = mode === 'edit' && event ? st.contributions.filter((c) => c.eventId === event.id && c.status !== 'withdrawn').length : 0
  const dateChanged = mode === 'edit' && event && f.date !== event.date
  const selectedProg = st.programmes.find((p) => p.id === (f.programmeId || defaultProgId)) ?? st.programmes[0]
  const midVal = selectedProg ? midDate(selectedProg.start, selectedProg.end) : ''
  const endVal = selectedProg?.end || ''
  const save = () => {
    const n: Record<string, string> = {}
    if (!selectedProg && mode !== 'edit') n.programme = 'Create a Ramadan programme first before adding events'
    if (!f.name.trim()) n.name = 'Give the event a name, e.g. Iftar · Day 14'
    if (!f.date) n.date = 'Choose the date of the iftar'
    if (!(Number(f.expected) > 0)) n.expected = 'Enter an estimate of how many people to expect'
    if (f.fundingTarget.trim() && !(Number(f.fundingTarget) > 0)) n.fundingTarget = 'Enter an amount greater than zero, or leave blank'
    if (deadlineMode === 'custom' && !f.deadline) n.deadline = 'Choose a custom deadline date or select another option'
    setErr(n)
    if (Object.keys(n).length) return
    if (dateChanged && pledgeCount > 0 && !confirmDate) return setConfirmDate(true)
    doSave()
  }
  const doSave = () => {
    const resolvedDeadline = deadlineMode === 'open' ? '' : deadlineMode === 'mid' ? midVal : deadlineMode === 'end' ? endVal : f.deadline
    const bankChanged =
      bank.bank.trim() !== (st.org.bank.bank || '').trim() ||
      bank.name.trim() !== (st.org.bank.name || '').trim() ||
      bank.number.trim() !== (st.org.bank.number || '').trim()
    if (bankChanged && (bank.bank.trim() || bank.name.trim() || bank.number.trim())) {
      const resetVerify = st.org.verification === 'verified' && bank.number.trim() !== (st.org.bank.number || '').trim()
      st.updateOrg({
        bank: { bank: bank.bank.trim(), name: bank.name.trim(), number: bank.number.trim() },
        ...(resetVerify ? { verification: 'in_review' as const } : {}),
      })
    }
    const base = {
      name: f.name.trim(),
      date: f.date,
      time: f.time.trim(),
      venue: f.venue.trim(),
      expected: Number(f.expected),
      deadline: resolvedDeadline,
      contact: f.contact.trim(),
      notes: f.notes,
      flyerUrl: f.flyerUrl,
      fundingTarget: f.fundingTarget.trim() ? Number(f.fundingTarget) : 0,
      fundingTracking: f.fundingTracking,
      fundingNote: f.fundingNote.trim(),
      status: (f.publish ? 'published' : 'draft') as IftarEvent['status'],
    }
    if (mode === 'edit' && event) { const a = st.updateEvent(event.id, base); toast(a ? `Event updated. ${a} pledges flagged for review.` : 'Event updated'); onDone(event.id) }
    else {
      const startRef = selectedProg?.start || f.date
      const day = Math.max(1, Math.round((new Date(f.date + 'T12:00:00Z').getTime() - new Date(startRef + 'T12:00:00Z').getTime()) / 864e5) + 1)
      const id = st.addEvent({ ...base, programmeId: selectedProg!.id, day, pattern: 'custom' }, dup && (f.copyReq || f.copyRoles) ? event!.id : undefined, dup && f.copyRoles, f.copyReq)
      toast(dup ? 'Event duplicated' : 'Event created'); onDone(id)
    }
  }
  if (mode !== 'edit' && st.programmes.length === 0) {
    return (
      <Alert tone="warn" title="Create a programme first" action={<Button size="sm" to="/app/programmes/new">New programme</Button>}>
        Every iftar event belongs to a Ramadan programme. Create your first programme to schedule events.
      </Alert>
    )
  }
  return (
    <form onSubmit={(e) => { e.preventDefault(); save() }} className="space-y-5" noValidate>
      {st.programmes.length > 1 && mode !== 'edit' && (
        <Field label="Programme" required error={err.programme}>
          <Select value={f.programmeId || defaultProgId} onChange={(e) => setF((prev) => ({ ...prev, programmeId: e.target.value }))}>
            {st.programmes.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </Select>
        </Field>
      )}
      <Field label="Event name" required error={err.name}><Input value={f.name} invalid={!!err.name} placeholder="e.g. Iftar · Day 14" onChange={(e) => setF((prev) => ({ ...prev, name: e.target.value }))} /></Field>
      <div className="grid sm:grid-cols-3 gap-4">
        <Field label="Date" required error={err.date}><Input type="date" value={f.date} invalid={!!err.date} onChange={(e) => setF((prev) => ({ ...prev, date: e.target.value }))} /></Field>
        <Field label="Serving time" required hint={`${st.org.timezone || 'Africa/Lagos'} time`}><Input value={f.time} placeholder="e.g. 7:05 PM" onChange={(e) => setF((prev) => ({ ...prev, time: e.target.value }))} /></Field>
        <Field label="Expected guests" required error={err.expected} hint="An estimate is fine."><Input type="number" min={1} inputMode="numeric" value={f.expected} invalid={!!err.expected} placeholder="e.g. 300" onChange={(e) => setF((prev) => ({ ...prev, expected: e.target.value }))} /></Field>
      </div>
      <div className="grid sm:grid-cols-2 gap-4">
        <Field label="Venue" required hint="Shown publicly only if the event is public."><Input value={f.venue} placeholder="e.g. Main courtyard" onChange={(e) => setF((prev) => ({ ...prev, venue: e.target.value }))} /></Field>
        <Field label="Contribution deadline" hideOptional error={err.deadline} hint="Leave open until Ramadan ends, pick mid/end of Ramadan, or set a custom date.">
          <Select
            value={deadlineMode}
            onChange={(e) => {
              const next = e.target.value as 'open' | 'mid' | 'end' | 'custom'
              setDeadlineMode(next)
              setErr((prev) => ({ ...prev, deadline: '' }))
            }}
          >
            <option value="open">Open until end of Ramadan (no cutoff)</option>
            <option value="mid">Middle of Ramadan{midVal ? ` (${fmtDate(midVal)})` : ''}</option>
            <option value="end">End of Ramadan{endVal ? ` (${fmtDate(endVal)})` : ''}</option>
            <option value="custom">Custom deadline date</option>
          </Select>
          {deadlineMode === 'custom' && (
            <Input
              type="date"
              className="mt-2"
              value={f.deadline}
              invalid={!!err.deadline}
              onChange={(e) => setF((prev) => ({ ...prev, deadline: e.target.value }))}
            />
          )}
        </Field>
      </div>
      <Field label="Organiser contact on the public page" required hint="The official person or number contributors should call."><Input value={f.contact} placeholder="e.g. Coordinator name · +234 80x xxx xxxx" onChange={(e) => setF((prev) => ({ ...prev, contact: e.target.value }))} /></Field>
      <div className="rounded-lg border border-sand-200 bg-ivory-50 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-sm font-semibold text-ink">Receiving bank account details</p>
            <p className="text-xs text-muted">Shown on the public page for monetary donations. Saved to your organisation profile.</p>
          </div>
          {bank.name.trim() && (() => {
            const match = checkAccountNameMatch(st.org.name, bank.name)
            return match.status === 'match' ? (
              <span className="text-xs font-medium text-pine-700 inline-flex items-center gap-1"><Check size={14} />{match.organiserMessage}</span>
            ) : (
              <span className="text-xs text-muted">{match.organiserMessage}</span>
            )
          })()}
        </div>
        <div className="grid sm:grid-cols-3 gap-3">
          <Field label="Bank name" hideOptional><Input value={bank.bank} placeholder="e.g. Zenith Bank" onChange={(e) => setBank((prev) => ({ ...prev, bank: e.target.value }))} /></Field>
          <Field label="Account number" hideOptional><Input value={bank.number} placeholder="10-digit account no." onChange={(e) => setBank((prev) => ({ ...prev, number: e.target.value }))} /></Field>
          <Field label="Account name" hideOptional><Input value={bank.name} placeholder="Organisation account name" onChange={(e) => setBank((prev) => ({ ...prev, name: e.target.value }))} /></Field>
        </div>
      </div>
      <div className="rounded-lg border border-sand-200 bg-ivory-50 p-4 space-y-3">
        <div>
          <p className="text-sm font-semibold text-ink">Monetary donation goal &amp; tracking</p>
          <p className="text-xs text-muted">Optional. Set an amount needed so donors see a live progress bar when reporting transfers or pledges.</p>
        </div>
        <div className="grid sm:grid-cols-2 gap-3">
          <Field label={`Amount needed (${st.org.currency || 'NGN'})`} hideOptional error={err.fundingTarget} hint="Leave blank if tracking food items only.">
            <Input type="number" min={1} inputMode="numeric" value={f.fundingTarget} invalid={!!err.fundingTarget} placeholder="e.g. 500000" onChange={(e) => setF((prev) => ({ ...prev, fundingTarget: e.target.value }))} />
          </Field>
          <Field label="How should the public progress bar update?" hideOptional>
            <Select value={f.fundingTracking} onChange={(e) => setF((prev) => ({ ...prev, fundingTracking: e.target.value as FundingTrackingMode }))}>
              <option value="pledged_and_received">Show donor pledges + confirmed received (Recommended)</option>
              <option value="received_only">Count confirmed received only on the bar</option>
            </Select>
          </Field>
        </div>
        <Field label="What the funds cover" hideOptional hint="Shown on the public page under the funding progress bar.">
          <Input value={f.fundingNote} placeholder="e.g. Cooking gas, meat and catering for 300 guests" onChange={(e) => setF((prev) => ({ ...prev, fundingNote: e.target.value }))} />
        </Field>
        <p className="text-xs text-muted">
          Donors pay your official bank account directly and enter their amount on the public page—updating progress immediately while waiting for your confirmation in <b>Financial records</b>.
        </p>
      </div>
      <Field label="Donation flyer (optional)" hideOptional hint="Upload an official event or appeal flyer and crop it to fit your Explore card (PNG, JPG or WebP up to 2 MB).">
        <div className="space-y-2.5">
          {f.flyerUrl && (
            <div className="rounded-xl border border-sand-200 bg-ivory-50 p-1.5 max-w-xs">
              <div className="aspect-[16/7] w-full overflow-hidden rounded-lg bg-pine-900">
                <img src={f.flyerUrl} alt="Event donation flyer" className="w-full h-full object-cover block" />
              </div>
              <p className="text-[11px] text-muted mt-1">Explore card header preview</p>
            </div>
          )}
          <div className="flex flex-wrap items-center gap-2">
            <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white border border-sand-300 text-xs font-semibold text-ink hover:bg-ivory-50 cursor-pointer">
              <Upload size={14} />
              {f.flyerUrl ? 'Replace & crop flyer' : 'Upload flyer'}
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="sr-only"
                onChange={(e: ChangeEvent<HTMLInputElement>) => {
                  const file = e.target.files?.[0]
                  e.target.value = ''
                  if (!file) return
                  setPendingFlyer(file)
                }}
              />
            </label>
            {f.flyerUrl && (
              <Button type="button" variant="ghost" size="sm" onClick={() => setF((prev) => ({ ...prev, flyerUrl: '' }))}>
                Remove flyer
              </Button>
            )}
          </div>
        </div>
      </Field>
      <FlyerCropModal
        file={pendingFlyer}
        busy={uploadingFlyer}
        onCancel={() => { if (!uploadingFlyer) setPendingFlyer(null) }}
        onConfirm={async (croppedFile) => {
          setUploadingFlyer(true)
          try {
            const url = await uploadOrgAsset(croppedFile, 'event-flyer', st.orgId)
            setF((prev) => ({ ...prev, flyerUrl: url }))
            setPendingFlyer(null)
            toast('Cropped flyer attached')
          } catch (ex) {
            toast(ex instanceof Error ? ex.message : 'Invalid flyer image', 'error')
          } finally {
            setUploadingFlyer(false)
          }
        }}
      />
      <Field label="Notes" hideOptional hint="Internal notes are never shown publicly."><Textarea value={f.notes} placeholder="Optional internal planning notes for the committee" onChange={(e) => setF((prev) => ({ ...prev, notes: e.target.value }))} /></Field>
      <Toggle checked={f.publish} onChange={(v) => setF((prev) => ({ ...prev, publish: v }))} label="Make this event public" desc="Publishes a shareable page. You can switch it back to private at any time." />
      {dup && (
        <div className="rounded-md bg-ivory-50 border border-sand-200 p-4 space-y-2.5"><p className="text-sm font-semibold">Copy from “{event!.name}”</p>
          <Checkbox checked={f.copyReq} onChange={(v) => setF((prev) => ({ ...prev, copyReq: v }))} label="Food and supply requirements (pledges are never copied)" />
          <Checkbox checked={f.copyRoles} onChange={(v) => setF((prev) => ({ ...prev, copyRoles: v }))} label="Volunteer roles and headcounts" /></div>
      )}
      {dateChanged && pledgeCount > 0 && <Alert tone="warn" title="Changing the date affects existing pledges">{pledgeCount} pledges will stay as they are and be flagged for review so you can tell contributors about the new date.</Alert>}
      <div className="border-t border-sand-200/80 pt-5 mt-2 flex flex-wrap justify-end gap-3"><Button type="button" variant="secondary" onClick={onCancel}>Cancel</Button><Button type="submit">{mode === 'edit' ? 'Save changes' : dup ? 'Create duplicate' : 'Create event'}</Button></div>
      <ConfirmDialog danger={false} open={confirmDate} onClose={() => setConfirmDate(false)} title="Move this event?" confirmLabel="Move event and flag pledges" onConfirm={() => { setConfirmDate(false); doSave() }}>
        <p>{pledgeCount} contributors have pledged for the original date. Their pledges are not changed, but each will be flagged so you can confirm the new date with them.</p></ConfirmDialog>
    </form>
  )
}
export function NewEvent() {
  return (
    <div className="max-w-3xl">
      <PageHeader back={{ to: '/app/events', label: 'Events' }} title="New iftar event" desc="Add an event to your active Ramadan programme. To schedule multiple nights at once, use the programme builder." />
      <Card><EventForm mode="create" onDone={(id) => navigate(`/app/events/${id}`)} onCancel={() => navigate('/app/events')} /></Card>
    </div>
  )
}

/* ---------- List ---------- */
export function EventsPage() {
  const st = useStore()
  const [view, setView] = useState<'list' | 'calendar'>('list'); const [filter, setFilter] = useState('upcoming'); const [q, setQ] = useState('')
  const loading = useLoading(450)
  const rows = useMemo(() => st.events.filter((e) => (filter === 'all' || (filter === 'upcoming' ? e.status !== 'completed' : e.status === filter)) && e.name.toLowerCase().includes(q.toLowerCase())), [st.events, filter, q])
  const activeProg = st.programmes.find((p) => p.status === 'active') ?? st.programmes[0]
  const calInitial = (rows[0]?.date || activeProg?.start || todayIso(st.org.timezone)).slice(0, 7)
  return (
    <div>
      <PageHeader title="Events" desc="Open an event to manage requirements, volunteers and logistics." actions={<Button to="/app/events/new"><Plus size={16} />New event</Button>} />
      <div className="flex flex-wrap items-center gap-3 mb-5">
        <Segmented value={view} onChange={setView} options={[{ value: 'list', label: 'List' }, { value: 'calendar', label: 'Calendar' }]} />
        <Segmented value={filter} onChange={setFilter} options={[{ value: 'upcoming', label: 'Upcoming' }, { value: 'draft', label: 'Drafts' }, { value: 'completed', label: 'Completed' }, { value: 'all', label: 'All' }]} />
        {view === 'list' && <SearchInput value={q} onChange={setQ} placeholder="Search events" />}
      </div>
      {loading ? <div className="space-y-3">{[1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-20" />)}</div> : view === 'calendar' ? <CalendarView events={rows} initial={calInitial} programmeStart={activeProg?.start} /> : rows.length === 0 ? (
        <Card><EmptyState icon={<CalendarDays size={22} />} title="No events match" desc="Change the filter, or create a new iftar event for this programme." action={<Button to="/app/events/new">New event</Button>} /></Card>
      ) : (
        <Card pad={false}><ul className="divide-y divide-sand-200">
          {rows.map((e) => {
            const s = st.eventSummary(e.id), v = st.eventVolunteers(e.id), d = new Date(e.date + 'T12:00:00Z')
            return (
              <li key={e.id}><Link to={`/app/events/${e.id}`} className="grid grid-cols-[56px_1fr] sm:grid-cols-[56px_1.2fr_1.3fr_auto] gap-x-4 gap-y-2 items-center px-4 sm:px-5 py-4 hover:bg-ivory-100">
                <div className="rounded-md bg-pine-50 text-center py-1.5"><p className="text-[11px] font-semibold text-pine-700 uppercase">{d.toLocaleDateString('en-GB', { month: 'short', timeZone: 'UTC' })}</p><p className="font-display text-xl font-semibold leading-none text-pine-900">{d.getUTCDate()}</p></div>
                <div className="min-w-0"><p className="font-semibold truncate">{e.name}</p><p className="text-[13px] text-muted">{fmtDate(e.date, { weekday: 'long' })} · {e.time} · {e.expected} guests</p></div>
                <div className="col-span-2 sm:col-span-1">
                  <div className="flex justify-between text-xs text-muted mb-1"><span>{Math.round(s.covered * 100)}% pledged · {Math.round(s.received * 100)}% received</span><span className="inline-flex items-center gap-1"><Users size={12} />{v.confirmed}/{v.needed}</span></div>
                  <Coverage required={100} pledged={s.covered * 100} received={s.received * 100} />
                </div>
                <div className="hidden sm:block"><StatusBadge status={e.status} label={e.status === 'published' ? 'Public' : e.status === 'draft' ? 'Private draft' : 'Completed'} /></div>
              </Link></li>
            )
          })}
        </ul></Card>
      )}
    </div>
  )
}

/* ---------- Share ---------- */
export function ShareBox({ event }: { event: IftarEvent }) {
  const st = useStore(); const toast = useToast()
  const url = `${typeof window !== 'undefined' ? window.location.origin : 'https://iftarlink.vercel.app'}/e/${event.id}`
  const text = `Assalamu alaikum. ${st.org.name || 'Our organisation'} is serving iftar on ${fmtDate(event.date, { weekday: 'long', day: 'numeric', month: 'long' })}. See what is needed and how you can help (food, supplies or volunteering): ${url}`
  const [msg, setMsg] = useState(text)
  return (
    <div className="space-y-4">
      <Field label="Public link" hideOptional><div className="flex flex-col sm:flex-row gap-2"><Input readOnly value={url} onFocus={(e) => e.target.select()} /><Button variant="secondary" onClick={() => { navigator.clipboard?.writeText(url); toast('Link copied') }}><Copy size={15} />Copy</Button></div></Field>
      <Field label="Message for WhatsApp" hideOptional hint="Prefilled and editable. IftarLink does not send messages automatically."><Textarea rows={4} value={msg} onChange={(e) => setMsg(e.target.value)} /></Field>
      <div className="flex flex-wrap gap-2.5">
        <a target="_blank" rel="noreferrer" href={`https://wa.me/?text=${encodeURIComponent(msg)}`} className="inline-flex items-center gap-2 min-h-10 px-4 py-2 rounded-full bg-[#1f8f4f] text-white text-sm font-semibold hover:bg-[#177a42]"><WhatsAppIcon size={16} />Share on WhatsApp</a>
        <Button variant="secondary" onClick={() => { navigator.clipboard?.writeText(msg); toast('Message copied') }}><Copy size={15} />Copy message</Button>
        <Button variant="secondary" to={`/e/${event.id}?preview=1`}><ExternalLink size={15} />Open public page</Button>
      </div>
    </div>
  )
}

/* ---------- Event detail ---------- */
export function EventDetail({ id }: { id: string }) {
  const st = useStore(); const toast = useToast()
  const e = st.events.find((x) => x.id === id)
  const [tab, setTab] = useState('overview'); const [modal, setModal] = useState<'edit' | 'dup' | null>(null); const [unpub, setUnpub] = useState(false); const [graphicOpen, setGraphicOpen] = useState(false)
  const [logRec, setLogRec] = useState({ open: false, amount: '', method: 'bank' as 'bank' | 'cash', who: '', note: '', err: '' })
  if (!e) return <Card><EmptyState title="Event not found" desc="It may have been removed." action={<Button to="/app/events">Back to events</Button>} /></Card>
  const s = st.eventSummary(e.id), v = st.eventVolunteers(e.id), fund = st.eventFundingSummary(e.id)
  const tasks = st.tasks.filter((t) => t.eventId === e.id)
  const pledgesN = st.contributions.filter((c) => c.eventId === e.id && c.status !== 'withdrawn').length
  const fundEffective = fund.tracking === 'received_only' ? fund.received : fund.pledged
  const fundPct = fund.target > 0 ? Math.min(Math.round((fundEffective / fund.target) * 100), 100) : 0
  return (
    <div>
      <PageHeader back={{ to: '/app/events', label: 'Events' }}
        title={<span className="flex flex-wrap items-center gap-3">{e.name}<StatusBadge status={e.status} label={e.status === 'published' ? 'Public' : e.status === 'draft' ? 'Private draft' : 'Completed'} /></span>}
        desc={`${fmtDate(e.date, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })} · ${e.time} · ${e.venue}`}
        actions={<><Button variant="secondary" onClick={() => setGraphicOpen(true)}><ImageDown size={15} />Update graphic</Button><Button variant="secondary" onClick={() => setModal('dup')}><Copy size={15} />Duplicate</Button><Button variant="secondary" onClick={() => setModal('edit')}><Pencil size={15} />Edit</Button>
          {e.status === 'published' ? <Button variant="secondary" onClick={() => setUnpub(true)}><EyeOff size={15} />Make private</Button> : e.status === 'draft' ? <Button onClick={() => { st.updateEvent(e.id, { status: 'published' }); toast('Event published. Share the link from the Public page tab.') }}><Globe size={15} />Publish</Button> : null}</>} />
      <Tabs value={tab} onChange={setTab} tabs={[{ value: 'overview', label: 'Overview' }, { value: 'requirements', label: 'Requirements', count: s.items.length }, { value: 'pledges', label: 'Pledges & receipts', count: pledgesN }, { value: 'volunteers', label: 'Volunteers' }, { value: 'logistics', label: 'Logistics', count: tasks.length }, { value: 'public', label: 'Public page' }]} />
      {tab === 'overview' && (
        <div className="grid lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-6">
            <div className="grid sm:grid-cols-3 gap-4">
              {[['Items pledged', Math.round(s.covered * 100) + '%', `${s.openItems} items still needed`], ['Items received', Math.round(s.received * 100) + '%', 'of required quantities'], ['Volunteers', `${v.confirmed}/${v.needed}`, `${v.pending} awaiting confirmation`]].map(([l, val, sub]) => (
                <Card key={l} className="p-4!"><p className="text-[13px] font-medium text-muted">{l}</p><p className="font-display text-3xl font-semibold text-pine-900 mt-1">{val}</p><p className="text-[13px] text-muted mt-1">{sub}</p></Card>
              ))}
            </div>
            {(fund.target > 0 || fund.pledged > 0) && (
              <Card>
                <CardHeader
                  title="Monetary donations"
                  desc={fund.note || (fund.tracking === 'received_only' ? 'Tracking confirmed receipts only on the public progress bar.' : 'Showing donor-reported pledges plus confirmed bank/cash receipts.')}
                  action={
                    <div className="flex flex-wrap items-center gap-2">
                      <Button size="sm" onClick={() => setLogRec({ open: true, amount: '', method: 'bank', who: '', note: '', err: '' })}><Plus size={14} />Log amount received</Button>
                      <Button size="sm" variant="ghost" onClick={() => setModal('edit')}>Edit goal</Button>
                      <Button size="sm" variant="secondary" to="/app/contributions">Financial records</Button>
                    </div>
                  }
                />
                {fund.target > 0 ? (
                  <>
                    <div className="flex flex-wrap items-baseline justify-between gap-2 mb-2">
                      <p className="text-sm text-muted">
                        <b className="font-display text-xl text-pine-900">{formatMoney(fundEffective, st.org.currency, st.org.locale)}</b> of {formatMoney(fund.target, st.org.currency, st.org.locale)} ({fundPct}%)
                      </p>
                      {fund.stillNeeded > 0 ? (
                        <span className="text-sm font-semibold text-clay-600 tabular-nums">{formatMoney(fund.stillNeeded, st.org.currency, st.org.locale)} still needed</span>
                      ) : (
                        <Badge tone="green">Target reached</Badge>
                      )}
                    </div>
                    <Coverage
                      required={fund.target}
                      pledged={fund.tracking === 'received_only' ? fund.received : fund.pledged}
                      received={fund.received}
                      height={10}
                    />
                  </>
                ) : null}
                <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-xs text-muted">
                  <span>Confirmed received: <b className="text-pine-800">{formatMoney(fund.received, st.org.currency, st.org.locale)}</b></span>
                  <span>Awaiting confirmation: <b className="text-ink">{formatMoney(fund.expected, st.org.currency, st.org.locale)}</b></span>
                  <span>{fund.count} {fund.count === 1 ? 'entry' : 'entries'}</span>
                </div>
              </Card>
            )}
            <Card><CardHeader title="Still needed" desc="Items with a gap between required and pledged." action={<Button size="sm" variant="ghost" onClick={() => setTab('requirements')}>All requirements</Button>} />
              {s.items.length === 0 ? (
                <p className="text-sm text-muted">No food or supply requirements added yet. Open Requirements to list what is needed.</p>
              ) : s.items.filter((i) => i.st.stillNeeded > 0).length === 0 ? (
                <p className="text-sm text-pine-700 font-semibold">Everything is covered by pledges.</p>
              ) : (
                <ul className="space-y-3">{s.items.filter((i) => i.st.stillNeeded > 0).map(({ r, st: x }) => (
                  <li key={r.id}><div className="flex justify-between text-sm mb-1.5"><span className="font-semibold">{r.item}</span><span className="text-clay-600 font-semibold tabular-nums">{fmt(x.stillNeeded)} {r.unit} needed</span></div><Coverage required={r.required} pledged={x.pledged} received={x.received} /></li>
                ))}</ul>)}
            </Card>
          </div>
          <Card className="h-fit"><CardHeader title="Event details" />
            <dl className="space-y-3.5 text-sm">
              {[[Clock, 'Serving time', e.time], [MapPin, 'Venue', e.venue], [Users, 'Expected guests', String(e.expected)], [CalendarDays, 'Contribution deadline', e.deadline ? fmtDate(e.deadline) : 'Open until end of Ramadan'], [Link2, 'Organiser contact', e.contact]].map(([Ic, k, val]) => {
                const I = Ic as typeof Clock
                return <div key={k as string} className="flex gap-3"><I size={16} className="text-pine-700 mt-0.5 shrink-0" /><div><dt className="text-xs text-muted">{k as string}</dt><dd className="font-medium">{val as string}</dd></div></div>
              })}
            </dl>
            {e.notes && <p className="mt-4 text-sm bg-ivory-100 rounded-md p-3"><b>Internal note:</b> {e.notes}</p>}
            {(e.flyerUrl || st.org.flyerUrl) && (
              <div className="mt-4 pt-4 border-t border-sand-200">
                <p className="text-xs font-semibold text-muted mb-2">Donation flyer</p>
                <img src={e.flyerUrl || st.org.flyerUrl} alt={`${e.name} flyer`} className="max-h-52 w-full object-contain rounded-md border border-sand-200 bg-ivory-50" />
              </div>
            )}
          </Card>
        </div>
      )}
      {tab === 'requirements' && <RequirementsPanel eventId={e.id} />}
      {tab === 'pledges' && <ContributionsTable eventId={e.id} />}
      {tab === 'volunteers' && <EventRoles eventId={e.id} />}
      {tab === 'logistics' && <TaskList eventId={e.id} />}
      {tab === 'public' && (
        <div className="grid lg:grid-cols-2 gap-6">
          <Card><CardHeader title="Share this event" desc={e.status === 'published' ? 'Anyone with the link can see this page.' : 'This event is private. Publish it to enable the link.'} />
            {e.status === 'published' ? <ShareBox event={e} /> : <EmptyState icon={<EyeOff size={22} />} title="Not public yet" desc="Review the requirements, then publish when you are ready." action={e.status === 'draft' ? <Button onClick={() => { st.updateEvent(e.id, { status: 'published' }); toast('Event published') }}>Publish event</Button> : undefined} />}
          </Card>
          <Card><CardHeader title="What the public sees" />
            <ul className="text-sm space-y-2.5">
              {['Organisation name, location and official contacts', 'Date, time, venue and deadline', 'Items needed, with outstanding quantities and overall progress', 'Monetary donation goal and live progress bar (when set)', 'Volunteer roles that still need people', 'Safety guidance on verifying payment details'].map((t) => <li key={t} className="flex gap-2"><Badge tone="green">Public</Badge>{t}</li>)}
              {['Names, phone numbers or amounts of contributors', 'Volunteer contact lists', 'Internal notes and financial records'].map((t) => <li key={t} className="flex gap-2"><Badge>Never shown</Badge>{t}</li>)}
            </ul>
            <div className="mt-5 flex flex-wrap gap-2.5">
              <Button variant="secondary" to={`/e/${e.id}?preview=1`}><ExternalLink size={15} />Preview public page</Button>
              <Button variant="secondary" onClick={() => setGraphicOpen(true)}><ImageDown size={15} />Update graphic</Button>
            </div>
          </Card>
        </div>
      )}
      <Modal open={modal === 'edit'} onClose={() => setModal(null)} wide title="Edit event" desc={e.name}><EventForm mode="edit" event={e} onDone={() => setModal(null)} onCancel={() => setModal(null)} /></Modal>
      <Modal open={modal === 'dup'} onClose={() => setModal(null)} wide title="Duplicate event" desc="Create a new event based on this one."><EventForm mode="duplicate" event={e} onDone={(nid) => { setModal(null); navigate(`/app/events/${nid}`) }} onCancel={() => setModal(null)} /></Modal>
      <ConfirmDialog open={unpub} onClose={() => setUnpub(false)} title="Make this event private?" confirmLabel="Make private" onConfirm={() => { st.updateEvent(e.id, { status: 'draft' }); toast('Event is now private') }}>
        <p>The public link will stop working, including links already shared on WhatsApp. Existing pledges and volunteers are kept.</p></ConfirmDialog>
      <Modal
        open={logRec.open}
        onClose={() => setLogRec((prev) => ({ ...prev, open: false }))}
        title="Log amount received"
        desc={`Record money realised for ${e.name} so the progress bar moves forward immediately.`}
        footer={
          <>
            <Button variant="secondary" onClick={() => setLogRec((prev) => ({ ...prev, open: false }))}>Cancel</Button>
            <Button
              onClick={() => {
                const amt = Number(logRec.amount)
                if (!(amt > 0)) return setLogRec((prev) => ({ ...prev, err: 'Enter an amount greater than zero' }))
                st.addFinancial({
                  date: todayIso(st.org.timezone),
                  amount: amt,
                  method: logRec.method,
                  status: 'received',
                  eventId: e.id,
                  who: logRec.who.trim() || 'Anonymous contributor',
                  ref: '',
                  note: logRec.note.trim() || `Realised for ${e.name}`,
                  source: 'organiser',
                })
                toast(`Recorded ${formatMoney(amt, st.org.currency, st.org.locale)} as received`)
                setLogRec((prev) => ({ ...prev, open: false, err: '' }))
              }}
            >
              Add to received
            </Button>
          </>
        }
      >
        <Field label={`Amount received (${st.org.currency || 'NGN'})`} required error={logRec.err}>
          <Input
            type="number"
            min={1}
            inputMode="numeric"
            value={logRec.amount}
            invalid={!!logRec.err}
            placeholder="e.g. 2000"
            onChange={(ev) => setLogRec((prev) => ({ ...prev, amount: ev.target.value, err: '' }))}
          />
        </Field>
        <div className="grid sm:grid-cols-2 gap-4">
          <Field label="Method">
            <Select value={logRec.method} onChange={(ev) => setLogRec((prev) => ({ ...prev, method: ev.target.value as 'bank' | 'cash' }))}>
              <option value="bank">Bank transfer</option>
              <option value="cash">Cash</option>
            </Select>
          </Field>
          <Field label="Contributor name" hideOptional>
            <Input value={logRec.who} placeholder="Leave blank for anonymous" onChange={(ev) => setLogRec((prev) => ({ ...prev, who: ev.target.value }))} />
          </Field>
        </div>
        <Field label="Note" hideOptional>
          <Input value={logRec.note} placeholder="Optional receipt note" onChange={(ev) => setLogRec((prev) => ({ ...prev, note: ev.target.value }))} />
        </Field>
      </Modal>
      <UpdateGraphicModal open={graphicOpen} onClose={() => setGraphicOpen(false)} initialScope={e.id} />
    </div>
  )
}
