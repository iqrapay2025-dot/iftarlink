import { useState, type ChangeEvent, type FormEvent, type ReactNode } from 'react'
import { Plus, Trash2, Check, Upload } from 'lucide-react'
import { Alert, Button, Checkbox, Field, Input, Logo, Modal, Select, Textarea, cn, OptionCards } from '../components/ui'
import { Link, navigate } from '../lib/router'
import { useStore } from '../lib/store'
import { apiFetch, syncApi, uploadOrgAsset } from '../lib/api'
import { addDays } from '../lib/data'
import { isSupabaseEnabled, sbResendConfirmation, sbResetPassword, sbSignIn, sbSignUp, sbUpdatePassword } from '../lib/supabase'

function AuthLayout({ title, desc, children, foot }: { title: string; desc: string; children: ReactNode; foot: ReactNode }) {
  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[1fr_1.05fr]">
      <div className="hidden lg:flex flex-col justify-between bg-pine-900 p-12 text-white">
        <Link to="/"><Logo dark /></Link>
        <div>
          <h2 className="text-4xl font-semibold leading-tight text-ivory-50 max-w-md">One shared workspace for every iftar of the month.</h2>
          <ul className="mt-6 space-y-3 text-pine-100/90 text-[15px]">
            {['Plan events and requirements together', 'Keep pledges and receipts separate', 'Invite your committee with the right access'].map((t) => <li key={t} className="flex gap-2.5"><Check className="text-gold-400 mt-0.5" size={18} />{t}</li>)}
          </ul>
        </div>
        <p className="text-sm text-pine-200">Bringing communities together, one meal at a time.</p>
      </div>
      <div className="flex flex-col px-5 py-8 sm:px-12 bg-ivory-100">
        <div className="lg:hidden mb-8"><Link to="/"><Logo /></Link></div>
        <div className="w-full max-w-md m-auto">
          <h1 className="text-3xl font-semibold text-pine-950">{title}</h1>
          <p className="text-muted mt-2 mb-7">{desc}</p>
          {children}
          <p className="text-sm text-muted mt-6 text-center">{foot}</p>
        </div>
      </div>
    </div>
  )
}

