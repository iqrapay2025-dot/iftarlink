import { useState } from 'react'
import { AlertTriangle, CalendarDays, Check, Clock, Copy, Flag, HandHeart, Lock, MapPin, Phone, ShieldCheck, Users } from 'lucide-react'
import { Alert, Badge, Button, Checkbox, Coverage, EmptyState, Field, Input, Logo, Modal, Select, Skeleton, Textarea, WhatsAppIcon, cn, fmt, useLoading, useToast } from '../components/ui'
import { Link } from '../lib/router'
import { useStore } from '../lib/store'
import { syncApi } from '../lib/api'
import { fmtDate, TODAY, type Requirement } from '../lib/data'
import { checkAccountNameMatch } from '../lib/trust'

function PledgeSheet({ req, onClose }: { req: Requirement; onClose: () => void }) {
  const st = useStore()
  const toast = useToast()
  const s = st.statsFor(req)
  const [f, setF] = useState({ qty: '', name: '', phone: '', email: '', delivery: 'dropoff', ack: false, hp: '' })
  const [err, setErr] = useState<Record<string, string>>({})
  const [done, setDone] = useState<string | null>(null)
  const q = Number(f.qty) || 0
  const submit = () => {
    const n: Record<string, string> = {}
    if (!(q > 0)) n.qty = 'Enter how many ' + req.unit + ' you can give'
    if (!f.name.trim()) n.name = 'Please tell the organisers your name'
    if (!f.phone.trim() && !f.email.trim()) n.phone = 'Add a phone number or an email so they can reach you'
    if (f.email && !/^\S+@\S+\.\S+$/.test(f.email)) n.email = 'That email does not look right'
    setErr(n); if (Object.keys(n).length) return
    setDone(st.addPledge({ reqId: req.id, who: f.name, phone: f.phone || f.email, qty: q, source: 'public', delivery: f.delivery === 'dropoff' ? 'Drop-off at the centre' : 'Please arrange collection', anonymous: f.ack }) as unknown as string)
  }
  if (done) {
    const managePath = `/e/${req.eventId}/manage/${done}`
    return (
      <Modal open onClose={onClose} title="Jazakumullahu khayran" footer={<Button onClick={onClose}>Done</Button>}>
        <div className="text-center py-2"><span className="mx-auto size-14 rounded-full bg-pine-100 text-pine-700 flex items-center justify-center mb-3"><Check size={28} /></span>
          <p className="font-semibold text-lg">Your pledge has been sent</p>
          <p className="text-sm text-muted mt-1 leading-relaxed">You offered <b className="text-ink">{fmt(q)} {req.unit}</b> of {req.item.toLowerCase()}. The organisers will confirm it with you. It counts as <b>pledged</b> until they record that it has arrived.</p></div>
        <div className="flex flex-wrap justify-center gap-2.5">
          <Button variant="secondary" size="sm" to={managePath} onClick={onClose}>Manage or change your pledge</Button>
          <Button type="button" variant="secondary" size="sm" onClick={() => { navigator.clipboard?.writeText(`${typeof window !== 'undefined' ? window.location.origin : 'https://iftarlink.vercel.app'}${managePath}`); toast('Private link copied') }}><Copy size={14} />Copy private link</Button>
        </div>
        <p className="text-xs text-muted text-center">We have also kept this private link for you. It is unique to you and expires after Ramadan.</p>
      </Modal>
    )
  }
  return (
    <Modal open onClose={onClose} title={`Pledge ${req.item.toLowerCase()}`} desc={`${fmt(s.stillNeeded)} ${req.unit} still needed${req.notes ? ` · ${req.notes}` : ''}`}
      footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button onClick={submit} size="lg">Send pledge</Button></>}>
      <Field label={`How many ${req.unit}?`} required error={err.qty}><Input type="number" inputMode="numeric" min={1} value={f.qty} invalid={!!err.qty} placeholder="e.g. 20" onChange={(e) => setF({ ...f, qty: e.target.value })} /></Field>
      {s.stillNeeded > 0 && q > s.stillNeeded && <Alert tone="info">That is a little more than is still needed. The organisers will gratefully accept it and decide how best to use the extra.</Alert>}
      {s.stillNeeded === 0 && <Alert tone="info">This item is already fully pledged, but extra is welcome. The organisers will let you know how it can be used.</Alert>}
      <Field label="Your name" required error={err.name}><Input autoComplete="name" value={f.name} invalid={!!err.name} placeholder="e.g. Alhaji Musa Adeleke" onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
      <div className="grid sm:grid-cols-2 gap-4"><Field label="Phone or WhatsApp" hideOptional error={err.phone}><Input type="tel" autoComplete="tel" inputMode="tel" value={f.phone} invalid={!!err.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} placeholder="+234 80x xxx xxxx" /></Field>
        <Field label="Email" hideOptional error={err.email}><Input type="email" autoComplete="email" value={f.email} invalid={!!err.email} placeholder="name@example.com" onChange={(e) => setF({ ...f, email: e.target.value })} /></Field></div>
      <p className="rounded-lg bg-ivory-100 px-3 py-2 text-xs text-muted flex items-center gap-2"><Lock size={13} className="shrink-0" />Only the organisers see your details. They are never shown publicly.</p>
      <Field label="How will it reach the centre?" required><Select value={f.delivery} onChange={(e) => setF({ ...f, delivery: e.target.value })}><option value="dropoff">I will drop it off</option><option value="collect">Please arrange collection</option></Select></Field>
      <Checkbox checked={f.ack} onChange={(v) => setF({ ...f, ack: v })} label="Mention my name in the organisers’ thanks. (Optional. Your name is private unless you tick this.)" />
    </Modal>
  )
}

