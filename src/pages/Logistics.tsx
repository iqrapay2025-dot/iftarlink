import { useState } from 'react'
import { ArrowRight, Check, MapPin, MoreHorizontal, Plus, Truck, User } from 'lucide-react'
import { Alert, Badge, Button, Card, ConfirmDialog, EmptyState, Field, Input, Menu, Modal, PageHeader, Segmented, Select, Skeleton, StatusBadge, Textarea, cn, useLoading, useToast } from '../components/ui'
import { useStore } from '../lib/store'
import { fmtDate, todayIso, type Task } from '../lib/data'

const FLOW: Task['status'][] = ['unassigned', 'assigned', 'collection', 'collected', 'transit', 'delivered']
const NEXT: Record<string, string> = { unassigned: 'Assign someone', assigned: 'Ready for collection', collection: 'Mark collected', collected: 'Mark in transit', transit: 'Confirm delivery' }
const isLate = (t: Task) => Boolean(t.due) && t.status !== 'delivered' && t.status !== 'cancelled' && t.due.slice(0, 10) < todayIso()

function TaskModal({ task, eventId, onClose }: { task?: Task; eventId?: string; onClose: () => void }) {
  const st = useStore(); const toast = useToast()
  const people = st.volunteers.slice(0, 5).map((v) => v.name)
  const fallbackEventId = task?.eventId ?? eventId ?? st.events.find((e) => e.status !== 'completed')?.id ?? st.events[0]?.id ?? ''
  const [f, setF] = useState({ eventId: fallbackEventId, items: task?.items ?? '', from: task?.from ?? '', to: task?.to ?? 'Centre kitchen store', due: task?.due ?? '', assignee: task?.assignee ?? '', notes: task?.notes ?? '' })
  const [err, setErr] = useState<Record<string, string>>({})
  if (st.events.length === 0) {
    return (
      <Modal open onClose={onClose} title="Create an event first" desc="Logistics tasks link to an iftar event.">
        <EmptyState title="No events yet" desc="Create an iftar event before scheduling collection tasks." action={<Button to="/app/events/new" onClick={onClose}>Create event</Button>} />
      </Modal>
    )
  }
  const submit = () => {
    const n: Record<string, string> = {}
    if (!f.items.trim()) n.items = 'Say what needs to be collected'
    if (!f.from.trim()) n.from = 'Where will it be collected from?'
    if (!f.due) n.due = 'Choose when it is needed'
    setErr(n); if (Object.keys(n).length) return
    const status = task ? (task.status === 'unassigned' && f.assignee ? 'assigned' : task.status) : f.assignee ? 'assigned' : 'unassigned'
    if (task) { st.updateTask(task.id, { ...f, status }); toast('Task updated') } else { st.addTask({ ...f, status }); toast('Task created') }
    onClose()
  }
  return (
    <Modal open onClose={onClose} wide title={task ? 'Edit task' : 'New logistics task'} desc="Keep it simple: what, from where, to where, and who."
      footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button onClick={submit}>{task ? 'Save task' : 'Create task'}</Button></>}>
      <div className="grid sm:grid-cols-2 gap-4">
        <Field label="Item(s) to move" required error={err.items}><Input value={f.items} invalid={!!err.items} onChange={(e) => setF({ ...f, items: e.target.value })} placeholder="e.g. Rice, 3 bags" /></Field>
        <Field label="Linked event" required><Select value={f.eventId} onChange={(e) => setF({ ...f, eventId: e.target.value })}>{st.events.map((e) => <option key={e.id} value={e.id}>{e.name} · {fmtDate(e.date)}</option>)}</Select></Field>
      </div>
      <div className="grid sm:grid-cols-2 gap-4">
        <Field label="Collect from" required error={err.from}><Input value={f.from} invalid={!!err.from} placeholder="e.g. Mile 12 Market, stall 41" onChange={(e) => setF({ ...f, from: e.target.value })} /></Field>
        <Field label="Deliver to" required><Input value={f.to} placeholder="e.g. Centre kitchen store" onChange={(e) => setF({ ...f, to: e.target.value })} /></Field>
      </div>
      <div className="grid sm:grid-cols-2 gap-4">
        <Field label="Needed by" required error={err.due}><Input type="datetime-local" value={f.due} invalid={!!err.due} onChange={(e) => setF({ ...f, due: e.target.value })} /></Field>
        <Field label="Assigned to" hideOptional><Input value={f.assignee} onChange={(e) => setF({ ...f, assignee: e.target.value })} placeholder="Volunteer or committee member" /></Field>
      </div>
      <div className="-mt-2">
        <p className="text-xs font-medium text-muted mb-1.5">Quick assign</p>
        <div className="flex flex-wrap gap-1.5">
          <button type="button" onClick={() => setF({ ...f, assignee: '' })} className={cn('px-2.5 py-1 rounded-full text-xs font-semibold border transition', !f.assignee ? 'bg-pine-900 text-white border-pine-900' : 'bg-ivory-100 text-ink border-sand-200 hover:border-pine-500')}>
            Unassigned
          </button>
          {people.map((p) => (
            <button key={p} type="button" onClick={() => setF({ ...f, assignee: p })} className={cn('px-2.5 py-1 rounded-full text-xs font-semibold border transition', f.assignee === p ? 'bg-pine-900 text-white border-pine-900' : 'bg-ivory-100 text-ink border-sand-200 hover:border-pine-500 hover:bg-pine-50')}>
              {p}
            </button>
          ))}
        </div>
      </div>
      <Field label="Instructions" hideOptional><Textarea value={f.notes} placeholder="Gate, contact person or vehicle note" onChange={(e) => setF({ ...f, notes: e.target.value })} /></Field>
    </Modal>
  )
}