export function SignIn() {
  const { setCurrentUser } = useStore()
  const [email, setEmail] = useState('')
  const [pw, setPw] = useState('')
  const [keepSignedIn, setKeepSignedIn] = useState(true)
  const [err, setErr] = useState<{ email?: string; pw?: string; form?: string }>({})
  const [busy, setBusy] = useState(false)
  const [forgot, setForgot] = useState({ open: false, email: '', err: '', sent: false })
  const submitForgot = async (e: FormEvent) => {
    e.preventDefault()
    if (!/^\S+@\S+\.\S+$/.test(forgot.email)) {
      setForgot((f) => ({ ...f, err: 'Enter a valid email address' }))
      return
    }
    if (isSupabaseEnabled) {
      const { error } = await sbResetPassword(forgot.email)
      if (!error) {
        setForgot((f) => ({ ...f, err: '', sent: true }))
        return
      }
    }
    try {
      await apiFetch('/api/auth/forgot-password', { method: 'POST', body: JSON.stringify({ email: forgot.email }) })
    } catch {
      // Allow graceful confirmation if offline
    }
    setForgot((f) => ({ ...f, err: '', sent: true }))
  }
  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const n: typeof err = {}
    if (!/^\S+@\S+\.\S+$/.test(email)) n.email = 'Enter a valid email address, for example name@mosque.org'
    if (pw.length < 6) n.pw = 'Password must be at least 6 characters'
    setErr(n)
    if (Object.keys(n).length) return
    setBusy(true)
    try {
      if (isSupabaseEnabled) {
        const { data: sbData, error: sbErr } = await sbSignIn(email, pw)
        if (!sbErr) {
          const fullName = (sbData?.user?.user_metadata?.full_name as string | undefined) || email.split('@')[0]
          setCurrentUser({ name: fullName, email: email.trim() })
          void syncApi('/api/auth/signin', 'POST', { email, password: pw })
          navigate('/app')
          return
        }
        if (import.meta.env.DEV && sbErr.message.toLowerCase().includes('invalid login')) {
          try {
            const res = await apiFetch<{ user?: { name?: string; email?: string } }>('/api/auth/signin', { method: 'POST', body: JSON.stringify({ email, password: pw }) })
            setCurrentUser({ name: res?.user?.name || email.split('@')[0], email: email.trim() })
            navigate('/app')
            return
          } catch {
            // Fall through to show Supabase auth error
          }
        }
        setErr({ form: sbErr.message })
        return
      }
      const res = await apiFetch<{ user?: { name?: string; email?: string } }>('/api/auth/signin', { method: 'POST', body: JSON.stringify({ email, password: pw }) })
      setCurrentUser({ name: res?.user?.name || email.split('@')[0], email: email.trim() })
      navigate('/app')
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'We could not sign you in with those details.'
      setErr({ form: msg })
    } finally {
      setBusy(false)
    }
  }
  return (
    <AuthLayout title="Welcome back" desc="Sign in to your organisation workspace." foot={<>New to IftarLink? <Link to="/signup" className="font-semibold text-pine-700 hover:underline">Register your organisation</Link></>}>
      <form onSubmit={submit} className="space-y-4" noValidate>
        {err.form && <Alert tone="error" title="Sign-in failed">{err.form}</Alert>}
        <Field label="Email address" required error={err.email}><Input type="email" autoComplete="email" value={email} invalid={!!err.email} onChange={(e) => setEmail(e.target.value)} placeholder="name@mosque.org" /></Field>
        <Field label="Password" required error={err.pw}><Input type="password" autoComplete="current-password" value={pw} invalid={!!err.pw} onChange={(e) => setPw(e.target.value)} /></Field>
        <div className="flex justify-between items-center"><Checkbox checked={keepSignedIn} onChange={setKeepSignedIn} label="Keep me signed in" /><button type="button" onClick={() => setForgot({ open: true, email, err: '', sent: false })} className="text-sm font-medium text-pine-700 hover:underline">Forgot password?</button></div>
        <Button type="submit" size="lg" className="w-full" loading={busy}>Sign in</Button>
      </form>
      <Modal
        open={forgot.open}
        onClose={() => setForgot((f) => ({ ...f, open: false }))}
        title="Reset password"
        desc="Enter the email linked to your IftarLink account."
      >
        {forgot.sent ? (
          <div className="space-y-4">
            <Alert tone="success" title="Reset instructions sent">
              If an account exists for <b>{forgot.email}</b>, a password reset link has been sent.
            </Alert>
            <div className="flex justify-end">
              <Button onClick={() => setForgot((f) => ({ ...f, open: false }))}>Back to sign in</Button>
            </div>
          </div>
        ) : (
          <form onSubmit={submitForgot} className="space-y-4" noValidate>
            <Field label="Email address" required error={forgot.err}>
              <Input
                type="email"
                value={forgot.email}
                invalid={!!forgot.err}
                onChange={(e) => setForgot((f) => ({ ...f, email: e.target.value, err: '' }))}
                placeholder="name@mosque.org"
              />
            </Field>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="secondary" onClick={() => setForgot((f) => ({ ...f, open: false }))}>
                Cancel
              </Button>
              <Button type="submit">Send reset link</Button>
            </div>
          </form>
        )}
      </Modal>
    </AuthLayout>
  )
}

