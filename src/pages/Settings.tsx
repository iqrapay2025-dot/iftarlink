import { useEffect, useRef, useState, type ChangeEvent } from 'react'
import { ArrowRight, BadgeCheck, Bell, Check, Circle, Copy, Download, ExternalLink, HeartHandshake, Lock, Plus, ShieldCheck, Upload } from 'lucide-react'
import { AddressAutocomplete } from '../components/AddressAutocomplete'
import { FlyerCropModal } from '../components/FlyerCropModal'
import { Alert, Avatar, Badge, Button, Card, CardHeader, Checkbox, ConfirmDialog, EmptyState, Field, Input, Menu, Modal, PageHeader, Select, StatusBadge, Tabs, Textarea, Toggle, WhatsAppIcon, cn, useToast } from '../components/ui'
import { useStore } from '../lib/store'
import { resolvePrivateAssetUrl, syncApi, uploadOrgAsset } from '../lib/api'
import { MODULES, fmtDate } from '../lib/data'
import { geocodeAddressOnce, NIGERIAN_STATES, normalizeNigerianState, parseCoordsFromMapsUrl } from '../lib/locations'
import { disablePushNotifications, enablePushNotifications, getCurrentPushSubscription, getStoredPushAudience, isIosSafariWithoutStandalone, isPushSupported, sendTestPushNotification } from '../lib/push'
import { checkAccountNameMatch } from '../lib/trust'