function Stepper({ status }: { status: Task['status'] }) {
  const i = FLOW.indexOf(status)
  return (
    <ol className="flex items-center gap-1" aria-label={`Progress: ${status}`}>
      {FLOW.map((s, j) => <li key={s} className={cn('h-1.5 flex-1 rounded-full', status === 'cancelled' ? 'bg-sand-200' : j <= i ? (status === 'delivered' ? 'bg-pine-700' : 'bg-gold-400') : 'bg-sand-200')} />)}
    </ol>
  )
}

function DeliverModal({ t, onClose }: { t: Task; onClose: () => void }) {
  const st = useStore(); const toast = useToast(); const [note, setNote] = useState('')
  return (
    <Modal open onClose={onClose} title="Confirm delivery" desc={t.items} footer={<><Button variant="secondary" onClick={onClose}>Not yet</Button><Button onClick={() => { st.updateTask(t.id, { status: 'delivered', notes: note || t.notes }); toast('Delivery confirmed'); onClose() }}><Check size={16} />Confirm delivered</Button></>}>
      <p className="text-sm text-muted">Delivered to <b className="text-ink">{t.to}</b>. Remember to also record the items received against the pledge or sponsorship so quantities update.</p>
      <Field label="Delivery note" hideOptional hint="Quantity counted, who received it, any damage."><Textarea value={note} placeholder="e.g. Delivered at 4:50 PM, all bags intact" onChange={(e) => setNote(e.target.value)} /></Field>
    </Modal>
  )
}

export function TaskCard({ t }: { t: Task }) {
  const st = useStore(); const toast = useToast()
  const [edit, setEdit] = useState(false); const [del, setDel] = useState(false); const [cancel, setCancel] = useState(false)
  const advance = () => {
    if (t.status === 'unassigned') return setEdit(true)
    if (t.status === 'transit') return setDel(true)
    const nx = { assigned: 'collection', collection: 'collected', collected: 'transit' }[t.status as 'assigned']
    st.updateTask(t.id, { status: nx as Task['status'] }); toast('Status updated')
  }
  const done = t.status === 'delivered' || t.status === 'cancelled'
  return (
    <Card className={cn('p-4!', t.status === 'cancelled' && 'opacity-60')}>
      <div className="flex flex-wrap justify-between gap-2 sm:gap-3 items-start">
        <div className="min-w-0 flex-1"><p className="font-semibold">{t.items}</p><p className="text-[13px] text-muted">{st.eventName(t.eventId)}{t.due ? ` · needed ${fmtDate(t.due.slice(0, 10))}${t.due.length > 11 ? `, ${t.due.slice(11)}` : ''}` : ''}</p></div>
        <div className="flex flex-wrap items-center gap-1 shrink-0">{isLate(t) && <Badge tone="red">Late</Badge>}<StatusBadge status={t.status} />
          <Menu items={[{ label: 'Edit task', onClick: () => setEdit(true) }, ...(!done ? ['sep' as const, { label: 'Cancel task', danger: true, onClick: () => setCancel(true) }] : [])]} trigger={<span aria-label="Task actions" className="p-1 block rounded-md hover:bg-ivory-200"><MoreHorizontal size={18} /></span>} /></div>
      </div>
      <div className="my-3"><Stepper status={t.status} /></div>
      <div className="grid sm:grid-cols-[1fr_auto_1fr] gap-x-3 gap-y-1 text-[13px] items-start">
        <p className="flex gap-1.5"><MapPin size={14} className="text-faint mt-0.5 shrink-0" /><span><span className="block text-xs text-muted">Collect from</span>{t.from}</span></p>
        <ArrowRight size={14} className="text-faint mt-5 hidden sm:block" />
        <p className="flex gap-1.5"><MapPin size={14} className="text-pine-700 mt-0.5 shrink-0" /><span><span className="block text-xs text-muted">Deliver to</span>{t.to}</span></p>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 mt-3 pt-3 border-t border-sand-200">
        <p className="text-[13px] flex items-center gap-1.5 text-muted"><User size={14} />{t.assignee || <b className="text-clay-600">No one assigned</b>}</p>
        {!done && <Button size="sm" variant={t.status === 'transit' ? 'primary' : 'secondary'} onClick={advance}>{NEXT[t.status]}</Button>}
      </div>
      {t.notes && <p className="text-[13px] text-muted mt-2 bg-ivory-100 rounded p-2">{t.notes}</p>}
      {edit && <TaskModal task={t} onClose={() => setEdit(false)} />}
      {del && <DeliverModal t={t} onClose={() => setDel(false)} />}
      <ConfirmDialog open={cancel} onClose={() => setCancel(false)} title="Cancel this task?" confirmLabel="Cancel task" onConfirm={() => { st.updateTask(t.id, { status: 'cancelled' }); toast('Task cancelled') }}><p>The task stays in the list as cancelled. Make sure the items still reach the event another way.</p></ConfirmDialog>
    </Card>
  )
}