function VolunteerSheet({ eventId, onClose }: { eventId: string; onClose: () => void }) {
  const st = useStore()
  const roles = st.vroles.filter((r) => r.eventId === eventId)
  const [f, setF] = useState({ name: '', phone: '', roles: [] as string[], note: '' }); const [err, setErr] = useState<Record<string, string>>({}); const [done, setDone] = useState(false)
  const submit = () => {
    const n: Record<string, string> = {}
    if (!f.name.trim()) n.name = 'Please enter your name'
    if (!f.phone.trim()) n.phone = 'A phone number lets the coordinator confirm your shift'
    if (!f.roles.length) n.roles = 'Choose at least one role'
    setErr(n); if (Object.keys(n).length) return
    st.addVolunteerSignup({ name: f.name, phone: f.phone, roleIds: f.roles }); setDone(true)
  }
  if (done) return <Modal open onClose={onClose} title="Thank you" footer={<Button onClick={onClose}>Done</Button>}><div className="text-center py-2"><span className="mx-auto size-14 rounded-full bg-pine-100 text-pine-700 flex items-center justify-center mb-3"><Check size={28} /></span><p className="font-semibold text-lg">Interest registered</p><p className="text-sm text-muted mt-1">A coordinator will contact you to confirm your shift. You are not confirmed until they do.</p></div></Modal>
  return (
    <Modal open onClose={onClose} title="Volunteer for this iftar" desc="Choose the shifts you can help with." footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button size="lg" onClick={submit}>Register interest</Button></>}>
      <div className="grid sm:grid-cols-2 gap-4">
        <Field label="Your name" required error={err.name}><Input value={f.name} invalid={!!err.name} placeholder="e.g. Abdullahi Yusuf" onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
        <Field label="Phone or WhatsApp" required error={err.phone} hint="Only volunteer coordinators can see this."><Input type="tel" inputMode="tel" value={f.phone} invalid={!!err.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} placeholder="+234 80x xxx xxxx" /></Field>
      </div>
      <div><p className="text-sm font-semibold mb-2">Roles <span className="text-clay-600">*</span></p>
        <div className="space-y-2.5">{roles.map((r) => { const fl = st.roleFill(r.id); const on = f.roles.includes(r.id); return (
          <label key={r.id} className={cn('flex gap-3 rounded-md border p-3.5 cursor-pointer transition-colors', on ? 'border-pine-700 bg-pine-50' : 'border-sand-300 hover:border-pine-500')}>
            <input type="checkbox" className="mt-1 accent-[#135a40]" checked={on} onChange={() => setF({ ...f, roles: on ? f.roles.filter((x) => x !== r.id) : [...f.roles, r.id] })} />
            <span className="text-sm"><b>{r.name}</b> <span className="text-muted">· {r.shift}</span><span className="block text-[13px] text-muted mt-0.5">{r.desc}</span><span className={cn('inline-block mt-1 text-xs font-semibold', fl.gap ? 'text-gold-700' : 'text-pine-700')}>{fl.gap ? `${fl.gap} places open` : 'Full, join the waiting list'}</span></span></label>) })}</div>
        {err.roles && <p className="text-[13px] text-clay-600 mt-1.5" role="alert">{err.roles}</p>}</div>
      <Field label="Anything we should know?" hideOptional><Textarea value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} placeholder="e.g. I can only come after 6 PM" /></Field>
    </Modal>
  )
}