function Profile() {
  const st = useStore(); const toast = useToast()
  const dirtyRef = useRef(false)
  const [f, setF] = useState({
    name: st.org.name,
    address: st.org.address,
    city: st.org.city || '',
    state: st.org.verificationProof?.state || normalizeNigerianState(st.org.city) || '',
    lat: st.org.verificationProof?.lat,
    lng: st.org.verificationProof?.lng,
    mapsUrl: st.org.verificationProof?.mapsUrl || '',
    phone: st.org.phone,
    email: st.org.email,
    country: st.org.country,
    timezone: st.org.timezone,
    currency: st.org.currency,
    locale: st.org.locale,
    logoUrl: st.org.logoUrl || '',
    flyerUrl: st.org.flyerUrl || '',
    about: '',
    showAddress: true,
    showPhone: true,
  })
  const [bank, setBank] = useState({ bank: st.org.bank.bank || '', name: st.org.bank.name || '', number: st.org.bank.number || '' })
  const [pendingFlyer, setPendingFlyer] = useState<File | null>(null)
  const [uploadingFlyer, setUploadingFlyer] = useState(false)
  const [err, setErr] = useState<Record<string, string>>({})
  useEffect(() => {
    if (dirtyRef.current) return
    setF((prev) => ({
      ...prev,
      name: st.org.name,
      address: st.org.address,
      city: st.org.city || '',
      state: st.org.verificationProof?.state || normalizeNigerianState(st.org.city) || '',
      lat: st.org.verificationProof?.lat,
      lng: st.org.verificationProof?.lng,
      mapsUrl: st.org.verificationProof?.mapsUrl || '',
      phone: st.org.phone,
      email: st.org.email,
      country: st.org.country,
      timezone: st.org.timezone,
      currency: st.org.currency,
      locale: st.org.locale,
      logoUrl: st.org.logoUrl || '',
      flyerUrl: st.org.flyerUrl || '',
    }))
    setBank({ bank: st.org.bank.bank || '', name: st.org.bank.name || '', number: st.org.bank.number || '' })
  }, [st.org])
  const mark = () => { dirtyRef.current = true }
  const nameMatch = checkAccountNameMatch(f.name, bank.name)
  const save = async () => {
    const n: Record<string, string> = {}
    if (!f.name.trim()) n.name = 'Organisation name is required'
    if (!/^\S+@\S+\.\S+$/.test(f.email)) n.email = 'Enter a valid email address'
    if (!bank.bank.trim()) n.bankName = 'Enter the bank name'
    if (!bank.number.trim()) n.bankNumber = 'Enter the receiving account number'
    if (!bank.name.trim()) n.bankAccountName = 'Enter the organisation account name'
    setErr(n); if (Object.keys(n).length) return toast('Please fix the highlighted fields', 'error')

    let nextLat = f.lat
    let nextLng = f.lng
    let nextMaps = f.mapsUrl.trim()
    if ((nextLat === undefined || nextLng === undefined) && nextMaps) {
      const parsed = parseCoordsFromMapsUrl(nextMaps)
      if (parsed) { nextLat = parsed.lat; nextLng = parsed.lng }
    }
    const cityVal = f.city.trim() || f.state || st.org.city || ''
    if ((nextLat === undefined || nextLng === undefined) && (f.address.trim() || cityVal)) {
      const hit = await geocodeAddressOnce(f.address, [cityVal, f.state].filter(Boolean).join(', '), f.country).catch(() => null)
      if (hit) {
        nextLat = hit.lat
        nextLng = hit.lng
        if (!nextMaps) nextMaps = hit.mapsUrl
      }
    }

    const numberChanged = bank.number.trim() && bank.number.trim() !== st.org.bank.number.trim()
    const resetVerify = st.org.verification === 'verified' && Boolean(numberChanged)
    dirtyRef.current = false
    st.updateOrg({
      name: f.name,
      address: f.address,
      city: cityVal,
      phone: f.phone,
      email: f.email,
      country: f.country,
      timezone: f.timezone,
      currency: f.currency,
      locale: f.locale,
      logoUrl: f.logoUrl,
      flyerUrl: f.flyerUrl,
      bank: { bank: bank.bank.trim(), name: bank.name.trim(), number: bank.number.trim() },
      verificationProof: {
        ...st.org.verificationProof,
        state: f.country === 'Nigeria' ? (f.state || normalizeNigerianState(cityVal)) : '',
        mapsUrl: nextMaps,
        ...(typeof nextLat === 'number' && typeof nextLng === 'number' ? { lat: nextLat, lng: nextLng } : {}),
      },
      ...(resetVerify ? { verification: 'in_review' as const } : {}),
    })
    toast(resetVerify ? 'Saved — verification reset to In Review because account number changed' : 'Organisation profile, flyer & bank details saved')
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
                        const url = await uploadOrgAsset(file, 'logo', st.orgId)
                        dirtyRef.current = true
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
            <Field label="Organisation name" required error={err.name}><Input value={f.name} invalid={!!err.name} onChange={(e) => { mark(); setF({ ...f, name: e.target.value }) }} /></Field>
            <Field label="About" hint="Two or three sentences for first-time visitors."><Textarea value={f.about} onChange={(e) => { mark(); setF({ ...f, about: e.target.value }) }} /></Field>
            <div className="grid sm:grid-cols-2 gap-4">
              {f.country === 'Nigeria' && (
                <Field label="State">
                  <Select
                    value={f.state}
                    onChange={(e) => {
                      mark()
                      const nextState = e.target.value
                      setF((prev) => ({
                        ...prev,
                        state: nextState,
                        city: prev.city || nextState,
                        lat: undefined,
                        lng: undefined,
                      }))
                    }}
                  >
                    <option value="">Select state…</option>
                    {NIGERIAN_STATES.map((ns) => (
                      <option key={ns.name} value={ns.name}>{ns.name}</option>
                    ))}
                  </Select>
                </Field>
              )}
              <Field label="City or area" className={f.country !== 'Nigeria' ? 'sm:col-span-2' : ''}>
                <Input
                  value={f.city}
                  onChange={(e) => {
                    mark()
                    setF((prev) => ({ ...prev, city: e.target.value, lat: undefined, lng: undefined }))
                  }}
                  placeholder={f.country === 'Nigeria' ? 'e.g. Wuse II, Surulere, Ikeja' : 'City or town'}
                />
              </Field>
            </div>
            <AddressAutocomplete
              address={f.address}
              country={f.country}
              mapsUrl={f.mapsUrl}
              hint="Shown on public pages if enabled. Picking a suggestion automatically saves your location for Near Me discovery."
              onChangeAddress={(v) => {
                mark()
                setF((prev) => ({ ...prev, address: v, lat: undefined, lng: undefined }))
              }}
              onPickSuggestion={(sug) => {
                mark()
                const matchedState = normalizeNigerianState(sug.state || sug.city)
                setF((prev) => ({
                  ...prev,
                  address: sug.address || prev.address,
                  city: sug.city || prev.city,
                  state: prev.country === 'Nigeria' ? (matchedState || prev.state) : prev.state,
                  lat: sug.lat,
                  lng: sug.lng,
                  mapsUrl: sug.mapsUrl,
                }))
              }}
              onChangeMapsUrl={(url) => {
                mark()
                const parsed = parseCoordsFromMapsUrl(url)
                setF((prev) => ({ ...prev, mapsUrl: url, lat: parsed?.lat, lng: parsed?.lng }))
              }}
              onPinCoords={(lat, lng, url) => {
                mark()
                setF((prev) => ({ ...prev, lat, lng, mapsUrl: url }))
              }}
            />
          </div></Card>
        <Card><CardHeader title="Official contact details" desc="Contributors are told to verify any payment details with these official contacts." />
          <div className="grid sm:grid-cols-2 gap-4">
            <Field label="Phone / WhatsApp" required><Input type="tel" value={f.phone} onChange={(e) => { mark(); setF({ ...f, phone: e.target.value }) }} /></Field>
            <Field label="Email" required error={err.email}><Input type="email" value={f.email} invalid={!!err.email} onChange={(e) => { mark(); setF({ ...f, email: e.target.value }) }} /></Field>
            <Field label="Country" required><Select value={f.country} onChange={(e) => { mark(); setF({ ...f, country: e.target.value }) }}><option>Nigeria</option><option>Ghana</option><option>United Kingdom</option><option>Other</option></Select></Field>
            <Field label="Locale" required><Select value={f.locale} onChange={(e) => { mark(); setF({ ...f, locale: e.target.value }) }}><option value="en-NG">en-NG (English · Nigeria)</option><option value="en-GH">en-GH (English · Ghana)</option><option value="en-GB">en-GB (English · UK)</option></Select></Field>
            <Field label="Timezone" required><Select value={f.timezone} onChange={(e) => { mark(); setF({ ...f, timezone: e.target.value }) }}><option>Africa/Lagos</option><option>Africa/Accra</option><option>Europe/London</option></Select></Field>
            <Field label="Currency" required><Select value={f.currency} onChange={(e) => { mark(); setF({ ...f, currency: e.target.value }) }}><option value="NGN">NGN (₦)</option><option value="GHS">GHS</option><option value="GBP">GBP (£)</option></Select></Field>
          </div></Card>
        <Card><CardHeader title="Receiving bank account details" desc="Displayed on your public event pages when donors wish to send money directly to your organisation." />
          <div className="space-y-4">
            <div className="grid sm:grid-cols-2 gap-4">
              <Field label="Bank name" required error={err.bankName}><Input value={bank.bank} invalid={!!err.bankName} placeholder="e.g. Zenith Bank" onChange={(e) => { mark(); setBank({ ...bank, bank: e.target.value }) }} /></Field>
              <Field label="Account number" required error={err.bankNumber}><Input value={bank.number} invalid={!!err.bankNumber} placeholder="10-digit account number" onChange={(e) => { mark(); setBank({ ...bank, number: e.target.value }) }} /></Field>
            </div>
            <Field label="Organisation account name" required error={err.bankAccountName} hint="Should match your mosque or trustee name—never a personal account.">
              <Input value={bank.name} invalid={!!err.bankAccountName} placeholder="e.g. Central Mosque Ramadan Committee" onChange={(e) => { mark(); setBank({ ...bank, name: e.target.value }) }} />
            </Field>
            {bank.name.trim() && (
              nameMatch.status === 'match' ? (
                <p className="text-xs font-medium text-pine-700 flex items-center gap-1.5">
                  <Check size={14} className="shrink-0" />
                  <span>{nameMatch.organiserMessage}</span>
                </p>
              ) : (
                <Alert tone="info" title="Account name check">
                  {nameMatch.organiserMessage}
                </Alert>
              )
            )}
          </div></Card>
        <Card><CardHeader title="Official donation flyer" desc="Upload your mosque or programme Ramadan flyer and crop it to match how it appears on your Explore card (PNG, JPG or WebP up to 2 MB)." />
          <div className="space-y-3">
            {f.flyerUrl && (
              <div className="rounded-xl border border-sand-200 bg-ivory-50 p-2 max-w-sm">
                <div className="aspect-[16/7] w-full overflow-hidden rounded-lg bg-pine-900">
                  <img src={f.flyerUrl} alt="Official donation flyer" className="w-full h-full object-cover block" />
                </div>
                <p className="text-[11px] text-muted mt-1.5">Explore card header preview</p>
              </div>
            )}
            <div className="flex flex-wrap items-center gap-2.5">
              <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white border border-sand-300 text-xs font-semibold text-ink hover:bg-ivory-50 cursor-pointer">
                <Upload size={14} />
                {f.flyerUrl ? 'Replace & crop flyer' : 'Upload donation flyer'}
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
          </div></Card>
        <FlyerCropModal
          file={pendingFlyer}
          busy={uploadingFlyer}
          onCancel={() => { if (!uploadingFlyer) setPendingFlyer(null) }}
          onConfirm={async (croppedFile) => {
            setUploadingFlyer(true)
            try {
              const url = await uploadOrgAsset(croppedFile, 'flyer', st.orgId)
              dirtyRef.current = true
              setF((prev) => ({ ...prev, flyerUrl: url }))
              setPendingFlyer(null)
              toast('Cropped flyer attached — click Save changes below to keep it')
            } catch (ex) {
              toast(ex instanceof Error ? ex.message : 'Invalid flyer image', 'error')
            } finally {
              setUploadingFlyer(false)
            }
          }}
        />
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

function buildInviteLink(slug: string, email: string, roleId: string) {
  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://iftarlink.vercel.app'
  return `${origin}/signup?invite=${encodeURIComponent(slug || 'mosque')}&email=${encodeURIComponent(email)}&role=${encodeURIComponent(roleId)}`
}

function InviteModal({ onClose }: { onClose: () => void }) {
  const st = useStore(); const toast = useToast()
  const [f, setF] = useState({ email: '', name: '', roleId: 'member', customPost: '', modules: [] as string[] }); const [err, setErr] = useState('')
  const [sentLink, setSentLink] = useState('')
  const submit = () => {
    if (!/^\S+@\S+\.\S+$/.test(f.email)) return setErr('Enter a valid email address')
    if (f.roleId === '__custom__' && !f.customPost.trim()) return setErr('Enter a name for the custom committee post')
    let resolvedRoleId = f.roleId
    if (f.roleId === '__custom__') {
      const existing = st.roles.find((r) => r.name.toLowerCase() === f.customPost.trim().toLowerCase())
      if (existing) {
        resolvedRoleId = existing.id
      } else {
        const defaultPerms = Object.fromEntries(
          MODULES.map((m) => [
            m,
            f.modules.includes(m) ? 'manage' : m === 'Programmes & events' ? 'view' : 'none',
          ]),
        ) as Record<string, 'none' | 'view' | 'manage'>
        resolvedRoleId = st.addRole(f.customPost.trim(), 'Custom committee post', defaultPerms)
      }
    }
    st.addMember({ name: f.name, email: f.email, roleId: resolvedRoleId, status: 'invited', modules: resolvedRoleId === 'owner' ? MODULES : f.modules })
    setSentLink(buildInviteLink(st.org.slug, f.email.trim(), resolvedRoleId))
    toast(`Member added. Share the invite link with ${f.email}`)
  }
  const waMsg = `Assalamu alaikum${f.name ? ` ${f.name}` : ''}. You have been invited to join ${st.org.name} on IftarLink as ${f.roleId === '__custom__' ? f.customPost.trim() || 'Committee member' : (st.roles.find((r) => r.id === f.roleId)?.name ?? 'Committee member')}. Create your account with this link: ${sentLink}`
  if (sentLink) {
    return (
      <Modal
        open
        onClose={onClose}
        wide
        title="Share committee invite link"
        desc="Copy this link or send it on WhatsApp so your teammate can register directly."
        footer={<Button onClick={onClose}>Done</Button>}
      >
        <Alert tone="info" title="Why share the link directly?">
          Email invites require an active email sender. Sharing the direct invite link via WhatsApp or chat lets your committee member join immediately.
        </Alert>
        <Field label="Personalised invite link" hideOptional>
          <div className="flex flex-col sm:flex-row gap-2">
            <Input readOnly value={sentLink} onFocus={(e) => e.target.select()} />
            <Button
              type="button"
              variant="secondary"
              onClick={() => {
                navigator.clipboard?.writeText(sentLink)
                toast('Invite link copied')
              }}
            >
              <Copy size={14} />
              Copy link
            </Button>
          </div>
        </Field>
        <div className="flex flex-wrap gap-2.5 pt-1">
          <a
            target="_blank"
            rel="noreferrer"
            href={`https://wa.me/?text=${encodeURIComponent(waMsg)}`}
            className="inline-flex items-center gap-2 min-h-10 px-4 py-2 rounded-full bg-[#1f8f4f] hover:bg-[#177a42] text-white text-sm font-semibold"
          >
            <WhatsAppIcon size={15} />
            Send on WhatsApp
          </a>
        </div>
      </Modal>
    )
  }
  return (
    <Modal open onClose={onClose} wide title="Invite a team member" desc="Add their role and get a shareable invite link to send via WhatsApp or email."
      footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button onClick={submit}>Create invite</Button></>}>
      <div className="grid sm:grid-cols-2 gap-4">
        <Field label="Email address" required error={err}><Input type="email" value={f.email} invalid={!!err} placeholder="committee@mosque.org" onChange={(e) => { setF({ ...f, email: e.target.value }); setErr('') }} /></Field>
        <Field label="Name" hideOptional><Input value={f.name} placeholder="e.g. Ustadh Kamal Ojo" onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
      </div>
      <Field label="Role / Post" required hint={f.roleId === '__custom__' ? 'Creates a new role you can fine-tune in Settings → Roles.' : st.roles.find((r) => r.id === f.roleId)?.desc}>
        <Select value={f.roleId} onChange={(e) => setF({ ...f, roleId: e.target.value })}>
          {st.roles.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
          <option value="__custom__">Other (enter custom post)…</option>
        </Select>
      </Field>
      {f.roleId === '__custom__' && (
        <Field label="Custom post title" required>
          <Input value={f.customPost} placeholder="e.g. Treasurer, Sisters’ Coordinator" onChange={(e) => { setF({ ...f, customPost: e.target.value }); setErr('') }} />
        </Field>
      )}
      <div className="rounded-md bg-ivory-50 border border-sand-200 p-4">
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
              {m.roleId !== 'owner' ? (
                <Menu
                  items={[
                    ...(m.status === 'invited'
                      ? [
                          {
                            label: 'Copy invite link',
                            onClick: () => {
                              navigator.clipboard?.writeText(buildInviteLink(st.org.slug, m.email, m.roleId))
                              toast('Invite link copied')
                            },
                          },
                          {
                            label: 'Share invite on WhatsApp',
                            onClick: () => {
                              const link = buildInviteLink(st.org.slug, m.email, m.roleId)
                              const msg = `Assalamu alaikum${m.name ? ` ${m.name}` : ''}. Join ${st.org.name} on IftarLink using this invite link: ${link}`
                              window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, '_blank', 'noopener,noreferrer')
                            },
                          },
                        ]
                      : []),
                    { label: 'Remove from workspace', danger: true, onClick: () => setRm(m.id) },
                  ]}
                  trigger={<span className="text-sm font-semibold text-pine-700 px-2 py-1.5 block">Manage</span>}
                />
              ) : (
                <span className="w-18" />
              )}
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
      <div className="flex flex-wrap justify-between items-center gap-2 my-4"><h3 className="font-semibold text-lg">Role permissions</h3><Button variant="secondary" size="sm" onClick={() => setAdd(true)}><Plus size={15} />Create custom role</Button></div>
      <Card pad={false} className="overflow-x-auto no-scrollbar"><table className="w-full text-sm min-w-190">
        <thead><tr className="text-left text-xs uppercase tracking-wide text-muted border-b border-sand-200"><th className="px-5 py-3 font-semibold">Area</th>{st.roles.map((r) => <th key={r.id} className="px-3 py-3 font-semibold normal-case text-[13px] text-ink">{r.name}<span className="block font-normal text-xs text-muted max-w-40">{r.desc}</span></th>)}</tr></thead>
        <tbody className="divide-y divide-sand-200">{MODULES.map((m) => (
          <tr key={m}><td className="px-5 py-3 font-semibold">{m}</td>{st.roles.map((r) => (
            <td key={r.id} className="px-3 py-2"><Select aria-label={`${r.name}: ${m}`} disabled={r.id === 'owner'} className="h-9! text-[13px]!" value={r.perms[m]} onChange={(e) => { st.setPerm(r.id, m, e.target.value as 'none'); toast('Permission updated') }}><option value="none">No access</option><option value="view">View only</option><option value="manage">Manage</option></Select></td>))}</tr>
        ))}</tbody></table></Card>
      <Modal open={add} onClose={() => setAdd(false)} title="Create custom role" desc="Start with no access, then grant what this role needs."
        footer={<><Button variant="secondary" onClick={() => setAdd(false)}>Cancel</Button><Button onClick={() => { if (!n.trim()) return toast('Give the role a name', 'error'); st.addRole(n, d); setN(''); setD(''); setAdd(false); toast('Role created. Set its permissions in the table.') }}>Create role</Button></>}>
        <Field label="Role name" required><Input value={n} onChange={(e) => setN(e.target.value)} placeholder="e.g. Treasurer, Women’s coordinator" /></Field>
        <Field label="Description" hideOptional><Textarea value={d} placeholder="Briefly describe what this role oversees" onChange={(e) => setD(e.target.value)} /></Field></Modal>
    </div>
  )
}

function Notifications() {
  const st = useStore()
  const toast = useToast()
  const defaults = { pledge: true, volunteer: true, late: true, change: true, digest: false }
  const [s, setS] = useState({ ...defaults, ...(st.org.notifPrefs || {}) })
  const [pushSupported] = useState(() => isPushSupported())
  const [iosNeedsInstall] = useState(() => isIosSafariWithoutStandalone())
  const [pushEnabled, setPushEnabled] = useState(false)
  const [pushBusy, setPushBusy] = useState(false)
  const [testingPush, setTestingPush] = useState(false)
  const [pushFeedback, setPushFeedback] = useState<{ tone: 'info' | 'success' | 'error' | 'warn'; text: string } | null>(null)

  useEffect(() => {
    setS({ ...defaults, ...(st.org.notifPrefs || {}) })
  }, [st.org.notifPrefs])

  useEffect(() => {
    let active = true
    if (!pushSupported) return
    void getCurrentPushSubscription().then((sub) => {
      if (!active) return
      const granted = Boolean(sub && typeof Notification !== 'undefined' && Notification.permission === 'granted')
      setPushEnabled(granted && getStoredPushAudience() === 'organiser')
    })
    return () => { active = false }
  }, [pushSupported])

  const set = (k: keyof typeof s) => (v: boolean) => {
    const next = { ...s, [k]: v }
    setS(next)
    st.updateOrg({ notifPrefs: next })
    toast('Notification preference saved')
  }

  const togglePush = async (wantOn: boolean) => {
    setPushBusy(true)
    setPushFeedback(null)
    try {
      if (wantOn) {
        const res = await enablePushNotifications()
        if (res.ok) {
          setPushEnabled(true)
          setPushFeedback({ tone: 'success', text: 'Push notifications are enabled on this device.' })
          toast('Push notifications enabled on this device')
        } else {
          setPushEnabled(false)
          setPushFeedback({
            tone: res.blocked ? 'error' : 'warn',
            text: res.error || 'Could not enable push notifications on this device.',
          })
          toast(res.error || 'Could not enable push notifications', 'error')
        }
      } else {
        await disablePushNotifications(true)
        setPushEnabled(false)
        setPushFeedback({ tone: 'info', text: 'Push notifications turned off for this device.' })
        toast('Push notifications turned off for this device')
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not update push setting'
      setPushFeedback({ tone: 'error', text: msg })
      toast(msg, 'error')
    } finally {
      setPushBusy(false)
    }
  }

  const runPushTest = async () => {
    setTestingPush(true)
    setPushFeedback(null)
    try {
      const res = await sendTestPushNotification()
      setPushFeedback({
        tone: 'success',
        text: `Test notification sent (${res.sent} device${res.sent === 1 ? '' : 's'}). Check your system notification tray.`,
      })
      toast('Test notification sent')
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Test push failed'
      setPushFeedback({ tone: 'error', text: msg })
      toast(msg, 'error')
    } finally {
      setTestingPush(false)
    }
  }

  return (
    <div className="max-w-2xl space-y-6">
      <Card>
        <CardHeader
          title="Push notifications on this device"
          desc="Instant alerts on your phone or desktop when a new pledge, transfer, volunteer sign-up, or verification update arrives."
        />
        <div className="space-y-4">
          {iosNeedsInstall ? (
            <Alert tone="info" title="iPhone & iPad requirement">
              On Safari, tap <b>Share → Add to Home Screen</b> and open IftarLink from your Home Screen before turning on push notifications.
            </Alert>
          ) : !pushSupported ? (
            <Alert tone="warn" title="Not supported in this browser">
              Your current browser does not support Web Push notifications. Try Chrome, Edge, Firefox, or Safari (via Add to Home Screen).
            </Alert>
          ) : (
            <>
              <div className={cn(pushBusy && 'opacity-70 pointer-events-none')}>
                <Toggle
                  checked={pushEnabled}
                  onChange={(v) => { void togglePush(v) }}
                  label="Enable push notifications on this device"
                  desc="Uses your browser permission only when you switch it on. Automatically turned off when you sign out."
                />
              </div>
              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  loading={testingPush}
                  disabled={!pushEnabled || pushBusy}
                  onClick={() => { void runPushTest() }}
                >
                  <Bell size={14} />Send test notification
                </Button>
                {!pushEnabled && (
                  <span className="text-xs text-muted">Turn on the switch above first, then send a quick test.</span>
                )}
              </div>
            </>
          )}
          {pushFeedback && <Alert tone={pushFeedback.tone}>{pushFeedback.text}</Alert>}
        </div>
      </Card>
      <Card><CardHeader title="Email notifications" desc="Sent via Brevo to your official organisation email and all active or invited committee members." />
        <div className="space-y-5 divide-y divide-sand-200 [&>*:not(:first-child)]:pt-5">
          <Toggle checked={s.pledge} onChange={set('pledge')} label="New food pledges & money donations" desc="When a supporter pledges items or logs a bank transfer on a public page." />
          <Toggle checked={s.volunteer} onChange={set('volunteer')} label="New volunteer sign-ups" desc="When someone applies to join an iftar shift." />
          <div className="pt-4">
            <Alert tone="info">Verification updates and committee invitations are always emailed automatically to keep everyone aligned.</Alert>
          </div>
        </div></Card>
      <Card><CardHeader title="WhatsApp" />
        <p className="text-sm text-muted">Automatic WhatsApp reminders are not enabled yet. Use the ready-made WhatsApp share links on each event page.</p>
        <p className="mt-2 text-xs text-muted">A notification being sent does not mean it was read or that a commitment will be fulfilled.</p></Card>
    </div>
  )
}

function Verification() {
  const st = useStore(); const toast = useToast()
  const v = st.org.verification
  const dirtyRef = useRef(false)
  const hasSubmitted = Boolean(st.org.verificationProof?.submittedAt) || v === 'verified'
  const [editingProof, setEditingProof] = useState(!hasSubmitted)
  const locked = hasSubmitted && !editingProof

  const steps = [['Organisation identity', 'Registered name and address provided'], ['Official contacts', 'Official phone, email and physical mosque address verified'], ['Leadership & institutional proof', 'Two independent officers, Google Maps pin & CAC/Imam proof (flyers alone are not accepted)'], ['Live review by IftarLink', 'A reviewer confirms directly with leadership before a badge is issued']]
  const [evForm, setEvForm] = useState({
    imamName: st.org.verificationProof?.imamName || '',
    imamPhone: st.org.verificationProof?.imamPhone || '',
    treasurerName: st.org.verificationProof?.treasurerName || '',
    treasurerEmail: st.org.verificationProof?.treasurerEmail || '',
    regRef: st.org.verificationProof?.regRef || '',
    mapsUrl: st.org.verificationProof?.mapsUrl || '',
    proofDoc: st.org.verificationProof?.proofDoc || '',
  })
  const [flyerUrl, setFlyerUrl] = useState(st.org.flyerUrl || '')
  const [pendingFlyer, setPendingFlyer] = useState<File | null>(null)
  const [uploadingFlyer, setUploadingFlyer] = useState(false)
  const [evErr, setEvErr] = useState('')
  const [bank, setBank] = useState({ bank: st.org.bank.bank, name: st.org.bank.name, number: st.org.bank.number })

  useEffect(() => {
    if (dirtyRef.current) return
    setEvForm({
      imamName: st.org.verificationProof?.imamName || '',
      imamPhone: st.org.verificationProof?.imamPhone || '',
      treasurerName: st.org.verificationProof?.treasurerName || '',
      treasurerEmail: st.org.verificationProof?.treasurerEmail || '',
      regRef: st.org.verificationProof?.regRef || '',
      mapsUrl: st.org.verificationProof?.mapsUrl || '',
      proofDoc: st.org.verificationProof?.proofDoc || '',
    })
    setFlyerUrl(st.org.flyerUrl || '')
    setBank({ bank: st.org.bank.bank || '', name: st.org.bank.name || '', number: st.org.bank.number || '' })
    setEditingProof(!(Boolean(st.org.verificationProof?.submittedAt) || st.org.verification === 'verified'))
  }, [st.org])

  const cancelEdit = () => {
    dirtyRef.current = false
    setEvErr('')
    setEvForm({
      imamName: st.org.verificationProof?.imamName || '',
      imamPhone: st.org.verificationProof?.imamPhone || '',
      treasurerName: st.org.verificationProof?.treasurerName || '',
      treasurerEmail: st.org.verificationProof?.treasurerEmail || '',
      regRef: st.org.verificationProof?.regRef || '',
      mapsUrl: st.org.verificationProof?.mapsUrl || '',
      proofDoc: st.org.verificationProof?.proofDoc || '',
    })
    setFlyerUrl(st.org.flyerUrl || '')
    setEditingProof(false)
  }

  const submitVerification = () => {
    if (!evForm.imamName.trim() || !evForm.imamPhone.trim() || !evForm.regRef.trim()) {
      return setEvErr('Enter the Imam/Amir contact name, phone number and registration or institutional reference')
    }
    if (evForm.treasurerEmail.trim() && !/^\S+@\S+\.\S+$/.test(evForm.treasurerEmail.trim())) {
      return setEvErr('Enter a valid email address for the second leadership officer')
    }
    setEvErr('')
    const proofPayload = {
      ...st.org.verificationProof,
      ...evForm,
      imamName: evForm.imamName.trim(),
      imamPhone: evForm.imamPhone.trim(),
      treasurerName: evForm.treasurerName.trim(),
      treasurerEmail: evForm.treasurerEmail.trim(),
      regRef: evForm.regRef.trim(),
      mapsUrl: evForm.mapsUrl.trim(),
      submittedAt: new Date().toISOString(),
    }
    dirtyRef.current = false
    st.updateOrg({
      verificationProof: proofPayload,
      verification: 'in_review',
      ...(flyerUrl !== st.org.flyerUrl ? { flyerUrl } : {}),
    })
    setEditingProof(false)
    const bankSummary = [bank.bank || st.org.bank.bank, bank.name || st.org.bank.name, bank.number || st.org.bank.number].filter(Boolean).join(' · ')
    if (proofPayload.treasurerEmail) {
      void syncApi('/api/verification-endorsement', 'POST', {
        treasurerEmail: proofPayload.treasurerEmail,
        treasurerName: proofPayload.treasurerName,
        orgName: st.org.name,
        imamName: proofPayload.imamName,
        imamPhone: proofPayload.imamPhone,
        regRef: proofPayload.regRef,
        bankSummary,
        appUrl: typeof window !== 'undefined' ? window.location.origin : '',
      })
    }
    void syncApi('/api/admin-notify', 'POST', {
      kind: 'verification_submitted',
      orgName: st.org.name,
      city: st.org.city,
      state: proofPayload.state,
      country: st.org.country,
      email: st.org.email,
      phone: st.org.phone,
      bankSummary,
    })
    toast(
      proofPayload.treasurerEmail
        ? 'Verification proof submitted — endorsement alert emailed to your second officer'
        : 'Verification evidence submitted for IftarLink review',
    )
  }

  const saveBank = () => {
    if (!bank.bank.trim() || !bank.name.trim() || !bank.number.trim()) {
      return toast('Enter complete bank name, account name and account number', 'error')
    }
    const numberChanged = bank.number.trim() !== st.org.bank.number.trim()
    const resetVerify = st.org.verification === 'verified' && numberChanged
    st.updateOrg({
      bank: { bank: bank.bank.trim(), name: bank.name.trim(), number: bank.number.trim() },
      ...(resetVerify ? { verification: 'in_review' as const } : {}),
    })
    toast(
      resetVerify
        ? 'Bank account changed — verification reset to In Review to protect donors'
        : 'Official bank details saved',
    )
  }

  return (
    <div className="max-w-2xl space-y-6">
      <Card>
        <div className="flex flex-wrap items-start justify-between gap-3 mb-4"><div className="min-w-0 flex-1"><h3 className="text-[17px] font-semibold">Verification status</h3><p className="text-sm text-muted mt-0.5">A verified badge appears on public pages only after a human review—never from flyers alone.</p></div>
          <Badge tone={v === 'verified' ? 'solid' : v === 'in_review' ? 'gold' : 'neutral'}>{v === 'verified' ? 'Verified' : v === 'in_review' ? 'In review' : 'Not verified'}</Badge></div>
        <ol className="space-y-3.5">{steps.map(([t, d], i) => { const done = i < 1 || (v === 'verified'); const active = !done && i === (v === 'in_review' ? 3 : 1); return (
          <li key={t} className="flex gap-3"><span className={cn('size-6 rounded-full flex items-center justify-center shrink-0 mt-0.5', done ? 'bg-pine-700 text-white' : active ? 'bg-gold-100 text-gold-700' : 'bg-sand-200 text-faint')}>{done ? <Check size={14} /> : <Circle size={10} />}</span>
            <div><p className="text-sm font-semibold">{t}</p><p className="text-[13px] text-muted">{done ? d : active ? 'In progress / awaiting reviewer confirmation.' : d}</p></div></li>) })}</ol>
        {v !== 'verified' && <div className="mt-4"><Alert tone="info" title={v === 'in_review' ? 'Under review' : 'Unverified organisation'}>Public event pages warn contributors to verify bank details directly until our team confirms your mosque or institutional proof.</Alert></div>}
      </Card>

      <Card>
        <CardHeader title="Submit verification proof" desc="Flyers or social graphics are not accepted as proof. Provide independent leadership & institutional details for a quick call/check." />
        <div className="space-y-4">
          {locked && (
            <Alert
              tone={v === 'verified' ? 'success' : 'info'}
              title={v === 'verified' ? 'Verification approved' : 'We are reviewing your submission'}
            >
              {v === 'verified'
                ? 'Your details are verified. Click “Update details” below only if you need to edit leadership contacts or registration proof (which will re-submit for review).'
                : `Your verification submission${st.org.verificationProof?.submittedAt ? ` from ${fmtDate(st.org.verificationProof.submittedAt.slice(0, 10))}` : ''} is currently in review by our team. Need to fix a mistake? Click “Update details” below.`}
            </Alert>
          )}
          {evErr && <Alert tone="error" title="Missing details">{evErr}</Alert>}
          <div className="grid sm:grid-cols-2 gap-4">
            <Field label="Imam / Amir / Chairman name" required>
              <Input disabled={locked} value={evForm.imamName} onChange={(e) => { dirtyRef.current = true; setEvForm({ ...evForm, imamName: e.target.value }) }} placeholder="e.g. Sheikh Yusuf Adeyemi" />
            </Field>
            <Field label="Leadership phone (for confirmation call)" required>
              <Input disabled={locked} type="tel" value={evForm.imamPhone} onChange={(e) => { dirtyRef.current = true; setEvForm({ ...evForm, imamPhone: e.target.value }) }} placeholder="+234 80x xxx xxxx" />
            </Field>
          </div>
          <div className="grid sm:grid-cols-2 gap-4">
            <Field label="Second officer name (Secretary / Treasurer)" hideOptional hint="Cross-check prevents a single person spoofing a mosque.">
              <Input disabled={locked} value={evForm.treasurerName} onChange={(e) => { dirtyRef.current = true; setEvForm({ ...evForm, treasurerName: e.target.value }) }} placeholder="e.g. Alhaji Ibrahim Musa" />
            </Field>
            <Field label="Second officer email (receives alert)" hideOptional hint="Automatically notified to confirm this request is genuine.">
              <Input disabled={locked} type="email" value={evForm.treasurerEmail} onChange={(e) => { dirtyRef.current = true; setEvForm({ ...evForm, treasurerEmail: e.target.value }) }} placeholder="treasurer@mosque.org" />
            </Field>
          </div>
          <div className="grid sm:grid-cols-2 gap-4">
            <Field label="CAC trustee number, MSA office or physical landmark" required>
              <Input disabled={locked} value={evForm.regRef} onChange={(e) => { dirtyRef.current = true; setEvForm({ ...evForm, regRef: e.target.value }) }} placeholder="e.g. CAC/IT/No. 12345 or University MSA office" />
            </Field>
            <Field label="Google Maps link to mosque / venue" hideOptional hint="Lets admins and donors verify the physical location.">
              <Input disabled={locked} type="url" value={evForm.mapsUrl} onChange={(e) => { dirtyRef.current = true; setEvForm({ ...evForm, mapsUrl: e.target.value }) }} placeholder="https://maps.google.com/..." />
            </Field>
          </div>
          <Field label="Official donation flyer" hint="Upload your appeal or programme flyer and crop it to fit your Explore card (PNG, JPG or WebP up to 2 MB).">
            <div className="space-y-2.5">
              {flyerUrl && (
                <div className="rounded-xl border border-sand-200 bg-ivory-50 p-1.5 max-w-xs">
                  <div className="aspect-[16/7] w-full overflow-hidden rounded-lg bg-pine-900">
                    <img src={flyerUrl} alt="Donation flyer preview" className="w-full h-full object-cover block" />
                  </div>
                </div>
              )}
              <div className="flex flex-wrap items-center gap-3">
                <label className={cn('inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white border border-sand-300 text-xs font-semibold text-ink', locked ? 'opacity-50 pointer-events-none' : 'hover:bg-ivory-50 cursor-pointer')}>
                  <Upload size={14} />
                  {flyerUrl ? 'Replace & crop flyer' : 'Upload donation flyer'}
                  <input
                    type="file"
                    disabled={locked}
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
                {flyerUrl && <span className="text-xs font-medium text-pine-700 inline-flex items-center gap-1"><Check size={14} />Flyer attached</span>}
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
                const url = await uploadOrgAsset(croppedFile, 'flyer', st.orgId)
                dirtyRef.current = true
                setFlyerUrl(url)
                setPendingFlyer(null)
                toast('Cropped donation flyer attached — click Submit to save')
              } catch (ex) {
                toast(ex instanceof Error ? ex.message : 'Invalid file', 'error')
              } finally {
                setUploadingFlyer(false)
              }
            }}
          />
          <Field label="Official letterhead / CAC certificate" hint="PNG, JPG, WebP image or PDF up to 2 MB (optional).">
            <div className="flex flex-wrap items-center gap-3">
              <label className={cn('inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white border border-sand-300 text-xs font-semibold text-ink', locked ? 'opacity-50 pointer-events-none' : 'hover:bg-ivory-50 cursor-pointer')}>
                <Upload size={14} />
                {evForm.proofDoc ? 'Replace document' : 'Upload proof document'}
                <input
                  type="file"
                  disabled={locked}
                  accept="image/png,image/jpeg,image/webp,application/pdf"
                  className="sr-only"
                  onChange={async (e: ChangeEvent<HTMLInputElement>) => {
                    const file = e.target.files?.[0]
                    e.target.value = ''
                    if (!file) return
                    try {
                      const url = await uploadOrgAsset(file, 'proof', st.orgId)
                      dirtyRef.current = true
                      setEvForm((prev) => ({ ...prev, proofDoc: url }))
                      toast('Proof document uploaded')
                    } catch (ex) {
                      toast(ex instanceof Error ? ex.message : 'Invalid file', 'error')
                    }
                  }}
                />
              </label>
              {evForm.proofDoc && (
                <>
                  <span className="text-xs font-medium text-pine-700 inline-flex items-center gap-1"><Check size={14} />Document attached</span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={async () => {
                      const resolved = await resolvePrivateAssetUrl(evForm.proofDoc)
                      window.open(resolved, '_blank', 'noopener,noreferrer')
                    }}
                  >
                    Preview
                  </Button>
                </>
              )}
            </div>
          </Field>
          <div className="flex flex-wrap justify-end gap-2.5">
            {locked ? (
              <Button type="button" variant="secondary" onClick={() => setEditingProof(true)}>
                Update details
              </Button>
            ) : (
              <>
                {hasSubmitted && (
                  <Button type="button" variant="secondary" onClick={cancelEdit}>
                    Cancel
                  </Button>
                )}
                <Button onClick={submitVerification}>
                  {hasSubmitted ? 'Resubmit for review' : 'Submit for human review'}
                </Button>
              </>
            )}
          </div>
        </div>
      </Card>

      <Card><CardHeader title="Safe payment instructions" desc="Shown on public pages when you ask for financial support. Changing the account number after verification triggers automatic re-review." />
        <div className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-4">
            <Field label="Bank name" required><Input value={bank.bank} onChange={(e) => setBank({ ...bank, bank: e.target.value })} /></Field>
            <Field label="Account number" required><Input value={bank.number} onChange={(e) => setBank({ ...bank, number: e.target.value })} /></Field>
          </div>
          <Field label="Organisation account name" required hint="Must match the mosque or trustee organisation name—avoid personal accounts."><Input value={bank.name} onChange={(e) => setBank({ ...bank, name: e.target.value })} /></Field>
          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <p className="text-xs text-muted flex gap-1.5 items-center"><ShieldCheck size={15} className="text-pine-700 shrink-0" />Donors are warned to confirm bank details by phone before transferring.</p>
            <Button variant="secondary" onClick={saveBank}>Save bank details</Button>
          </div>
        </div>
      </Card>
    </div>
  )
}

