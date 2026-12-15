import { useMemo, useState } from 'react'
import { CalendarDays, ChevronDown, Globe, Link2, MoreHorizontal, Phone, Plus, UserPlus, Clock, MapPin } from 'lucide-react'
import { Alert, Avatar, Badge, Button, Card, CardHeader, ConfirmDialog, Coverage, EmptyState, Field, Input, Menu, Modal, PageHeader, SearchInput, Select, Skeleton, Stat, StatusBadge, Table, Tabs, Textarea, cn, useLoading, useToast } from '../components/ui'
import { useStore } from '../lib/store'
import { fmtDate, type VRole } from '../lib/data'

const ROLE_PRESETS = [
  { name: 'Kitchen assistance', desc: 'Peel, chop, cook and portion under the head cook.', shift: '2:00 – 6:30 PM', location: 'Kitchen' },
  { name: 'Serving', desc: 'Serve dates, water and meals at the tables.', shift: '6:15 – 8:00 PM', location: 'Main courtyard' },
  { name: 'Crowd & parking', desc: 'Guide guests, manage the gate and parking area.', shift: '5:45 – 8:00 PM', location: 'Main gate & courtyard' },
  { name: 'Set-up & clean-up', desc: 'Lay mats and tables before; clear and wash after.', shift: '5:00 – 9:00 PM', location: 'Main courtyard' },
  { name: 'Registration & general support', desc: 'Welcome guests, answer questions, support organisers.', shift: '6:00 – 8:00 PM', location: 'Main courtyard' },
]

function AddRoleModal({ eventId, onClose }: { eventId: string; onClose: () => void }) {
  const st = useStore(); const toast = useToast()
  const [f, setF] = useState({ eventId, name: '', desc: '', shift: '6:00 – 8:00 PM', needed: '', location: 'Main courtyard' })
  const [err, setErr] = useState<Record<string, string>>({})
  const pickPreset = (p: (typeof ROLE_PRESETS)[number]) => {
    setF((cur) => ({
      ...cur,
      name: p.name,
      desc: cur.desc.trim() ? cur.desc : p.desc,
      shift: p.shift,
      location: cur.location === 'Main courtyard' || !cur.location.trim() ? p.location : cur.location,
    }))
    setErr((e) => ({ ...e, name: '' }))
  }
  const submit = () => {
    const n: Record<string, string> = {}
    if (!f.name.trim()) n.name = 'Name the role, e.g. Serving'
    if (!f.shift.trim()) n.shift = 'Enter the shift time'
    if (!(Number(f.needed) > 0)) n.needed = 'How many people do you need?'
    setErr(n)
    if (Object.keys(n).length) return
    st.addVRole({ ...f, needed: Number(f.needed) }); toast('Role published for sign-up'); onClose()
  }
  const chosenEvent = st.events.find((e) => e.id === f.eventId)
  return (
    <Modal open onClose={onClose} wide title="Add volunteer role" desc="Published roles appear on the event’s public page for open sign-up."
      footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button onClick={submit}><Plus size={15} />Publish role</Button></>}>
      <div className="grid sm:grid-cols-2 gap-4">
        <Field label="Event" required>
          <Select value={f.eventId} onChange={(e) => setF({ ...f, eventId: e.target.value })}>
            {st.events.filter((e) => e.status !== 'completed').map((e) => <option key={e.id} value={e.id}>{e.name} · {fmtDate(e.date)}</option>)}
          </Select>
        </Field>
        <Field label="Role name" required error={err.name}>
          <Input value={f.name} invalid={!!err.name} placeholder="e.g. Serving" onChange={(e) => { setF({ ...f, name: e.target.value }); setErr((x) => ({ ...x, name: '' })) }} />
        </Field>
      </div>
      <div className="-mt-1">
        <p className="text-xs font-medium text-muted mb-1.5">Quick presets</p>
        <div className="flex flex-wrap gap-1.5">
          {ROLE_PRESETS.map((p) => {
            const active = f.name === p.name
            return (
              <button key={p.name} type="button" onClick={() => pickPreset(p)}
                className={cn('px-2.5 py-1 rounded-full text-xs font-semibold border transition', active ? 'bg-pine-900 text-white border-pine-900' : 'bg-ivory-100 text-ink border-sand-200 hover:border-pine-500 hover:bg-pine-50')}>
                {p.name}
              </button>
            )
          })}
        </div>
      </div>
      <Field label="Role description" hint="Shown to volunteers signing up.">
        <Textarea rows={3} value={f.desc} placeholder="e.g. Serve dates, water and meals at the tables" onChange={(e) => setF({ ...f, desc: e.target.value })} />
      </Field>
      <div className="grid sm:grid-cols-3 gap-4">
        <Field label="Shift time" required error={err.shift}>
          <Input value={f.shift} invalid={!!err.shift} placeholder="e.g. 6:15 – 8:00 PM" onChange={(e) => { setF({ ...f, shift: e.target.value }); setErr((x) => ({ ...x, shift: '' })) }} />
        </Field>
        <Field label="People needed" required error={err.needed}>
          <Input type="number" min={1} inputMode="numeric" value={f.needed} invalid={!!err.needed} placeholder="e.g. 10" onChange={(e) => { setF({ ...f, needed: e.target.value }); setErr((x) => ({ ...x, needed: '' })) }} />
        </Field>
        <Field label="Location" hideOptional>
          <Input value={f.location} placeholder="e.g. Main courtyard" onChange={(e) => setF({ ...f, location: e.target.value })} />
        </Field>
      </div>
      {chosenEvent && (
        <div className="rounded-lg bg-pine-50 border border-pine-100 px-3.5 py-2.5 text-xs text-pine-800 flex items-center gap-2">
          <Globe size={14} className="shrink-0 text-pine-700" />
          <span>
            Will publish to <b>{chosenEvent.name}</b> ({chosenEvent.status === 'published' ? 'visible on the public event page immediately' : 'will appear once the event is published'}).
          </span>
        </div>
      )}
    </Modal>
  )
}

