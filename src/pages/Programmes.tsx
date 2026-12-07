import { useMemo, useState } from 'react'
import { Archive, Copy, Pencil, Plus } from 'lucide-react'
import { Alert, Badge, Button, Card, CardHeader, ConfirmDialog, Coverage, CoverageLegend, EmptyState, Field, Input, Modal, PageHeader, StatusBadge, Stat, Textarea, cn, fmt, formatMoney, useToast } from '../components/ui'
import { Link, navigate } from '../lib/router'
import { useStore } from '../lib/store'
import { addDays, fmtDate } from '../lib/data'
import { CalendarView } from './Events'
import { aggregateItems } from './Overview'

export function ProgrammesPage() {
  const st = useStore()
  return (
    <div>
      <PageHeader title="Programmes" desc="A programme is one Ramadan season. It contains all of that season’s iftar events." actions={<Button to="/app/programmes/new"><Plus size={16} />New programme</Button>} />
      {st.programmes.length === 0 ? (
        <Card><EmptyState title="No programmes yet" desc="Create your first Ramadan programme to start scheduling iftar nights and sharing pledge links." action={<Button to="/app/programmes/new">Create first programme</Button>} /></Card>
      ) : (
        <div className="grid md:grid-cols-2 gap-5">
        {st.programmes.map((p) => {
          const evs = st.events.filter((e) => e.programmeId === p.id)
          return (
            <Link key={p.id} to={`/app/programmes/${p.id}`} className="block">
              <Card className="hover:border-pine-500 hover:shadow-pop transition h-full">
                <div className="flex items-start justify-between gap-3"><div><h2 className="text-xl font-semibold text-pine-950">{p.name}</h2><p className="text-sm text-muted mt-0.5">{fmtDate(p.start, { day: 'numeric', month: 'long' })} – {fmtDate(p.end, { day: 'numeric', month: 'long', year: 'numeric' })}</p></div><StatusBadge status={p.status} /></div>
                <p className="text-sm text-muted mt-3">{p.notes}</p>
                <div className="flex flex-wrap gap-x-6 gap-y-2 mt-5 text-sm"><span><b className="font-display text-xl text-pine-900">{evs.length}</b> events</span><span><b className="font-display text-xl text-pine-900">{evs.filter((e) => e.status === 'published').length}</b> public</span><span><b className="font-display text-xl text-pine-900">{evs.filter((e) => e.status === 'completed').length}</b> completed</span></div>
              </Card>
            </Link>
          )
        })}
        </div>
      )}
    </div>
  )
}