export function SignUp() {
  const { setCurrentUser } = useStore()
  const inviteParams = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null
  const invitedOrg = inviteParams?.get('invite') || ''
  const [f, setF] = useState({ name: '', email: inviteParams?.get('email') || '', pw: '', agree: false })
  const [err, setErr] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)
  const [verifyEmail, setVerifyEmail] = useState<string | null>(null)
  const [resending, setResending] = useState(false)
  const [resendMsg, setResendMsg] = useState('')
  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const n: Record<string, string> = {}
    if (f.name.trim().length < 2) n.name = 'Please enter your full name'
    if (!/^\S+@\S+\.\S+$/.test(f.email)) n.email = 'Enter a valid email address'
    if (f.pw.length < 8) n.pw = 'Use at least 8 characters'
    if (!f.agree) n.agree = 'Please accept to continue'
    setErr(n)
    if (Object.keys(n).length) return
    setBusy(true)
    try {
      if (isSupabaseEnabled) {
        const { data, error: sbErr } = await sbSignUp(f.name, f.email, f.pw)
        if (sbErr) {
          const msg = sbErr.message.toLowerCase().includes('confirmation email')
            ? `${sbErr.message}. Check that your Brevo SMTP key and verified sender email are saved in Supabase Dashboard → Authentication → SMTP Settings.`
            : sbErr.message
          setErr({ form: msg })
          return
        }
        if (data?.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
          setErr({ form: 'An account with this email already exists. Please sign in or use Forgot password.' })
          return
        }
        if (!data?.session) {
          setResendMsg('')
          setVerifyEmail(f.email.trim())
          return
        }
        setCurrentUser({ name: f.name.trim(), email: f.email.trim() })
      } else {
        setCurrentUser({ name: f.name.trim(), email: f.email.trim() })
      }
      if (!isSupabaseEnabled) {
        void syncApi('/api/auth/signup', 'POST', { name: f.name, email: f.email, password: f.pw })
      }
      navigate('/onboarding')
    } catch (error) {
      setErr({ form: error instanceof Error ? error.message : 'Could not create account' })
    } finally {
      setBusy(false)
    }
  }
  if (verifyEmail) {
    return (
      <AuthLayout title="Check your email" desc="One quick step before setting up your organisation." foot={<>Already confirmed? <Link to="/signin" className="font-semibold text-pine-700 hover:underline">Sign in</Link></>}>
        <div className="space-y-4">
          <Alert tone="success" title="Verification link sent">
            We sent a confirmation link to <b>{verifyEmail}</b>. Open the link in your inbox to verify your account and continue to organisation setup.
          </Alert>
          {resendMsg && <Alert tone="info">{resendMsg}</Alert>}
          <div className="flex flex-col sm:flex-row gap-2.5">
            <Button to="/signin" size="lg" className="flex-1">Go to sign in</Button>
            <Button
              type="button"
              variant="secondary"
              size="lg"
              loading={resending}
              onClick={async () => {
                setResending(true)
                try {
                  const { error: rErr } = await sbResendConfirmation(verifyEmail)
                  setResendMsg(rErr ? rErr.message : `Confirmation email re-sent to ${verifyEmail}. Check Inbox & Spam.`)
                } finally {
                  setResending(false)
                }
              }}
            >
              Resend email
            </Button>
            <Button type="button" variant="ghost" size="lg" onClick={() => setVerifyEmail(null)}>Use another email</Button>
          </div>
        </div>
      </AuthLayout>
    )
  }
  return (
    <AuthLayout title="Create your account" desc="You will set up your organisation in the next step. It takes about three minutes." foot={<>Already have an account? <Link to="/signin" className="font-semibold text-pine-700 hover:underline">Sign in</Link></>}>
      <form onSubmit={submit} className="space-y-4" noValidate>
        {invitedOrg && <Alert tone="info" title="Committee invitation">You have been invited to join an organisation committee on IftarLink. Create your account with the invited email below.</Alert>}
        {err.form && <Alert tone="error" title="Could not create account">{err.form}</Alert>}
        <Field label="Full name" required error={err.name}><Input value={f.name} invalid={!!err.name} onChange={(e) => setF({ ...f, name: e.target.value })} autoComplete="name" placeholder="e.g. Ibrahim Abdulkareem" /></Field>
        <Field label="Email address" required error={err.email}><Input type="email" value={f.email} invalid={!!err.email} onChange={(e) => setF({ ...f, email: e.target.value })} autoComplete="email" /></Field>
        <Field label="Password" required error={err.pw} hint="At least 8 characters."><Input type="password" value={f.pw} invalid={!!err.pw} onChange={(e) => setF({ ...f, pw: e.target.value })} autoComplete="new-password" /></Field>
        <div>
          <Checkbox
            checked={f.agree}
            onChange={(v) => setF({ ...f, agree: v })}
            label={
              <>
                I agree to the{' '}
                <a
                  href="/terms"
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={(e) => e.stopPropagation()}
                  className="font-semibold text-pine-700 underline underline-offset-2 hover:text-pine-900"
                >
                  Terms &amp; Conditions
                </a>{' '}
                and{' '}
                <a
                  href="/trust"
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={(e) => e.stopPropagation()}
                  className="font-semibold text-pine-700 underline underline-offset-2 hover:text-pine-900"
                >
                  Trust &amp; Privacy principles
                </a>
                , and understand IftarLink records contributions but never processes payments.
              </>
            }
          />
          {err.agree && <p className="text-[13px] text-clay-600 mt-1.5" role="alert">{err.agree}</p>}
        </div>
        <Button type="submit" size="lg" className="w-full" loading={busy}>Continue</Button>
      </form>
    </AuthLayout>
  )
}