function PlanAccess() {
  const st = useStore(); const toast = useToast()
  const p = st.org.plan
  const tierLabel = p.tier === 'free' ? 'Free · Pilot' : p.tier === 'pro' ? 'Pro' : 'Enterprise'
  const statusLabel = p.status === 'active' ? 'Active' : p.status === 'trial' ? 'Trial' : 'Sponsored'
  const downloadExport = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      org: st.org,
      programmes: st.programmes,
      events: st.events,
      requirements: st.requirements,
      contributions: st.contributions,
      sponsorships: st.sponsorships,
      financials: st.financials,
      volunteers: st.volunteers,
      signups: st.signups,
      tasks: st.tasks,
      members: st.members,
      activity: st.activity,
    }
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${st.org.slug || 'iftarlink'}-workspace-export.json`
    a.click()
    URL.revokeObjectURL(url)
    toast('Workspace data exported')
  }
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
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="secondary" size="sm" onClick={downloadExport}><Download size={14} />Export workspace JSON</Button>
            <Button variant="secondary" size="sm" to="/plans">View proposed future tiers <ArrowRight size={14} /></Button>
          </div>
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
  return (
    <Card><CardHeader title="Activity log" desc="Important changes to membership, records and requirements." />
      {st.activity.length === 0 ? (
        <EmptyState title="No activity logged yet" desc="Important actions across events, pledges, volunteers, and settings will appear here." />
      ) : (
        <ol className="divide-y divide-sand-200">{st.activity.map((a) => <li key={a.id} className="py-3 flex flex-col sm:flex-row sm:justify-between gap-1 sm:gap-4 text-sm"><span>{a.text}</span><span className="text-xs sm:text-sm text-muted whitespace-nowrap">{a.time}</span></li>)}</ol>
      )}
    </Card>
  )
}

const VALID_TABS = new Set(['profile', 'team', 'roles', 'notif', 'verify', 'plan', 'log'])

export function SettingsPage() {
  const readTab = () => {
    if (typeof window === 'undefined') return 'profile'
    const q = new URLSearchParams(window.location.search).get('tab') || ''
    return VALID_TABS.has(q) ? q : 'profile'
  }
  const [tab, setTab] = useState(readTab)
  useEffect(() => {
    const sync = () => setTab(readTab())
    window.addEventListener('routechange', sync)
    window.addEventListener('popstate', sync)
    return () => {
      window.removeEventListener('routechange', sync)
      window.removeEventListener('popstate', sync)
    }
  }, [])
  const st = useStore()
  const v = st.org.verification
  const vLabel = v === 'verified' ? 'Verified' : v === 'in_review' ? 'Verification in review' : 'Not verified'
  return (
    <div>
      <PageHeader title="Organisation Settings" desc={st.org.name} actions={<Badge tone={v === 'verified' ? 'solid' : v === 'in_review' ? 'gold' : 'neutral'}><BadgeCheck size={13} />{vLabel}</Badge>} />
      <Tabs value={tab} onChange={setTab} tabs={[{ value: 'profile', label: 'Profile & contacts' }, { value: 'team', label: 'Team', count: st.members.length }, { value: 'roles', label: 'Roles & permissions' }, { value: 'notif', label: 'Notifications' }, { value: 'verify', label: 'Verification' }, { value: 'plan', label: 'Plan & access' }, { value: 'log', label: 'Activity log' }]} />
      {tab === 'profile' && <Profile />}{tab === 'team' && <Team />}{tab === 'roles' && <Roles />}{tab === 'notif' && <Notifications />}{tab === 'verify' && <Verification />}{tab === 'plan' && <PlanAccess />}{tab === 'log' && <Log />}
    </div>
  )
}