export function TaskList({ eventId }: { eventId: string }) {
  const st = useStore(); const [add, setAdd] = useState(false)
  const ts = st.tasks.filter((t) => t.eventId === eventId)
  return (
    <div className="space-y-4">
      <div className="flex justify-end"><Button size="sm" onClick={() => setAdd(true)}><Plus size={15} />New task</Button></div>
      {ts.length === 0 ? <Card><EmptyState icon={<Truck size={22} />} title="No collection tasks" desc="Create a task when something needs to be picked up and brought to the venue." action={<Button onClick={() => setAdd(true)}>Create task</Button>} /></Card> : <div className="grid lg:grid-cols-2 gap-4">{ts.map((t) => <TaskCard key={t.id} t={t} />)}</div>}
      {add && <TaskModal eventId={eventId} onClose={() => setAdd(false)} />}
    </div>
  )
}

export function LogisticsPage() {
  const st = useStore(); const loading = useLoading(450)
  const [f, setF] = useState('open'); const [add, setAdd] = useState(false)
  const rows = st.tasks.filter((t) => f === 'all' || (f === 'open' ? t.status !== 'delivered' && t.status !== 'cancelled' : f === 'unassigned' ? t.status === 'unassigned' : f === 'late' ? isLate(t) : t.status === 'delivered')).sort((a, b) => a.due.localeCompare(b.due))
  const late = st.tasks.filter(isLate).length, un = st.tasks.filter((t) => t.status === 'unassigned').length
  return (
    <div>
      <PageHeader title="Logistics" desc="Items waiting to be collected and brought to the venue. Light by design: who, what, where and has it arrived." actions={<Button onClick={() => setAdd(true)}><Plus size={16} />New task</Button>} />
      {(late > 0 || un > 0) && <div className="mb-5"><Alert tone="warn" title="Check these first">{late > 0 && `${late} task${late > 1 ? 's are' : ' is'} late. `}{un > 0 && `${un} task${un > 1 ? 's have' : ' has'} no one assigned.`}</Alert></div>}
      <div className="mb-5"><Segmented value={f} onChange={setF} options={[{ value: 'open', label: 'Open' }, { value: 'unassigned', label: 'Unassigned' }, { value: 'late', label: 'Late' }, { value: 'delivered', label: 'Delivered' }, { value: 'all', label: 'All' }]} /></div>
      {loading ? <div className="grid lg:grid-cols-2 gap-4">{[1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-44" />)}</div> : rows.length === 0 ? <Card><EmptyState icon={<Truck size={22} />} title="Nothing here" desc="No tasks match this view." action={<Button variant="secondary" onClick={() => setF('all')}>Show all tasks</Button>} /></Card> : <div className="grid lg:grid-cols-2 gap-4">{rows.map((t) => <TaskCard key={t.id} t={t} />)}</div>}
      {add && <TaskModal onClose={() => setAdd(false)} />}
    </div>
  )
}