export function ResetPassword() {
  const [pw, setPw] = useState('')
  const [confirm, setConfirm] = useState('')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState(false)
  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (pw.length < 8) return setErr('Use at least 8 characters for your new password')
    if (pw !== confirm) return setErr('Passwords do not match')
    setErr('')
    setBusy(true)
    try {
      const { error } = await sbUpdatePassword(pw)
      if (error) return setErr(error.message)
      setDone(true)
    } finally {
      setBusy(false)
    }
  }
  return (
    <AuthLayout title="Set a new password" desc="Choose a strong password for your IftarLink account." foot={<Link to="/signin" className="font-semibold text-pine-700 hover:underline">Back to sign in</Link>}>
      {done ? (
        <div className="space-y-4">
          <Alert tone="success" title="Password updated">Your password has been changed. You can now open your workspace.</Alert>
          <Button to="/app" size="lg" className="w-full">Open workspace</Button>
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-4" noValidate>
          {err && <Alert tone="error" title="Could not update password">{err}</Alert>}
          <Field label="New password" required hint="At least 8 characters."><Input type="password" value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="new-password" /></Field>
          <Field label="Confirm new password" required><Input type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="new-password" /></Field>
          <Button type="submit" size="lg" className="w-full" loading={busy}>Save new password</Button>
        </form>
      )}
    </AuthLayout>
  )
}

