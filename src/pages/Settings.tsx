import { useState, type ChangeEvent } from 'react'
import { ArrowRight, BadgeCheck, Check, Circle, HeartHandshake, Lock, Plus, ShieldCheck, Upload } from 'lucide-react'
import { Alert, Avatar, Badge, Button, Card, CardHeader, Checkbox, ConfirmDialog, Field, Input, Menu, Modal, PageHeader, Select, StatusBadge, Tabs, Textarea, Toggle, cn, useToast } from '../components/ui'
import { useStore } from '../lib/store'
import { readLogoFile } from '../lib/api'
import { MODULES } from '../lib/data'

function Profile() {
  const st = useStore(); const toast = useToast()
  const [f, setF] = useState({ name: st.org.name, address: st.org.address, phone: st.org.phone, email: st.org.email, country: st.org.country, timezone: st.org.timezone, currency: st.org.currency, locale: st.org.locale, logoUrl: st.org.logoUrl || '', about: 'A community mosque and learning centre serving Surulere and surrounding areas since 1994. (Demonstration text.)', showAddress: true, showPhone: true })
  const [err, setErr] = useState<Record<string, string>>({})
  const save = () => {
    const n: Record<string, string> = {}
    if (!f.name.trim()) n.name = 'Organisation name is required'
    if (!/^\S+@\S+\.\S+$/.test(f.email)) n.email = 'Enter a valid email address'
    setErr(n); if (Object.keys(n).length) return toast('Please fix the highlighted fields', 'error')
    st.updateOrg({ name: f.name, address: f.address, phone: f.phone, email: f.email, country: f.country, timezone: f.timezone, currency: f.currency, locale: f.locale, logoUrl: f.logoUrl }); toast('Organisation profile saved')
  }
  return (
    <div className="grid lg:grid-cols-3 gap-6">
      <div className="lg:col-span-2 space-y-6">
        <Card><CardHeader title="Organisation profile" desc="Shown on public event pages so contributors know who is asking." />
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-4">
              {f.logoUrl ? (
                <img src={f.logoUrl} alt={f.name} className="size-16 rounded-lg object-cover border border-sand-200 bg-white shrink-0" />
              ) : (
                <span className="size-16 rounded-lg bg-gold-400 text-pine-950 font-display text-2xl font-bold flex items-center justify-center shrink-0">{f.name.trim()[0] ?? 'A'}</span>
              )}
              <div className="flex flex-wrap items-center gap-2">
                <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white border border-sand-300 text-xs font-semibold text-ink hover:bg-ivory-50 cursor-pointer">
                  <Upload size={14} />
                  {f.logoUrl ? 'Change logo' : 'Upload logo'}
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    className="sr-only"
                    onChange={async (e: ChangeEvent<HTMLInputElement>) => {
                      const file = e.target.files?.[0]
                      e.target.value = ''
                      if (!file) return
                      try {
                        const url = await readLogoFile(file)
                        setF((prev) => ({ ...prev, logoUrl: url }))
                        toast('Logo uploaded — click Save changes to keep it')
                      } catch (ex) {
                        toast(ex instanceof Error ? ex.message : 'Invalid image file', 'error')
                      }
                    }}
                  />
                </label>
                {f.logoUrl && (
                  <Button type="button" variant="ghost" size="sm" onClick={() => setF((prev) => ({ ...prev, logoUrl: '' }))}>
                    Remove
                  </Button>
                )}
              </div>
            </div>
            <Field label="Organisation name" required error={err.name}><Input value={f.name} invalid={!!err.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
            <Field label="About" hint="Two or three sentences for first-time visitors."><Textarea value={f.about} onChange={(e) => setF({ ...f, about: e.target.value })} /></Field>
            <Field label="Address" required><Input value={f.address} onChange={(e) => setF({ ...f, address: e.target.value })} /></Field>
          </div></Card>
        <Card><CardHeader title="Official contact details" desc="Contributors are told to verify any payment details with these official contacts." />
          <div className="grid sm:grid-cols-2 gap-4">
            <Field label="Phone / WhatsApp" required><Input type="tel" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} /></Field>
            <Field label="Email" required error={err.email}><Input type="email" value={f.email} invalid={!!err.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></Field>
            <Field label="Country" required><Select value={f.country} onChange={(e) => setF({ ...f, country: e.target.value })}><option>Nigeria</option><option>Ghana</option><option>United Kingdom</option><option>Other</option></Select></Field>
            <Field label="Locale" required><Select value={f.locale} onChange={(e) => setF({ ...f, locale: e.target.value })}><option value="en-NG">en-NG (English · Nigeria)</option><option value="en-GH">en-GH (English · Ghana)</option><option value="en-GB">en-GB (English · UK)</option></Select></Field>
            <Field label="Timezone" required><Select value={f.timezone} onChange={(e) => setF({ ...f, timezone: e.target.value })}><option>Africa/Lagos</option><option>Africa/Accra</option><option>Europe/London</option></Select></Field>
            <Field label="Currency" required><Select value={f.currency} onChange={(e) => setF({ ...f, currency: e.target.value })}><option value="NGN">NGN (₦)</option><option value="GHS">GHS</option><option value="GBP">GBP</option></Select></Field>
          </div></Card>
        <div className="flex justify-end"><Button size="lg" onClick={save}>Save changes</Button></div>
      </div>
      <Card className="h-fit space-y-4"><CardHeader title="Public visibility" desc="Choose what appears on public pages." />
        <Toggle checked={f.showAddress} onChange={(v) => setF({ ...f, showAddress: v })} label="Show address" desc="Turn off if the venue should not be public." />
        <Toggle checked={f.showPhone} onChange={(v) => setF({ ...f, showPhone: v })} label="Show official phone" />
        <Toggle checked={false} onChange={() => toast('Public donor acknowledgement stays off by default. Contributors can only opt in themselves.')} label="Public donor acknowledgement" desc="Off. Contributors can only opt in themselves." />
      </Card>
    </div>
  )
}

function InviteModal({ onClose }: { onClose: () => void }) {
  const st = useStore(); const toast = useToast()
  const [f, setF] = useState({ email: '', name: '', roleId: 'member', modules: [] as string[] }); const [err, setErr] = useState('')
  const submit = () => {
    if (!/^\S+@\S+\.\S+$/.test(f.email)) return setErr('Enter a valid email address')
    st.addMember({ name: f.name, email: f.email, roleId: f.roleId, status: 'invited', modules: f.roleId === 'owner' ? MODULES : f.modules }); toast(`Invitation sent to ${f.email}`); onClose()
  }
  return (
    <Modal open onClose={onClose} wide title="Invite a team member" desc="They will receive an email link to join this workspace."
      footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button onClick={submit}>Send invitation</Button></>}>
      <div className="grid sm:grid-cols-2 gap-4">
        <Field label="Email address" required error={err}><Input type="email" value={f.email} invalid={!!err} placeholder="committee@mosque.org" onChange={(e) => { setF({ ...f, email: e.target.value }); setErr('') }} /></Field>
        <Field label="Name" hideOptional><Input value={f.name} placeholder="e.g. Ustadh Kamal Ojo" onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
      </div>
      <Field label="Role" required hint={st.roles.find((r) => r.id === f.roleId)?.desc}><Select value={f.roleId} onChange={(e) => setF({ ...f, roleId: e.target.value })}>{st.roles.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</Select></Field>
      <div className="rounded-[12px] bg-ivory-50 border border-sand-200 p-4">
        <p className="text-sm font-semibold mb-3">Areas of responsibility <span className="text-faint font-normal">(optional)</span></p>
        <div className="grid sm:grid-cols-2 gap-2.5">{MODULES.map((m) => <Checkbox key={m} checked={f.modules.includes(m)} onChange={(v) => setF({ ...f, modules: v ? [...f.modules, m] : f.modules.filter((x) => x !== m) })} label={m} />)}</div>
      </div>
    </Modal>
  )
}

function Team() {
  const st = useStore(); const toast = useToast()
  const [inv, setInv] = useState(false); const [rm, setRm] = useState<string | null>(null)
  return (
    <div>
      <div className="flex justify-between items-center mb-4 flex-wrap gap-2"><p className="text-sm text-muted max-w-xl">One person can hold several responsibilities. Roles control what each person can see and change; assign module responsibilities to share the work.</p><Button onClick={() => setInv(true)}><Plus size={16} />Invite member</Button></div>
      <Card pad={false}><ul className="divide-y divide-sand-200">
        {st.members.map((m) => {
          const role = st.roles.find((r) => r.id === m.roleId)
          return (
            <li key={m.id} className="p-4 flex flex-wrap items-center gap-x-4 gap-y-3">
              <Avatar name={m.name || m.email} /><div className="flex-1 min-w-0"><p className="font-semibold truncate">{m.name || m.email}</p><p className="text-[13px] text-muted truncate">{m.email}</p>
                {m.modules.length > 0 && m.roleId !== 'owner' && <p className="text-xs text-muted mt-1">Responsible for: {m.modules.join(', ')}</p>}</div>
              <div className="w-full sm:w-52"><Select aria-label={`Role for ${m.name || m.email}`} value={m.roleId} disabled={m.roleId === 'owner'} onChange={(e) => { st.updateMember(m.id, { roleId: e.target.value }, `${m.name || m.email} role changed to ${st.roles.find((r) => r.id === e.target.value)?.name}`); toast('Role updated') }}>{st.roles.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</Select></div>
              <StatusBadge status={m.status} />
              {m.roleId !== 'owner' ? <Menu items={[...(m.status === 'invited' ? [{ label: 'Resend invitation', onClick: () => toast('Invitation resent') }] : []), { label: 'Remove from workspace', danger: true, onClick: () => setRm(m.id) }]} trigger={<span className="text-sm font-semibold text-pine-700 px-2 py-1.5 block">Manage</span>} /> : <span className="w-[72px]" />}
              {role?.id === 'amir' && <p className="w-full text-xs text-muted pl-12">Oversight role: read-only by default; approvals can be added in permissions.</p>}
            </li>
          )
        })}
      </ul></Card>
      {inv && <InviteModal onClose={() => setInv(false)} />}
      <ConfirmDialog open={!!rm} onClose={() => setRm(null)} title="Remove this person?" confirmLabel="Remove from workspace" onConfirm={() => { st.removeMember(rm!); toast('Member removed') }}><p>They will immediately lose access to the workspace. Their past actions stay in the activity log.</p></ConfirmDialog>
    </div>
  )
}

function Roles() {
  const st = useStore(); const toast = useToast(); const [add, setAdd] = useState(false); const [n, setN] = useState(''); const [d, setD] = useState('')
  return (
    <div>
      <Alert tone="info" title="Permissions are enforced on the server">Hiding a button is never the only protection. Anyone without access cannot read or change those records, even by other means.</Alert>
      <div className="flex justify-between items-center my-4"><h3 className="font-semibold text-lg">Role permissions</h3><Button variant="secondary" size="sm" onClick={() => setAdd(true)}><Plus size={15} />Create custom role</Button></div>
      <Card pad={false} className="overflow-x-auto no-scrollbar"><table className="w-full text-sm min-w-[760px]">
        <thead><tr className="text-left text-xs uppercase tracking-wide text-muted border-b border-sand-200"><th className="px-5 py-3 font-semibold">Area</th>{st.roles.map((r) => <th key={r.id} className="px-3 py-3 font-semibold normal-case text-[13px] text-ink">{r.name}<span className="block font-normal text-xs text-muted max-w-40">{r.desc}</span></th>)}</tr></thead>
        <tbody className="divide-y divide-sand-200">{MODULES.map((m) => (
          <tr key={m}><td className="px-5 py-3 font-semibold">{m}</td>{st.roles.map((r) => (
            <td key={r.id} className="px-3 py-2"><Select aria-label={`${r.name}: ${m}`} disabled={r.id === 'owner'} className="!h-9 !text-[13px]" value={r.perms[m]} onChange={(e) => { st.setPerm(r.id, m, e.target.value as 'none'); toast('Permission updated') }}><option value="none">No access</option><option value="view">View only</option><option value="manage">Manage</option></Select></td>))}</tr>
        ))}</tbody></table></Card>
      <Modal open={add} onClose={() => setAdd(false)} title="Create custom role" desc="Start with no access, then grant what this role needs."
        footer={<><Button variant="secondary" onClick={() => setAdd(false)}>Cancel</Button><Button onClick={() => { if (!n.trim()) return toast('Give the role a name', 'error'); st.addRole(n, d); setN(''); setD(''); setAdd(false); toast('Role created. Set its permissions in the table.') }}>Create role</Button></>}>
        <Field label="Role name" required><Input value={n} onChange={(e) => setN(e.target.value)} placeholder="e.g. Treasurer, Women’s coordinator" /></Field>
        <Field label="Description" hideOptional><Textarea value={d} placeholder="Briefly describe what this role oversees" onChange={(e) => setD(e.target.value)} /></Field></Modal>
    </div>
  )
}

function Notifications() {
  const toast = useToast()
  const [s, setS] = useState({ pledge: true, volunteer: true, late: true, change: true, digest: false, wa: false })
  const set = (k: keyof typeof s) => (v: boolean) => { setS({ ...s, [k]: v }); toast('Preference saved') }
  return (
    <div className="max-w-2xl space-y-6">
      <Card><CardHeader title="Email notifications" desc="Sent to your account email. IftarLink only emails contributors who supplied an address and agreed." />
        <div className="space-y-5 divide-y divide-sand-200 [&>*:not(:first-child)]:pt-5">
          <Toggle checked={s.pledge} onChange={set('pledge')} label="New pledges" desc="When someone pledges food or supplies on a public page." />
          <Toggle checked={s.volunteer} onChange={set('volunteer')} label="New volunteer sign-ups" />
          <Toggle checked={s.late} onChange={set('late')} label="Late or at-risk deliveries and tasks" />
          <Toggle checked={s.change} onChange={set('change')} label="Requests to change or withdraw a commitment" desc="Recommended. These need an alternative arrangement." />
          <Toggle checked={s.digest} onChange={set('digest')} label="Daily readiness summary" desc="Each morning at 8:00 AM Africa/Lagos time." />
        </div></Card>
      <Card><CardHeader title="WhatsApp" /><Toggle checked={s.wa} onChange={set('wa')} label="Automatic WhatsApp reminders" desc="Not available yet. For now, use the share links and ready-made message text on each event." />
        <p className="mt-3 text-xs text-muted">A notification being sent does not mean it was read or that a commitment will be fulfilled.</p></Card>
    </div>
  )
}

function Verification() {
  const st = useStore(); const toast = useToast()
  const v = st.org.verification
  const steps = [['Organisation identity', 'Registered name and address provided'], ['Official contacts', 'Phone and email confirmed by a code'], ['Leadership confirmation', 'Imam, Amir or board member confirms authority'], ['Review by IftarLink', 'A person reviews the details']]
  return (
    <div className="max-w-2xl space-y-6">
      <Card>
        <div className="flex items-start justify-between gap-3 mb-4"><div><h3 className="text-[17px] font-semibold">Verification status</h3><p className="text-sm text-muted mt-0.5">A verified badge appears on public pages only after a real review.</p></div>
          <Badge tone={v === 'verified' ? 'solid' : v === 'in_review' ? 'gold' : 'neutral'}>{v === 'verified' ? 'Verified' : v === 'in_review' ? 'In review' : 'Not verified'}</Badge></div>
        <ol className="space-y-3.5">{steps.map(([t, d], i) => { const done = i < 2 || (v === 'verified'); const active = !done && i === (v === 'in_review' ? 2 : 0) ; return (
          <li key={t} className="flex gap-3"><span className={cn('size-6 rounded-full flex items-center justify-center shrink-0 mt-0.5', done ? 'bg-pine-700 text-white' : active ? 'bg-gold-100 text-gold-700' : 'bg-sand-200 text-faint')}>{done ? <Check size={14} /> : <Circle size={10} />}</span>
            <div><p className="text-sm font-semibold">{t}</p><p className="text-[13px] text-muted">{done ? d : active ? 'Waiting. We will email you.' : d}</p></div></li>) })}</ol>
        {v === 'in_review' && <Alert tone="info" title="Under review">Your public pages do not show a verified badge yet. Most reviews take a few working days.</Alert>}
        {v === 'unverified' && <Button className="mt-5" onClick={() => { st.updateOrg({ verification: 'in_review' }); toast('Submitted for review') }}>Submit for verification</Button>}
      </Card>
      <Card><CardHeader title="Safe payment instructions" desc="Shown on public pages when you ask for financial support." />
        <div className="rounded-md bg-ivory-100 p-4 text-sm space-y-1"><p><b>Bank:</b> {st.org.bank.bank}</p><p><b>Account name:</b> {st.org.bank.name}</p><p><b>Account number:</b> {st.org.bank.number}</p><p className="text-xs text-muted pt-1">Demonstration details, not a real account.</p></div>
        <p className="text-sm text-muted mt-3 flex gap-2"><ShieldCheck size={16} className="shrink-0 mt-0.5 text-pine-700" />Public pages warn visitors to confirm these details with the official contact number before sending money.</p></Card>
    </div>
  )
}

function PlanAccess() {
  const st = useStore()
  const p = st.org.plan
  const tierLabel = p.tier === 'free' ? 'Free · Pilot' : p.tier === 'pro' ? 'Pro' : 'Enterprise'
  const statusLabel = p.status === 'active' ? 'Active' : p.status === 'trial' ? 'Trial' : 'Sponsored'
  return (
    <div className="max-w-2xl space-y-6">
      <Card>
        <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
          <div>
            <h3 className="text-[17px] font-semibold">Workspace plan & entitlements</h3>
            <p className="text-sm text-muted mt-0.5">Essential coordination is free for mosques and communities at launch.</p>
          </div>
          <div className="flex items-center gap-2">
            <Badge tone="green">{tierLabel}</Badge>
            <Badge tone="solid">{statusLabel}</Badge>
          </div>
        </div>
        <ul className="space-y-3 text-sm text-muted border-t border-sand-200 pt-4">
          <li className="flex gap-2.5"><ShieldCheck size={16} className="text-pine-700 shrink-0 mt-0.5" /><span><b className="text-ink">Operational records stay independent:</b> Organisation data and team membership are kept independent of subscription status so billing changes never erase or corrupt your records.</span></li>
          <li className="flex gap-2.5"><Lock size={16} className="text-pine-700 shrink-0 mt-0.5" /><span><b className="text-ink">Server-side entitlement enforcement:</b> Plan capabilities and permissions are enforced on the server, never just by hiding interface controls.</span></li>
          <li className="flex gap-2.5"><Check size={16} className="text-pine-700 shrink-0 mt-0.5" /><span><b className="text-ink">Safety, privacy & export never paywalled:</b> Core privacy defaults, security controls and data exports remain accessible on every plan.</span></li>
          <li className="flex gap-2.5"><Check size={16} className="text-pine-700 shrink-0 mt-0.5" /><span><b className="text-ink">Separate from charitable records:</b> Any future subscription invoices are strictly separated from charitable contribution records, and IftarLink does not take a cut of donations.</span></li>
        </ul>
        <div className="mt-5 pt-4 border-t border-sand-200 flex flex-wrap items-center justify-between gap-3">
          <span className="text-xs text-muted">Proposed future tiers (Free, Pro, Enterprise) have no approved prices until pilot validation completes.</span>
          <Button variant="secondary" size="sm" to="/plans">View proposed future tiers <ArrowRight size={14} /></Button>
        </div>
      </Card>
      <Card>
        <CardHeader title="Sponsored access" desc="Support from foundations, donors or corporate partners." />
        <div className="rounded-md bg-ivory-100 p-4 text-sm flex gap-3">
          <HeartHandshake size={18} className="text-pine-700 shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold text-ink">{p.sponsoredBy ? `Sponsored by ${p.sponsoredBy}` : 'No active external sponsor on this workspace'}</p>
            <p className="text-muted mt-1 leading-relaxed">A donor, foundation or corporate partner may underwrite a future paid tier for an organisation without ever gaining access to the organisation’s private workspace, donor identities or individual giving records.</p>
          </div>
        </div>
      </Card>
    </div>
  )
}

function Log() {
  const st = useStore()
  return <Card><CardHeader title="Activity log" desc="Important changes to membership, records and requirements." />
    <ol className="divide-y divide-sand-200">{st.activity.map((a) => <li key={a.id} className="py-3 flex flex-col sm:flex-row sm:justify-between gap-1 sm:gap-4 text-sm"><span>{a.text}</span><span className="text-xs sm:text-sm text-muted whitespace-nowrap">{a.time}</span></li>)}</ol></Card>
}

export function SettingsPage() {
  const [tab, setTab] = useState('profile')
  const st = useStore()
  return (
    <div>
      <PageHeader title="Organisation Settings" desc={st.org.name} actions={<Badge tone={st.org.verification === 'verified' ? 'solid' : 'gold'}><BadgeCheck size={13} />{st.org.verification === 'verified' ? 'Verified' : 'Verification in review'}</Badge>} />
      <Tabs value={tab} onChange={setTab} tabs={[{ value: 'profile', label: 'Profile & contacts' }, { value: 'team', label: 'Team', count: st.members.length }, { value: 'roles', label: 'Roles & permissions' }, { value: 'notif', label: 'Notifications' }, { value: 'verify', label: 'Verification' }, { value: 'plan', label: 'Plan & access' }, { value: 'log', label: 'Activity log' }]} />
      {tab === 'profile' && <Profile />}{tab === 'team' && <Team />}{tab === 'roles' && <Roles />}{tab === 'notif' && <Notifications />}{tab === 'verify' && <Verification />}{tab === 'plan' && <PlanAccess />}{tab === 'log' && <Log />}
    </div>
  )
}