function AssignModal({ role, onClose }: { role: VRole; onClose: () => void }) {
  const st = useStore(); const toast = useToast()
  const [q, setQ] = useState('')
  const already = new Set(st.signups.filter((s) => s.roleId === role.id && s.status !== 'cancelled' && s.status !== 'declined').map((s) => s.volunteerId))
  const list = st.volunteers.filter((v) => !already.has(v.id) && v.name.toLowerCase().includes(q.toLowerCase()))
  return (
    <Modal open onClose={onClose} title={`Assign to ${role.name}`} desc={`${st.eventName(role.eventId)} · ${role.shift}`} footer={<Button variant="secondary" onClick={onClose}>Done</Button>}>
      <SearchInput value={q} onChange={setQ} placeholder="Search volunteers" className="w-full!" />
      <ul className="divide-y divide-sand-200 border border-sand-200 rounded-md max-h-72 overflow-y-auto no-scrollbar">
        {list.slice(0, 20).map((v) => (
          <li key={v.id} className="flex items-center gap-3 p-3"><Avatar name={v.name} size={32} /><div className="flex-1 min-w-0"><p className="text-sm font-semibold">{v.name}</p><p className="text-xs text-muted truncate">{v.availability.join(', ')}</p></div>
            <Button size="sm" variant="secondary" onClick={() => { st.assignVolunteer(v.id, role.id); toast(`${v.name} assigned and confirmed`); onClose() }}>Assign</Button></li>
        ))}
        {list.length === 0 && <li className="p-4 text-sm text-muted">No available volunteers match.</li>}
      </ul>
    </Modal>
  )
}