export function PublicEvent({ id }: { id: string }) {
  const st = useStore(); const toast = useToast(); const loading = useLoading(700)
  const e = st.events.find((x) => x.id === id)
  const [pledge, setPledge] = useState<Requirement | null>(null); const [vol, setVol] = useState(false); const [report, setReport] = useState(false)
  const [reportForm, setReportForm] = useState({ reason: '', detail: '', err: '' })
  const closeReport = () => { setReport(false); setReportForm({ reason: '', detail: '', err: '' }) }
  const submitReport = () => {
    if (!reportForm.reason) return setReportForm((r) => ({ ...r, err: 'Please choose a reason for reporting this page' }))
    void syncApi(`/api/public/events/${encodeURIComponent(id)}/report`, 'POST', {
      reason: reportForm.reason,
      detail: reportForm.detail,
    })
    closeReport()
    toast('Thank you. Our team will review this page.')
  }
  const isPreview = typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('preview') === '1'
  const Header = (
    <>
      {isPreview && (
        <div className="bg-pine-950 text-ivory-100 text-xs">
          <div className="max-w-2xl mx-auto px-4 py-2 flex items-center justify-between gap-3">
            <span className="truncate">Organiser preview · Public event page</span>
            <Link to="/app" className="font-semibold text-gold-400 hover:underline whitespace-nowrap">
              ← Back to workspace
            </Link>
          </div>
        </div>
      )}
      <header className="bg-white border-b border-sand-200"><div className="max-w-2xl mx-auto px-4 h-14 flex items-center justify-between"><Link to="/"><Logo /></Link>
        <button onClick={() => setReport(true)} className="text-xs font-semibold text-muted inline-flex items-center gap-1 hover:text-clay-600"><Flag size={13} />Report this page</button></div></header>
    </>
  )
  if (loading) return <div className="min-h-screen bg-ivory-100">{Header}<div className="max-w-2xl mx-auto p-4 space-y-4"><Skeleton className="h-40" /><Skeleton className="h-24" /><Skeleton className="h-64" /></div></div>
  if (!e || e.status === 'draft') return <div className="min-h-screen bg-ivory-100">{Header}<div className="max-w-md mx-auto pt-16"><EmptyState icon={<AlertTriangle size={22} />} title="This page is not available" desc="The organisers may not have published it yet, or the link may be wrong. Please check the link with the organisation." action={<Button to="/">Go to IftarLink</Button>} /></div></div>
  const closed = e.status === 'completed' || (e.deadline && e.deadline < TODAY)
  const s = st.eventSummary(e.id)
  const roles = st.vroles.filter((r) => r.eventId === e.id)
  const open = roles.reduce((a, r) => a + st.roleFill(r.id).gap, 0)
  const url = `${typeof window !== 'undefined' ? window.location.origin : 'https://iftarlink.vercel.app'}/e/${e.id}`
  const text = `Assalamu alaikum. ${st.org.name} is serving iftar on ${fmtDate(e.date, { weekday: 'long', day: 'numeric', month: 'long' })}. See what is needed and how you can help: ${url}`
  const shown = s.items.slice().sort((a, b) => b.st.stillNeeded / b.r.required - a.st.stillNeeded / a.r.required)
  const displayFlyer = e.flyerUrl || st.org.flyerUrl
  const hasBank = Boolean(st.org.bank.bank || st.org.bank.name || st.org.bank.number)
  const nameMatch = checkAccountNameMatch(st.org.name, st.org.bank.name)
  const vp = st.org.verificationProof
  return (
    <div className="min-h-screen bg-ivory-100 pb-32">
      {Header}
      <div className="bg-pine-900 text-white"><div className="max-w-2xl mx-auto px-4 py-8">
        <p className="text-sm text-pine-200 flex items-center gap-2 flex-wrap">{st.org.logoUrl ? <img src={st.org.logoUrl} alt={st.org.name} className="size-6 rounded object-cover bg-white shrink-0" /> : <span className="size-6 rounded bg-gold-400 text-pine-950 font-display font-bold inline-flex items-center justify-center text-sm">{st.org.name.trim()[0] ?? 'I'}</span>}<b className="text-white">{st.org.name}</b>
          <Badge tone={st.org.verification === 'verified' ? 'green' : 'gold'}><ShieldCheck size={12} />{st.org.verification === 'verified' ? 'Verified organisation' : st.org.verification === 'in_review' ? 'Verification in review' : 'Not yet verified'}</Badge></p>
        <h1 className="text-3xl sm:text-4xl font-semibold text-ivory-50 mt-4 leading-tight">{e.name}</h1>
        <p className="text-pine-100 mt-1">Ramadan 1448 AH · Day {e.day}</p>
        <ul className="mt-5 space-y-2 text-[15px]">
          <li className="flex gap-2.5"><CalendarDays size={18} className="text-gold-400 mt-0.5 shrink-0" />{fmtDate(e.date, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</li>
          <li className="flex gap-2.5"><Clock size={18} className="text-gold-400 mt-0.5 shrink-0" />Iftar served at {e.time} (Lagos time)</li>
          <li className="flex gap-2.5"><MapPin size={18} className="text-gold-400 mt-0.5 shrink-0" />{e.venue}, {st.org.address}</li>
          <li className="flex gap-2.5"><Users size={18} className="text-gold-400 mt-0.5 shrink-0" />About {e.expected} guests expected</li>
        </ul>
      </div></div>
      <div className="max-w-2xl mx-auto px-4 mt-0 py-6 space-y-6">
        {closed ? <Alert tone="warn" title="Contributions are closed">{e.status === 'completed' ? 'This iftar has taken place. JazakAllahu khayran to everyone who helped.' : `The contribution deadline was ${fmtDate(e.deadline)}. Please call the organisers if you would still like to help.`}</Alert> : null}
        <section className="bg-white rounded-xl border border-sand-200 shadow-card p-5">
          <p className="text-[15px] leading-relaxed">{st.org.name || 'This organisation'} coordinates free community iftar meals for worshippers and neighbours. Your support with food, supplies, or volunteering helps keep every night organised.</p>
          <div className="mt-5"><div className="flex justify-between items-baseline mb-2"><p className="font-semibold">Overall progress</p><p className="text-sm text-muted"><b className="text-pine-800 text-lg font-display">{Math.round(s.covered * 100)}%</b> pledged</p></div>
            <Coverage required={100} pledged={s.covered * 100} received={s.received * 100} height={12} />
            <p className="text-xs text-muted mt-2">Pledged means promised. Solid green is what has already arrived at the centre. Individual donors are never listed.</p></div>
        </section>

        <section aria-labelledby="needs">
          <h2 id="needs" className="text-2xl font-semibold mb-1">What is needed</h2>
          <p className="text-sm text-muted mb-4">Tap an item to offer some. You can give any amount, in full or in part.</p>
          <ul className="space-y-3">
            {shown.map(({ r, st: x }) => (
              <li key={r.id} className="bg-white rounded-lg border border-sand-200 p-4">
                <div className="flex justify-between gap-3 items-start"><div><p className="font-semibold">{r.item}</p><p className="text-[13px] text-muted">{r.notes || r.unit}</p></div>
                  {x.stillNeeded > 0 ? <p className="text-right"><span className="font-display text-xl font-semibold text-clay-600 tabular-nums">{fmt(x.stillNeeded)}</span><span className="block text-xs text-muted">{r.unit} still needed</span></p> : <Badge tone="green"><Check size={12} />Fully pledged</Badge>}</div>
                <div className="my-3"><Coverage required={r.required} pledged={x.pledged} received={x.received} /></div>
                <div className="flex justify-between items-center"><span className="text-xs text-muted tabular-nums">{fmt(x.pledged)} of {fmt(r.required)} {r.unit} pledged</span>
                  <Button size="sm" variant={x.stillNeeded > 0 ? 'primary' : 'secondary'} disabled={!!closed} onClick={() => setPledge(r)}><HandHeart size={15} />{x.stillNeeded > 0 ? 'Pledge' : 'Offer extra'}</Button></div>
              </li>
            ))}
          </ul>
        </section>

        <section id="volunteer" className="bg-white rounded-xl border border-sand-200 shadow-card p-5">
          <h2 className="text-2xl font-semibold">Volunteer with us</h2>
          <p className="text-sm text-muted mt-1">{open > 0 ? `${open} places still open across ${roles.length} roles.` : 'All roles are currently full, but you can join the waiting list.'}</p>
          <ul className="mt-4 divide-y divide-sand-200">{roles.map((r) => { const f = st.roleFill(r.id); return <li key={r.id} className="py-2.5 flex justify-between gap-3 text-sm"><span><b>{r.name}</b><span className="block text-xs text-muted">{r.shift}</span></span>{f.gap > 0 ? <Badge tone="gold">{f.gap} needed</Badge> : <Badge tone="green">Full</Badge>}</li> })}</ul>
          <Button className="w-full mt-4" size="lg" variant="secondary" disabled={!!closed} onClick={() => setVol(true)}><Users size={17} />Register to volunteer</Button>
        </section>

        <section className="bg-white rounded-xl border border-sand-200 shadow-card p-5">
          <h2 className="text-2xl font-semibold">Prefer to give money?</h2>
          <p className="text-sm text-muted mt-1">IftarLink does not take payments. If you wish to give, use the organisation’s official account below.</p>
          {st.org.verification !== 'verified' && (
            <div className="mt-3">
              <Alert tone="warn" title="Verification not yet completed">
                IftarLink has not completed independent verification for this organisation yet. Call the official mosque phone below to confirm these bank details before transferring money.
              </Alert>
            </div>
          )}
          {hasBank ? (
            <div className="rounded-md bg-ivory-100 p-4 mt-3 text-sm space-y-1">
              <p><b>Bank:</b> {st.org.bank.bank || '—'}</p>
              <p><b>Account name:</b> {st.org.bank.name || '—'}</p>
              <p><b>Account number:</b> {st.org.bank.number || '—'}</p>
            </div>
          ) : (
            <div className="rounded-md bg-ivory-100 p-4 mt-3 text-sm text-muted">
              No receiving bank account listed yet. Contact the organisers directly using the official phone/email below before sending money.
            </div>
          )}
          {displayFlyer && (
            <div className="mt-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted mb-2">Official Donation Flyer (uploaded by organiser)</p>
              <a href={displayFlyer} target="_blank" rel="noreferrer" className="block rounded-lg border border-sand-200 bg-ivory-50 p-2 hover:border-pine-500">
                <img src={displayFlyer} alt={`${st.org.name} donation flyer`} className="max-h-96 w-full object-contain rounded" />
              </a>
            </div>
          )}
          <div className="mt-4 rounded-lg border border-sand-200 bg-ivory-50 p-3.5 space-y-2 text-xs">
            <p className="font-semibold text-ink flex items-center gap-1.5"><ShieldCheck size={14} className="text-pine-700" /> Anti-fraud transparency checks</p>
            <ul className="space-y-1.5 text-muted">
              <li className="flex items-center gap-2">
                <Badge tone={st.org.verification === 'verified' ? 'green' : 'gold'}>{st.org.verification === 'verified' ? 'Passed' : 'Pending'}</Badge>
                <span>IftarLink human leadership &amp; institutional review</span>
              </li>
              {hasBank && (
                <li className="flex items-center gap-2">
                  <Badge tone={nameMatch.status === 'match' ? 'green' : 'gold'}>{nameMatch.status === 'match' ? 'Matched' : 'Caution'}</Badge>
                  <span>{nameMatch.label}</span>
                </li>
              )}
              {vp?.imamName && (
                <li className="flex items-center gap-2">
                  <Badge tone="green">Listed</Badge>
                  <span>Lead contact: {vp.imamName}{vp.treasurerName ? ` · 2nd officer: ${vp.treasurerName}` : ''}</span>
                </li>
              )}
              {vp?.mapsUrl && (
                <li className="flex items-center gap-2">
                  <Badge tone="green">Location</Badge>
                  <a href={vp.mapsUrl} target="_blank" rel="noreferrer" className="text-pine-700 font-semibold hover:underline">Verify physical mosque/venue on Google Maps</a>
                </li>
              )}
            </ul>
          </div>
          <div className="mt-3"><Alert tone="warn" title="Stay safe">Before sending any money, call the official number below to confirm these details. We will never ask for payment through a private chat.</Alert></div>
        </section>

        <section className="bg-white rounded-xl border border-sand-200 shadow-card p-5">
          <h2 className="text-2xl font-semibold">Official contact</h2>
          <p className="text-sm mt-2">{e.contact}</p>
          <p className="text-sm text-muted">{st.org.email}</p>
          <div className="flex gap-2 mt-3">{st.org.phone && <a href={`tel:${st.org.phone.replace(/\s+/g, '')}`} className="inline-flex items-center gap-2 min-h-10 px-4 py-2 rounded-full border border-sand-300 bg-white text-sm font-semibold hover:bg-ivory-50"><Phone size={15} />Call</a>}</div>
        </section>

        <section className="text-center">
          <p className="font-semibold mb-3">Help spread the word</p>
          <div className="flex flex-wrap gap-2.5 justify-center"><a target="_blank" rel="noreferrer" href={`https://wa.me/?text=${encodeURIComponent(text)}`} className="inline-flex items-center gap-2 min-h-12 px-5 sm:px-6 py-2.5 rounded-full bg-[#1f8f4f] hover:bg-[#177a42] text-white text-sm sm:text-base font-semibold"><WhatsAppIcon size={17} />Share on WhatsApp</a>
            <Button size="lg" variant="secondary" onClick={() => { navigator.clipboard?.writeText(url); toast('Link copied') }}><Copy size={16} />Copy link</Button></div>
        </section>
        <p className="text-xs text-muted text-center leading-relaxed"><Lock size={12} className="inline mr-1" />Your details are only seen by the organisers. Pages never show donor names, phone numbers or amounts.</p>
      </div>

      <div className="fixed bottom-0 inset-x-0 bg-white/95 backdrop-blur border-t border-sand-200 px-4 pt-3.5 pb-safe shadow-[0_-8px_24px_-12px_rgb(11_43_35/0.12)] z-30"><div className="max-w-2xl mx-auto flex gap-3">
        <Button className="flex-1 min-w-0" size="lg" disabled={!!closed} onClick={() => document.getElementById('needs')?.scrollIntoView({ behavior: 'smooth' })}><HandHeart size={18} />Pledge items</Button>
        <Button size="lg" variant="secondary" disabled={!!closed} onClick={() => setVol(true)}>Volunteer</Button></div></div>

      {pledge && <PledgeSheet req={pledge} onClose={() => setPledge(null)} />}
      {vol && <VolunteerSheet eventId={e.id} onClose={() => setVol(false)} />}
      <Modal open={report} onClose={closeReport} title="Report this page" desc="Tell us if something looks suspicious or the organisation’s details are wrong."
        footer={<><Button variant="secondary" onClick={closeReport}>Cancel</Button><Button variant="danger" onClick={submitReport}>Send report</Button></>}>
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
  const st = useStore(); const toast = useToast()
  const c = st.contributions.find((x) => x.id === cid)
  const [mode, setMode] = useState<'' | 'change' | 'postpone' | 'withdraw'>(''); const [note, setNote] = useState(''); const [sent, setSent] = useState(false)
  const r = c && st.requirements.find((x) => x.id === c.reqId)
  return (
    <div className="min-h-screen bg-ivory-100"><header className="bg-white border-b border-sand-200"><div className="max-w-xl mx-auto px-4 h-14 flex items-center"><Logo /></div></header>
      <div className="max-w-xl mx-auto p-4 py-8 space-y-5">
        {!c || !r ? <EmptyState icon={<AlertTriangle size={22} />} title="This link has expired or is not valid" desc="Management links are private and expire after Ramadan. Please contact the organisers directly." action={<Button to={`/e/${eventId}`}>Back to the event</Button>} /> : <>
          <h1 className="text-3xl font-semibold">Your pledge</h1>
          <div className="bg-white border border-sand-200 rounded-xl p-5 space-y-3">
            <p className="text-sm text-muted">{st.org.name} · {st.eventName(c.eventId)}</p>
            <p className="font-display text-2xl font-semibold">{fmt(c.qty)} {r.unit} of {r.item.toLowerCase()}</p>
            <div className="flex gap-2 flex-wrap"><Badge tone={c.status === 'confirmed' ? 'blue' : 'gold'} dot>{c.status === 'confirmed' ? 'Confirmed by organisers' : c.status === 'withdrawn' ? 'Withdrawn' : c.status === 'changed' ? 'Change requested' : 'Awaiting organiser confirmation'}</Badge><Badge tone={c.received ? 'solid' : 'neutral'} dot>{c.received ? 'Received' : 'Not yet received'}</Badge></div>
            <p className="text-xs text-muted">“Pledged” means you have offered. It becomes “Received” only when the organisers record that it arrived.</p>
          </div>
          {sent ? <Alert tone="success" title="Message sent to the organisers">They will contact you to make alternative arrangements. Nothing is changed until they confirm.</Alert> : c.status === 'withdrawn' ? null : (
            <div className="bg-white border border-sand-200 rounded-xl p-5 space-y-4">
              <h2 className="font-semibold text-lg">Need to make a change?</h2>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">{([['change', 'Change amount'], ['postpone', 'Postpone'], ['withdraw', 'Withdraw']] as const).map(([v, l]) => <button key={v} onClick={() => setMode(v)} className={cn('rounded-md border p-2.5 text-sm font-semibold', mode === v ? 'border-pine-700 bg-pine-50' : 'border-sand-300')}>{l}</button>)}</div>
              {mode && <><Field label="Tell the organisers more" hint="For example the new amount or date. They will follow up using the contact details you gave."><Textarea value={note} onChange={(e) => setNote(e.target.value)} /></Field>
                <Button variant={mode === 'withdraw' ? 'danger' : 'primary'} className="w-full" onClick={() => { st.updateContribution(c.id, { status: mode === 'withdraw' ? 'withdrawn' : 'changed', note: `Contributor asked to ${mode}. ${note}` }, `A contributor asked to ${mode === 'change' ? 'change' : mode} a pledge for ${st.eventName(c.eventId)}`); setSent(true); toast('Organisers notified') }}>Send to organisers</Button></>}
            </div>)}
          <Button variant="ghost" to={`/e/${eventId}`}>← Back to the event page</Button></>}
      </div></div>
  )
}