export function ProgrammeDetail({ id }: { id: string }) {
  const st = useStore(); const toast = useToast()
  const p = st.programmes.find((x) => x.id === id)
  const [archive, setArchive] = useState(false)
  const [edit, setEdit] = useState(false)
  const [ef, setEf] = useState({ name: p?.name ?? '', start: p?.start ?? '', end: p?.end ?? '', notes: p?.notes ?? '' })
  if (!p) return <Card><EmptyState title="Programme not found" desc="This programme may have been removed or moved." action={<Button to="/app/programmes">Back to programmes</Button>} /></Card>
  const openEdit = () => { setEf({ name: p.name, start: p.start, end: p.end, notes: p.notes }); setEdit(true) }
  const saveEdit = () => {
    if (!ef.name.trim()) return toast('Programme name is required', 'error')
    if (ef.end && ef.start && ef.end < ef.start) return toast('The last day must be after the first day', 'error')
    st.updateProgramme(p.id, ef); toast('Programme updated'); setEdit(false)
  }
  const evs = st.events.filter((e) => e.programmeId === id)
  const up = evs.filter((e) => e.status !== 'completed')
  const items = aggregateItems(st, up.map((e) => e.id))
  const evIds = new Set(evs.map((e) => e.id))
  const received = st.financials.filter((f) => f.status === 'received' && (f.eventId === 'all' || evIds.has(f.eventId))).reduce((a, f) => a + f.amount, 0)
  const archived = p.status === 'completed'
  return (
    <div>
      <PageHeader back={{ to: '/app/programmes', label: 'Programmes' }} title={<span className="flex items-center gap-3 flex-wrap">{p.name}<StatusBadge status={p.status} /></span>} desc={p.notes}
        actions={!archived ? <><Button variant="secondary" onClick={openEdit}><Pencil size={15} />Edit</Button><Button variant="secondary" onClick={() => setArchive(true)}><Archive size={15} />Archive</Button><Button to="/app/events/new"><Plus size={16} />Add event</Button></> : undefined} />
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <Stat label="Events in programme" value={evs.length} sub={`${up.length} still to come`} />
        <Stat label="Public events" value={evs.filter((e) => e.status === 'published').length} sub={`${evs.filter((e) => e.status === 'draft').length} private drafts`} />
        <Stat label="Expected guests (upcoming)" value={up.reduce((a, e) => a + e.expected, 0).toLocaleString()} sub="Estimates, not RSVPs" />
        <Stat label="Money received" value={formatMoney(received, st.org.currency, st.org.locale)} sub="Cash and transfers" />
      </div>
      <div className="grid lg:grid-cols-5 gap-6">
        <div className="lg:col-span-3"><CalendarView events={evs} initial={p.start ? p.start.slice(0, 7) : undefined} programmeStart={p.start} /></div>
        <Card className="lg:col-span-2 h-fit"><CardHeader title="Needs across upcoming events" /><div className="mb-4"><CoverageLegend /></div>
          {items.length === 0 ? (
            <p className="text-sm text-muted">No requirements added to upcoming events yet.</p>
          ) : (
            <ul className="space-y-3.5">{items.map((i) => (
              <li key={`${i.item}|${i.unit}`}><div className="flex justify-between text-sm mb-1"><b>{i.item}</b><span className={cn('tabular-nums', i.still > 0 ? 'text-clay-600 font-semibold' : 'text-pine-700 font-semibold')}>{i.still > 0 ? `${fmt(i.still)} ${i.unit} needed` : 'Covered'}</span></div><Coverage required={i.required} pledged={i.pledged} received={i.received} /></li>
            ))}</ul>
          )}
        </Card>
      </div>
      <h2 className="text-xl font-semibold mt-8 mb-3">Schedule</h2>
      {evs.length === 0 ? (
        <Card><EmptyState title="No events in this programme yet" desc="Add an event to start tracking food pledges and volunteer roles." action={!archived ? <Button to="/app/events/new">Add event</Button> : undefined} /></Card>
      ) : (
        <Card pad={false}><ul className="divide-y divide-sand-200">{evs.map((e) => (
          <li key={e.id}><Link to={`/app/events/${e.id}`} className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 hover:bg-ivory-100 text-sm"><span><b>{e.name}</b> <span className="text-muted">· {fmtDate(e.date)} · {e.time}</span></span><StatusBadge status={e.status} /></Link></li>
        ))}</ul></Card>
      )}
      <Modal open={edit} onClose={() => setEdit(false)} wide title="Edit programme" desc={p.season}
        footer={<><Button variant="secondary" onClick={() => setEdit(false)}>Cancel</Button><Button onClick={saveEdit}>Save changes</Button></>}>
        <Field label="Programme name" required><Input value={ef.name} onChange={(e) => setEf({ ...ef, name: e.target.value })} /></Field>
        <div className="grid sm:grid-cols-2 gap-4">
          <Field label="First day" required><Input type="date" value={ef.start} onChange={(e) => setEf({ ...ef, start: e.target.value })} /></Field>
          <Field label="Last day" required><Input type="date" value={ef.end} onChange={(e) => setEf({ ...ef, end: e.target.value })} /></Field>
        </div>
        <Field label="Notes" hideOptional><Textarea value={ef.notes} placeholder="Internal summary for the committee" onChange={(e) => setEf({ ...ef, notes: e.target.value })} /></Field>
      </Modal>
      <ConfirmDialog open={archive} onClose={() => setArchive(false)} title="Archive this programme?" confirmLabel="Archive programme" onConfirm={() => {
        st.updateProgramme(p.id, { status: 'completed' })
        evs.filter((e) => e.status === 'published').forEach((e) => st.updateEvent(e.id, { status: 'completed' }))
        toast('Programme archived and public event pages switched off')
      }}>
        <p>Archived programmes become read-only and their public event pages are switched off. Records are kept.</p></ConfirmDialog>
    </div>
  )
}