function RoleCard({ role, defaultOpen }: { role: VRole; defaultOpen?: boolean }) {
  const st = useStore(); const toast = useToast()
  const [open, setOpen] = useState(!!defaultOpen); const [assign, setAssign] = useState(false); const [dec, setDec] = useState<string | null>(null)
  const f = st.roleFill(role.id)
  const sg = st.signups.filter((s) => s.roleId === role.id)
  return (
    <Card className="p-0!">
      <button type="button" className="w-full text-left p-4 grid sm:grid-cols-[1.2fr_1fr_auto] gap-x-6 gap-y-2 items-center hover:bg-ivory-50/70 transition-colors rounded-lg" onClick={() => setOpen(!open)} aria-expanded={open}>
        <div><p className="font-semibold">{role.name}</p><p className="text-[13px] text-muted flex flex-wrap gap-x-3 mt-0.5"><span className="inline-flex items-center gap-1"><Clock size={12} />{role.shift}</span><span className="inline-flex items-center gap-1"><MapPin size={12} />{role.location}</span></p></div>
        <div><div className="flex justify-between text-xs text-muted mb-1"><span>{f.confirmed}/{f.needed} confirmed{f.pending > 0 && ` · ${f.pending} awaiting`}</span></div><Coverage required={f.needed} pledged={f.confirmed + f.pending} received={f.confirmed} /></div>
        <div className="flex items-center justify-between sm:justify-end gap-2">
          {f.gap > 0 ? <Badge tone={f.gap > f.needed / 2 ? 'red' : 'gold'}>{f.gap} more needed</Badge> : <Badge tone="green">Fully covered</Badge>}
          <ChevronDown size={16} className={cn('text-muted transition-transform duration-200 shrink-0', open && 'rotate-180')} />
        </div>
      </button>
      {open && (
        <div className="border-t border-sand-200 p-4 space-y-3 bg-ivory-50 rounded-b-lg">
          <p className="text-sm text-muted">{role.desc}</p>
          {sg.length === 0 ? <p className="text-sm text-muted">No one has signed up yet.</p> : (
            <ul className="divide-y divide-sand-200 bg-white border border-sand-200 rounded-lg">
              {sg.map((s) => {
                const v = st.volunteers.find((x) => x.id === s.volunteerId)
                if (!v) return null
                return (
                  <li key={s.id} className="flex items-center gap-3 p-2.5 pr-3 flex-wrap">
                    <Avatar name={v.name} size={30} /><div className="flex-1 min-w-32"><p className="text-sm font-semibold">{v.name}</p><p className="text-xs text-muted">{v.phone}</p></div>
                    <StatusBadge status={s.status} />
                    <Menu items={[{ label: 'Confirm', onClick: () => { st.setSignup(s.id, 'confirmed'); toast('Volunteer confirmed') } }, { label: 'Mark attended', onClick: () => { st.setSignup(s.id, 'attended'); toast('Marked as attended') } }, { label: 'Waitlist', onClick: () => st.setSignup(s.id, 'waitlisted') }, 'sep', { label: 'Decline', danger: true, onClick: () => setDec(s.id) }]} trigger={<span aria-label="Actions" className="p-1.5 block rounded-md hover:bg-ivory-200"><MoreHorizontal size={17} /></span>} />
                  </li>
                )
              })}
            </ul>
          )}
          <Button size="sm" variant="secondary" onClick={() => setAssign(true)}><UserPlus size={15} />Assign someone</Button>
        </div>
      )}
      {assign && <AssignModal role={role} onClose={() => setAssign(false)} />}
      <ConfirmDialog open={!!dec} onClose={() => setDec(null)} title="Decline this volunteer?" confirmLabel="Decline sign-up" onConfirm={() => { st.setSignup(dec!, 'declined'); toast('Sign-up declined') }}>
        <p>They will no longer count towards this role. Please let them know through the contact method they gave, with thanks for offering.</p></ConfirmDialog>
    </Card>
  )
}

export function EventRoles({ eventId, hideAdd }: { eventId: string; hideAdd?: boolean }) {
  const st = useStore(); const [add, setAdd] = useState(false)
  const roles = st.vroles.filter((r) => r.eventId === eventId)
  return (
    <div className="space-y-3">
      {!hideAdd && (
        <div className="flex justify-end items-center"><Button size="sm" onClick={() => setAdd(true)}><Plus size={15} />Add role</Button></div>
      )}
      {roles.length === 0 ? <Card><EmptyState title="No volunteer roles yet" desc="Publish roles like serving or kitchen help so people can sign up from the public page." action={<Button onClick={() => setAdd(true)}>Add a role</Button>} /></Card> : roles.map((r) => <RoleCard key={r.id} role={r} />)}
      {add && <AddRoleModal eventId={eventId} onClose={() => setAdd(false)} />}
    </div>
  )
}

function AddVolunteer({ onClose }: { onClose: () => void }) {
  const st = useStore(); const toast = useToast()
  const [f, setF] = useState({ name: '', phone: '', email: '', area: '', av: 'Any evening' }); const [err, setErr] = useState<Record<string, string>>({})
  const submit = () => {
    const n: Record<string, string> = {}
    if (!f.name.trim()) n.name = 'Enter their name'
    if (!f.phone.trim() && !f.email.trim()) n.phone = 'Add a phone number or an email so you can reach them'
    setErr(n); if (Object.keys(n).length) return
    st.addVolunteer({ name: f.name, phone: f.phone, email: f.email, area: f.area || st.org.city || 'Lagos', availability: [f.av], prefs: [] }); toast('Volunteer added'); onClose()
  }
  return (
    <Modal open onClose={onClose} title="Add volunteer" desc="Most people register from the public link; use this for people you speak to in person."
      footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button onClick={submit}>Add volunteer</Button></>}>
      <Field label="Full name" required error={err.name}><Input value={f.name} invalid={!!err.name} placeholder="e.g. Abdullahi Yusuf" onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4"><Field label="Phone" hideOptional error={err.phone}><Input type="tel" value={f.phone} invalid={!!err.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} placeholder="+234 80x xxx xxxx" /></Field><Field label="Email" hideOptional><Input type="email" value={f.email} placeholder="name@example.com" onChange={(e) => setF({ ...f, email: e.target.value })} /></Field></div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4"><Field label="Area" hideOptional><Input value={f.area} placeholder="e.g. Surulere" onChange={(e) => setF({ ...f, area: e.target.value })} /></Field><Field label="Availability" hideOptional><Select value={f.av} onChange={(e) => setF({ ...f, av: e.target.value })}>{['Any evening', 'Weekdays after 4 PM', 'Weekends', 'Fridays', 'Last ten nights'].map((a) => <option key={a}>{a}</option>)}</Select></Field></div>
    </Modal>
  )
}