/* ---------------- Onboarding ---------------- */
export function Onboarding() {
  const { addEvent, addMember, addProgramme, currentUser, programmes, roles, updateOrg } = useStore()
  const [step, setStep] = useState(0)
  const [org, setOrg] = useState({ name: '', city: '', country: 'Nigeria', address: '', phone: '', email: currentUser?.email || '', timezone: 'Africa/Lagos', currency: 'NGN', logoUrl: '' })
  const [err, setErr] = useState<Record<string, string>>({})
  const [invites, setInvites] = useState([{ email: '', roleId: 'lead' }, { email: '', roleId: 'amir' }])
  const [prog, setProg] = useState({ name: 'Ramadan 1448 AH', start: '2027-02-18', end: '2027-03-19', pattern: 'alternate' })
  const steps = ['Organisation', 'Team', 'First programme']

  const next1 = () => {
    const n: Record<string, string> = {}
    if (!org.name.trim()) n.name = 'Enter the name of your mosque or organisation'
    if (!org.city.trim()) n.city = 'Enter the city or town'
    if (!/^\S+@\S+\.\S+$/.test(org.email)) n.email = 'Enter an official contact email'
    setErr(n)
    if (!Object.keys(n).length) setStep(1)
  }
  const skipSetup = () => {
    if (!org.name.trim()) {
      updateOrg({
        name: currentUser?.name ? `${currentUser.name}'s Organisation` : 'My Organisation',
        city: 'Lagos',
        country: org.country,
        email: currentUser?.email || org.email || '',
      })
    }
    navigate('/app')
  }
  const finish = () => {
    const orgName = org.name.trim()
    if (orgName) {
      updateOrg({
        name: orgName,
        city: org.city.trim() || 'Lagos',
        country: org.country,
        address: org.address.trim(),
        phone: org.phone.trim(),
        email: org.email.trim(),
        timezone: org.timezone,
        currency: org.currency,
        logoUrl: org.logoUrl,
      })
    }
    const pname = prog.name.trim()
    if (pname && !programmes.some((p) => p.name.toLowerCase() === pname.toLowerCase())) {
      const pid = addProgramme({
        name: pname,
        season: prog.start.slice(0, 4) || '1448 AH',
        start: prog.start,
        end: prog.end,
        status: 'active',
        notes: 'Created during workspace onboarding.',
      })
      if (prog.pattern === 'daily' || prog.pattern === 'alternate') {
        const stepDays = prog.pattern === 'daily' ? 1 : 2
        const contactStr = [currentUser?.name || orgName, org.phone.trim()].filter(Boolean).join(' · ')
        for (let day = 1; day <= 30; day += stepDays) {
          const d = addDays(prog.start, day - 1)
          if (d > prog.end) break
          addEvent({
            programmeId: pid,
            name: `Iftar · Day ${day}`,
            day,
            date: d,
            time: '7:05 PM',
            venue: 'Main courtyard',
            expected: 200,
            status: 'draft',
            deadline: '',
            contact: contactStr,
            notes: '',
            pattern: prog.pattern as 'daily' | 'alternate',
          })
        }
      }
    }
    invites.filter((i) => /^\S+@\S+\.\S+$/.test(i.email)).forEach((i) => addMember({ name: '', email: i.email, roleId: i.roleId, status: 'invited', modules: [] }))
    navigate('/app')
  }
  return (
    <div className="min-h-screen bg-ivory-100">
      <header className="border-b border-sand-200 bg-ivory-50"><div className="max-w-2xl mx-auto px-5 h-16 flex items-center justify-between"><Logo /><button type="button" onClick={skipSetup} className="text-sm font-medium text-muted hover:text-ink">Skip setup</button></div></header>
      <div className="max-w-2xl mx-auto px-5 py-10">
        <ol className="flex items-center gap-2 mb-8" aria-label="Progress">
          {steps.map((s, i) => (
            <li key={s} className="flex items-center gap-2 flex-1 last:flex-none">
              <span className={cn('size-7 rounded-full text-xs font-bold flex items-center justify-center', i < step ? 'bg-pine-700 text-white' : i === step ? 'bg-gold-400 text-pine-950' : 'bg-sand-200 text-muted')}>{i < step ? <Check size={14} /> : i + 1}</span>
              <span className={cn('text-sm font-semibold hidden sm:block', i === step ? 'text-ink' : 'text-muted')}>{s}</span>
              {i < steps.length - 1 && <span className="flex-1 h-px bg-sand-300" />}
            </li>
          ))}
        </ol>
        <div className="bg-white border border-sand-200 rounded-xl shadow-card p-6 sm:p-8">
          {step === 0 && (
            <div className="space-y-5">
              <div><h1 className="text-2xl font-semibold text-pine-950">Tell us about your organisation</h1><p className="text-muted mt-1">This is shown on your public event pages so contributors know who is asking.</p></div>
              <Field label="Organisation name" required error={err.name}><Input value={org.name} invalid={!!err.name} onChange={(e) => setOrg({ ...org, name: e.target.value })} placeholder="e.g. Lagos Central Mosque" /></Field>
              <div className="grid sm:grid-cols-2 gap-4">
                <Field label="City or town" required error={err.city}><Input value={org.city} invalid={!!err.city} onChange={(e) => setOrg({ ...org, city: e.target.value })} placeholder="Lagos" /></Field>
                <Field label="Country"><Select value={org.country} onChange={(e) => setOrg({ ...org, country: e.target.value })}><option>Nigeria</option><option>Ghana</option><option>United Kingdom</option><option>Other</option></Select></Field>
              </div>
              <Field label="Address" hint="You choose later whether this is shown publicly."><Input value={org.address} onChange={(e) => setOrg({ ...org, address: e.target.value })} /></Field>
              <div className="grid sm:grid-cols-2 gap-4">
                <Field label="Official contact email" required error={err.email}><Input type="email" value={org.email} invalid={!!err.email} onChange={(e) => setOrg({ ...org, email: e.target.value })} /></Field>
                <Field label="Official phone / WhatsApp" hint="Format: +234 80x xxx xxxx"><Input type="tel" value={org.phone} onChange={(e) => setOrg({ ...org, phone: e.target.value })} placeholder="+234" /></Field>
              </div>
              <div className="grid sm:grid-cols-2 gap-4">
                <Field label="Timezone" required><Select value={org.timezone} onChange={(e) => setOrg({ ...org, timezone: e.target.value })}><option>Africa/Lagos</option><option>Africa/Accra</option><option>Europe/London</option></Select></Field>
                <Field label="Currency" required><Select value={org.currency} onChange={(e) => setOrg({ ...org, currency: e.target.value })}><option value="NGN">NGN (₦)</option><option value="GHS">GHS</option><option value="GBP">GBP</option></Select></Field>
              </div>
              <Field label="Logo" error={err.logo}>
                <div className="border border-dashed border-sand-300 rounded-md p-4 flex flex-wrap items-center justify-between gap-3 text-sm">
                  <div className="flex items-center gap-3 min-w-0">
                    {org.logoUrl ? (
                      <img src={org.logoUrl} alt="Selected organisation logo" className="size-12 rounded-md object-cover border border-sand-200 bg-white shrink-0" />
                    ) : (
                      <span className="size-10 rounded-md bg-ivory-100 text-pine-700 flex items-center justify-center shrink-0"><Upload size={18} /></span>
                    )}
                    <div className="min-w-0">
                      <p className="font-medium text-ink">{org.logoUrl ? 'Logo selected' : 'Upload organisation logo'}</p>
                      <p className="text-xs text-muted">PNG, JPG or WebP, up to 2 MB. Optional.</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white border border-sand-300 text-xs font-semibold text-ink hover:bg-ivory-50 cursor-pointer">
                      <Upload size={14} />
                      {org.logoUrl ? 'Change' : 'Choose file'}
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        className="sr-only"
                        onChange={async (e: ChangeEvent<HTMLInputElement>) => {
                          const file = e.target.files?.[0]
                          e.target.value = ''
                          if (!file) return
                          try {
                            const url = await uploadOrgAsset(file, 'logo', null)
                            setOrg((prev) => ({ ...prev, logoUrl: url }))
                            setErr((prev) => {
                              const next = { ...prev }
                              delete next.logo
                              return next
                            })
                          } catch (ex) {
                            setErr((prev) => ({ ...prev, logo: ex instanceof Error ? ex.message : 'Invalid image file' }))
                          }
                        }}
                      />
                    </label>
                    {org.logoUrl && (
                      <Button type="button" variant="ghost" size="sm" onClick={() => setOrg((prev) => ({ ...prev, logoUrl: '' }))}>
                        Remove
                      </Button>
                    )}
                  </div>
                </div>
              </Field>
              <div className="flex justify-end"><Button size="lg" onClick={next1}>Continue</Button></div>
            </div>
          )}
          {step === 1 && (
            <div className="space-y-5">
              <div><h1 className="text-2xl font-semibold text-pine-950">Invite your committee</h1><p className="text-muted mt-1">Invite people now or later. Roles are fully configurable in settings; you can also invite an Amir for oversight only.</p></div>
              {invites.map((inv, i) => (
                <div key={i} className="grid grid-cols-[1fr_auto] sm:grid-cols-[1fr_240px_auto] gap-2 items-end">
                  <Field label="Email address" hideOptional><Input type="email" value={inv.email} placeholder="committee@example.com" onChange={(e) => setInvites(invites.map((x, j) => (j === i ? { ...x, email: e.target.value } : x)))} /></Field>
                  <Field label="Role" hideOptional className="col-span-2 sm:col-span-1 order-3 sm:order-0"><Select value={inv.roleId} onChange={(e) => setInvites(invites.map((x, j) => (j === i ? { ...x, roleId: e.target.value } : x)))}>{roles.filter((r) => r.id !== 'owner').map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</Select></Field>
                  <Button type="button" variant="ghost" aria-label="Remove invite" onClick={() => setInvites(invites.filter((_, j) => j !== i))} className="px-2.5! h-11"><Trash2 size={17} /></Button>
                </div>
              ))}
              <Button variant="secondary" size="sm" onClick={() => setInvites([...invites, { email: '', roleId: 'member' }])}><Plus size={15} />Add another person</Button>
              <Alert tone="info">Invited people receive an email link. They only see the areas their role allows.</Alert>
              <div className="flex flex-wrap justify-between gap-2"><Button variant="ghost" onClick={() => setStep(0)}>Back</Button><div className="flex flex-wrap gap-2"><Button variant="secondary" onClick={() => setStep(2)}>Skip for now</Button><Button onClick={() => setStep(2)}>Continue</Button></div></div>
            </div>
          )}
          {step === 2 && (
            <div className="space-y-5">
              <div><h1 className="text-2xl font-semibold text-pine-950">Set up your first programme</h1><p className="text-muted mt-1">You can add events and requirements next. Nothing is published until you choose.</p></div>
              <Field label="Programme name" required><Input value={prog.name} onChange={(e) => setProg({ ...prog, name: e.target.value })} /></Field>
              <div className="grid sm:grid-cols-2 gap-4">
                <Field label="First day of Ramadan" required><Input type="date" value={prog.start} onChange={(e) => setProg({ ...prog, start: e.target.value })} /></Field>
                <Field label="Last day of Ramadan" required><Input type="date" value={prog.end} onChange={(e) => setProg({ ...prog, end: e.target.value })} /></Field>
              </div>
              <div><p className="text-sm font-semibold mb-1.5">How often will you serve iftar?</p>
                <OptionCards value={prog.pattern} onChange={(v) => setProg({ ...prog, pattern: v })} options={[{ value: 'daily', title: 'Every day', desc: 'One event per day' }, { value: 'alternate', title: 'Alternate days', desc: 'Every second day' }, { value: 'selected', title: 'Selected days', desc: 'I will choose dates' }]} /></div>
              <div className="flex justify-between"><Button variant="ghost" onClick={() => setStep(1)}>Back</Button><Button size="lg" onClick={finish}>Open my workspace</Button></div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
export { Textarea }