/* ---------- New programme with schedule builder ---------- */
export function NewProgramme() {
  const st = useStore(); const toast = useToast()
  const [f, setF] = useState({ name: 'Ramadan 1449 AH', start: '2028-02-07', end: '2028-03-07', notes: '', time: '7:05 PM', venue: 'Main courtyard', expected: '300' })
  const [sel, setSel] = useState<Set<string>>(new Set())
  const [preset, setPreset] = useState('')
  const [err, setErr] = useState<Record<string, string>>({})
  const days = useMemo(() => {
    const out: string[] = []
    if (!f.start || !f.end || f.end < f.start) return out
    for (let d = f.start; d <= f.end && out.length < 31; d = addDays(d, 1)) out.push(d)
    return out
  }, [f.start, f.end])
  const apply = (p: string) => {
    setPreset(p)
    const pick = (fn: (i: number) => boolean) => setSel(new Set(days.filter((_, i) => fn(i))))
    if (p === 'daily') pick(() => true)
    else if (p === 'alternate') pick((i) => i % 2 === 0)
    else if (p === 'last10') pick((i) => i >= days.length - 10)
    else if (p === 'odd') pick((i) => i >= days.length - 10 && (i + 1) % 2 === 1)
    else setSel(new Set())
  }
  const toggle = (d: string) => { setPreset('custom'); setSel((s) => { const n = new Set(s); n.has(d) ? n.delete(d) : n.add(d); return n }) }
  const create = () => {
    const n: Record<string, string> = {}
    if (!f.name.trim()) n.name = 'Name this programme, e.g. Ramadan 1449 AH'
    if (!f.start) n.start = 'Choose the first day'
    if (!f.end || f.end < f.start) n.end = 'The last day must be after the first day'
    setErr(n)
    if (Object.keys(n).length) return
    const id = st.addProgramme({ name: f.name, season: f.name, start: f.start, end: f.end, status: 'draft', notes: f.notes })
    const defaultContact = [st.currentUser?.name || st.org.name, st.org.phone].filter(Boolean).join(' · ')
    ;[...sel].sort().forEach((d) => {
      const day = days.indexOf(d) + 1
      st.addEvent({ programmeId: id, name: `Iftar · Day ${day}`, day, date: d, time: f.time, venue: f.venue, expected: Number(f.expected) || 300, status: 'draft', deadline: addDays(d, -1), contact: defaultContact, notes: '', pattern: (preset as 'daily') || 'custom' })
    })
    toast(`Programme created with ${sel.size} draft events`); navigate('/app/programmes')
  }
  return (
    <div className="max-w-4xl">
      <PageHeader back={{ to: '/app/programmes', label: 'Programmes' }} title="Create a Ramadan programme" desc="Set the season, then pick the days you will serve iftar. Everything stays a private draft until you publish." />
      <div className="space-y-6">
        <Card><CardHeader title="1. Programme details" />
          <div className="grid sm:grid-cols-2 gap-4">
            <Field label="Programme name" required error={err.name} className="sm:col-span-2"><Input value={f.name} invalid={!!err.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
            <Field label="First day of Ramadan" required error={err.start} hint="Adjust after moon sighting if needed."><Input type="date" value={f.start} onChange={(e) => setF({ ...f, start: e.target.value })} /></Field>
            <Field label="Last day of Ramadan" required error={err.end}><Input type="date" value={f.end} invalid={!!err.end} onChange={(e) => setF({ ...f, end: e.target.value })} /></Field>
            <Field label="Description" className="sm:col-span-2"><Textarea value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} placeholder="Internal summary for the committee" /></Field>
          </div>
        </Card>
        <Card><CardHeader title="2. Schedule iftar events" desc="Choose a quick pattern, then tap days to add or remove them. Daily, alternate, selected or fully custom all work." />
          <div className="flex flex-wrap gap-2 mb-4">
            {[['daily', 'Every day'], ['alternate', 'Alternate days'], ['last10', 'Last ten days'], ['odd', 'Odd nights of last ten'], ['custom', 'Clear / pick my own']].map(([v, l]) => <Button key={v} size="sm" variant={preset === v ? 'primary' : 'secondary'} onClick={() => apply(v)}>{l}</Button>)}
          </div>
          {days.length === 0 ? <Alert tone="warn">Set valid start and end dates to see the calendar days.</Alert> : (
            <div className="grid grid-cols-3 sm:grid-cols-6 md:grid-cols-8 gap-2" role="group" aria-label="Iftar days">
              {days.map((d, i) => { const on = sel.has(d); return (
                <button key={d} type="button" aria-pressed={on} onClick={() => toggle(d)} className={cn('rounded-md border py-2 text-center transition', on ? 'bg-pine-800 border-pine-800 text-white' : 'bg-white border-sand-300 hover:border-pine-500')}>
                  <span className="block text-[11px] opacity-80">Day {i + 1}</span><span className="block font-semibold text-sm">{fmtDate(d, { day: 'numeric', month: 'short' })}</span></button>
              ) })}
            </div>
          )}
          <p className="text-sm text-muted mt-4"><b className="text-ink">{sel.size}</b> events will be created as drafts. You can duplicate, edit or add more later.</p>
          <div className="grid sm:grid-cols-3 gap-4 mt-5 pt-5 border-t border-sand-200">
            <Field label="Default serving time"><Input value={f.time} onChange={(e) => setF({ ...f, time: e.target.value })} /></Field>
            <Field label="Default venue"><Input value={f.venue} onChange={(e) => setF({ ...f, venue: e.target.value })} /></Field>
            <Field label="Expected guests"><Input type="number" value={f.expected} onChange={(e) => setF({ ...f, expected: e.target.value })} /></Field>
          </div>
        </Card>
        <div className="flex justify-end gap-2"><Button variant="secondary" to="/app/programmes">Cancel</Button><Button size="lg" onClick={create}>Create programme</Button></div>
      </div>
    </div>
  )
}
export { Badge, Copy, Modal }