export function VolunteersPage() {
  const st = useStore(); const toast = useToast(); const loading = useLoading(450)
  const [tab, setTab] = useState('coverage'); const upcoming = st.events.filter((e) => e.status !== 'completed')
  const [ev, setEv] = useState(''); const eventId = upcoming.find((e) => e.id === ev)?.id ?? upcoming[0]?.id ?? ''; const [q, setQ] = useState(''); const [add, setAdd] = useState(false); const [addV, setAddV] = useState(false); const [sf, setSf] = useState('all')
  const tot = upcoming.map((e) => st.eventVolunteers(e.id))
  const needed = tot.reduce((a, t) => a + t.needed, 0), conf = tot.reduce((a, t) => a + t.confirmed, 0), pend = tot.reduce((a, t) => a + t.pending, 0)
  const sigRows = useMemo(() => st.signups.filter((s) => { const r = st.vroles.find((x) => x.id === s.roleId); return r && (sf === 'all' || s.status === sf) && st.events.find((e) => e.id === r.eventId)?.status !== 'completed' }).slice(0, 100), [st.signups, st.vroles, st.events, sf])
  return (
    <div>
      <PageHeader title="Volunteers" desc="Publish roles and shifts, take sign-ups from a link, and see where you still need people."
        actions={<>{eventId ? <Button variant="secondary" onClick={() => { navigator.clipboard?.writeText(`${typeof window !== 'undefined' ? window.location.origin : 'https://iftarlink.vercel.app'}/e/${eventId}#volunteer`); toast('Registration link copied') }}><Link2 size={15} />Copy sign-up link</Button> : <Button variant="secondary" to="/app/events/new">Create event to share sign-up link</Button>}<Button onClick={() => setAddV(true)}><UserPlus size={16} />Add volunteer</Button></>} />
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <Stat label="Places needed (upcoming)" value={needed} /><Stat label="Confirmed" value={conf} sub={`${needed ? Math.round((conf / needed) * 100) : 0}% of places`} /><Stat label="Awaiting confirmation" value={pend} sub="Needs a decision" /><Stat label="Directory" value={st.volunteers.length} sub="People registered" />
      </div>
      <Tabs value={tab} onChange={setTab} tabs={[{ value: 'coverage', label: 'Coverage & shifts' }, { value: 'signups', label: 'Sign-ups', count: pend }, { value: 'directory', label: 'Directory', count: st.volunteers.length }]} />
      {loading ? <div className="space-y-3">{[1, 2, 3].map((i) => <Skeleton key={i} className="h-20" />)}</div> : <>
        {tab === 'coverage' && (() => {
          const evStats = st.eventVolunteers(eventId)
          const evGap = Math.max(evStats.needed - evStats.confirmed, 0)
          return (
            eventId ? <div>
              <Card className="p-4! mb-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="flex flex-col sm:flex-row sm:items-center gap-3 min-w-0">
                  <div className="flex items-center gap-2.5 shrink-0">
                    <span className="size-9 rounded-lg bg-pine-50 text-pine-700 flex items-center justify-center"><CalendarDays size={17} /></span>
                    <span className="text-sm font-semibold text-ink">Viewing event</span>
                  </div>
                  <div className="w-full sm:w-80">
                    <Select aria-label="Viewing event" value={eventId} onChange={(e) => setEv(e.target.value)}>
                      {upcoming.map((e) => <option key={e.id} value={e.id}>{e.name} · {fmtDate(e.date)}</option>)}
                    </Select>
                  </div>
                </div>
                <div className="flex flex-wrap items-center justify-between md:justify-end gap-3">
                  <div className="flex items-center gap-2 text-sm">
                    <span className="text-muted tabular-nums"><b className="text-ink">{evStats.confirmed}</b> / {evStats.needed} confirmed</span>
                    {evStats.needed === 0 ? (
                      <Badge tone="neutral">No roles yet</Badge>
                    ) : (
                      <Badge tone={evGap > 0 ? 'gold' : 'green'}>{evGap > 0 ? `${evGap} places open` : 'All places filled'}</Badge>
                    )}
                  </div>
                  <Button size="sm" onClick={() => setAdd(true)}><Plus size={15} />Add role</Button>
                </div>
              </Card>
              <EventRoles eventId={eventId} hideAdd />
            </div> : <Card><EmptyState title="No upcoming iftar events" desc="Create an event before publishing volunteer roles and shifts." action={<Button to="/app/events/new">Create first event</Button>} /></Card>
          )
        })()}
        {tab === 'signups' && (<div>
          <div className="w-full sm:w-56 mb-4"><Select aria-label="Status" value={sf} onChange={(e) => setSf(e.target.value)}><option value="all">All statuses</option><option value="submitted">Awaiting confirmation</option><option value="confirmed">Confirmed</option><option value="attended">Attended</option><option value="waitlisted">Waitlisted</option><option value="declined">Declined</option></Select></div>
          {sigRows.length === 0 ? (
            <Card><EmptyState title="No volunteer sign-ups yet" desc="People who apply from your public event page will appear here for confirmation." /></Card>
          ) : (
            <Card pad={false}><Table head={['Volunteer', 'Role', 'Event', 'Shift', 'Status', '']}>
              {sigRows.map((s) => { const v = st.volunteers.find((x) => x.id === s.volunteerId), r = st.vroles.find((x) => x.id === s.roleId); if (!v || !r) return null; return (
                <tr key={s.id}><td><div className="flex items-center gap-2.5"><Avatar name={v.name} size={30} /><div><p className="font-semibold">{v.name}</p><p className="text-xs text-muted">{v.phone}</p></div></div></td><td>{r.name}</td><td className="whitespace-nowrap">{st.eventName(r.eventId).replace('Iftar · ', '')}</td><td className="whitespace-nowrap text-muted">{r.shift}</td><td><StatusBadge status={s.status} /></td>
                  <td className="text-right whitespace-nowrap">{s.status !== 'confirmed' && s.status !== 'attended' && <Button size="sm" variant="secondary" onClick={() => { st.setSignup(s.id, 'confirmed'); toast('Volunteer confirmed') }}>Confirm</Button>}</td></tr>) })}
            </Table></Card>
          )}</div>)}
        {tab === 'directory' && (<div>
          <div className="mb-4"><SearchInput value={q} onChange={setQ} placeholder="Search by name or area" /></div>
          <Alert tone="info">Volunteer contact details are visible only to organisers with volunteer access.</Alert>
          {st.volunteers.length === 0 ? (
            <div className="mt-4"><Card><EmptyState title="No volunteers in directory yet" desc="Add volunteers manually or share your public event sign-up link." action={<Button onClick={() => setAddV(true)}>Add first volunteer</Button>} /></Card></div>
          ) : (
            <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-4 mt-4">
              {st.volunteers.filter((v) => (v.name + v.area).toLowerCase().includes(q.toLowerCase())).map((v) => {
                const mine = st.signups.filter((s) => s.volunteerId === v.id && (s.status === 'confirmed' || s.status === 'attended')).length
                return (<Card key={v.id} className="p-4!"><div className="flex gap-3"><Avatar name={v.name} size={40} /><div className="min-w-0"><p className="font-semibold">{v.name}</p><p className="text-[13px] text-muted">{v.area}</p></div></div>
                  <p className="text-[13px] mt-3 text-muted"><b className="text-ink">Available:</b> {v.availability.join(', ')}</p>
                  <p className="text-[13px] mt-1 text-muted"><b className="text-ink">Prefers:</b> {v.prefs.join(', ') || 'No preference'}</p>
                  <div className="flex flex-wrap justify-between items-center gap-2 mt-3 pt-3 border-t border-sand-200 text-[13px]"><span className="text-muted inline-flex items-center gap-1"><Phone size={13} />{v.phone}</span><Badge tone={mine ? 'green' : 'neutral'}>{mine} confirmed {mine === 1 ? 'shift' : 'shifts'}</Badge></div></Card>)
              })}
            </div>
          )}</div>)}
      </>}
      {addV && <AddVolunteer onClose={() => setAddV(false)} />}
      {add && eventId && <AddRoleModal eventId={eventId} onClose={() => setAdd(false)} />}
    </div>
  )
}
export { CardHeader }
