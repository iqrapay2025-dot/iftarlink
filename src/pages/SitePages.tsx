import { useState } from 'react'
import { ArrowRight, Check, ChevronDown, Lock, Mail, MapPin, Phone, X, ShieldAlert, Eye, EyeOff, Globe, HandCoins, ShieldCheck, Database } from 'lucide-react'
import { Alert, Badge, Button, Field, Input, Reveal, Segmented, Select, StatusBadge, Textarea, cn, useToast } from '../components/ui'
import { CtaBand, IMG, PageHero, Photo, SectionHead } from '../components/SiteLayout'
import { Link, navigate } from '../lib/router'

/* ---------------- Features ---------------- */
const features = [
  { id: 'programmes', kick: 'Programmes & events', title: 'One programme, as many iftars as you run', d: 'Create a Ramadan programme, then schedule events daily, on alternate days, on selected days or on a fully custom pattern. Everything stays a private draft until you publish.', bullets: ['Calendar and list views of every iftar', 'Duplicate an event with or without its requirements and volunteer roles', 'Date changes flag existing pledges for review instead of silently altering them'], img: IMG.committee, demo: '/app/events', rows: [['Iftar · Day 13', 'Tue 2 Mar · 7:05 PM', 'published'], ['Iftar · Day 25', 'Sun 14 Mar', 'draft']] },
  { id: 'requirements', kick: 'Food & supply requirements', title: 'List exactly what each iftar needs', d: 'Add items with quantities in packs, bags, bottles, litres, trays, portions or your own units. A requirement can be split across many contributors.', bullets: ['Required, pledged, received and outstanding shown separately', 'Surplus is flagged, not refused', 'Adjust quantities. Existing pledges stay intact and the change is logged'], img: IMG.kitchen, demo: '/app/contributions', rows: [['Rice · 6 bags', '5 pledged · 2 received', 'confirmed'], ['Cooking oil · 25 L', '25 pledged · 25 received', 'received']] },
  { id: 'contributions', kick: 'Contributions', title: 'Pledges, receipts and money, kept honest', d: 'Record one-time material donations and partial contributions. Log cash and bank transfers as expected or received. IftarLink never touches the money.', bullets: ['Pledged is never confused with received', 'Money counts only after you confirm it arrived', 'Contributor details are private to authorised organisers'], img: IMG.dates, demo: '/app/contributions', rows: [['₦400,000 · transfer', 'Recorded 28 Feb', 'received'], ['₦300,000 · transfer', 'Expected Friday', 'expected']] },
  { id: 'sponsorships', kick: 'Recurring sponsorships', title: 'Sponsors who commit across many days', d: 'Record a sponsor who will supply water, dates or food across several iftars, delivered in bulk, daily or periodically. Each delivery is logged on its own.', bullets: ['Days covered and quantity per delivery', 'Actual delivery records with partial and missed deliveries', 'Change or withdraw a commitment with a private reason'], img: IMG.delivery, pos: '30% 50%', demo: '/app/sponsorships', rows: [['Bello & Sons · water', 'Daily · 100 bottles', 'active'], ['Maryam Oladipo · dates', 'Bulk · 360 packs', 'expected']] },
  { id: 'volunteers', kick: 'Volunteers', title: 'Fill every shift, see every gap', d: 'Publish roles with a shift, location and headcount. People register from a link without an account, and coordinators confirm, waitlist or decline.', bullets: ['Serving, kitchen, crowd control, set-up and general support', 'Confirmed vs outstanding places by role and event', 'Volunteer contact details visible only to coordinators'], img: IMG.serve, demo: '/app/volunteers', rows: [['Serving · Day 13', '8 of 10 confirmed', 'assigned'], ['Kitchen · Day 15', '3 of 8 confirmed', 'pending']] },
  { id: 'logistics', kick: 'Logistics', title: 'Light collection and delivery tracking', d: 'Create a task for anything that needs collecting: what, from where, to where, who and by when. No courier platform, no GPS, just clarity.', bullets: ['Unassigned, assigned, collection pending, collected, in transit, delivered', 'Late tasks surface on the dashboard', 'Record delivery with a short note'], img: IMG.delivery, pos: '80% 40%', demo: '/app/logistics', rows: [['Cooking oil, 45 L', 'Yaba → Centre store', 'transit'], ['Snacks, 12 trays', 'Itire → Courtyard', 'delivered']] },
  { id: 'public', kick: 'Public event pages', title: 'One link people trust and can use on a phone', d: 'Every published event gets a lightweight page that works in WhatsApp’s browser. Visitors see what is needed, pledge, volunteer and find official contacts.', bullets: ['Aggregate progress only, never donor names or amounts', 'Official payment details with a safety warning', 'Report a suspicious page, and share via WhatsApp'], img: IMG.hero, demo: '/e/e13', rows: [['Bottled water', '40 bottles still needed', 'pending'], ['Serving', '2 places open', 'pending']] },
]

export function FeaturesPage() {
  return (
    <>
      <PageHero eyebrow="Features" title="Everything a Ramadan committee needs, nothing it doesn’t" desc="Seven connected tools built around food, sponsors and volunteers, not generic event management." image={IMG.kitchen}>
        <Button variant="gold" size="lg" to="/signup">Get started free</Button><Button size="lg" to="/app" className="!bg-transparent border border-white/30 hover:!bg-white/10">Try the demo</Button>
      </PageHero>
      <div className="sticky top-[72px] sm:top-[84px] z-30 bg-white/95 backdrop-blur border-b border-sand-200 px-4 sm:px-8">
        <div className="flex gap-1.5 overflow-x-auto no-scrollbar py-2.5">{features.map((f) => <button key={f.id} onClick={() => navigate('/features#' + f.id)} className="px-3.5 py-1.5 rounded-full text-sm font-semibold whitespace-nowrap text-muted hover:bg-ivory-100 hover:text-ink">{f.kick}</button>)}</div>
      </div>
      <div className="px-4 sm:px-10 lg:px-12 py-10 space-y-16 sm:space-y-24">
        {features.map((f, i) => (
          <section key={f.id} id={f.id} className="scroll-mt-40 grid md:grid-cols-2 gap-8 md:gap-14 items-center">
            <Reveal dir={i % 2 ? 'right' : 'left'} className={cn(i % 2 === 1 && 'md:order-2')}>
              <p className="text-[11px] font-semibold tracking-widest uppercase text-muted">{f.kick}</p>
              <h2 className="text-2xl sm:text-3xl font-bold leading-tight mt-2">{f.title}</h2>
              <p className="text-muted mt-3 leading-relaxed">{f.d}</p>
              <ul className="mt-5 space-y-2.5 text-[15px]">{f.bullets.map((b) => <li key={b} className="flex gap-2.5"><span className="size-5 rounded-full bg-gold-400 flex items-center justify-center shrink-0 mt-0.5"><Check size={13} /></span>{b}</li>)}</ul>
              <Button variant="secondary" className="mt-6" to={f.demo}>See it in the demo <ArrowRight size={15} /></Button>
            </Reveal>
            <Reveal dir={i % 2 ? 'left' : 'right'} delay={100}>
              <div className="relative rounded-xl overflow-hidden aspect-[4/3] group">
                <Photo src={f.img} pos={f.pos} alt="" className="group-hover:scale-105" />
                <div className="absolute inset-x-3 bottom-3 sm:inset-x-4 sm:bottom-4 space-y-2">{f.rows.map(([a, b, st]) => <div key={a} className="bg-white/95 backdrop-blur rounded-lg p-2.5 sm:p-3 shadow-pop flex flex-wrap items-center justify-between gap-2 translate-y-1 group-hover:translate-y-0 transition-transform"><div className="min-w-0 flex-1"><p className="text-sm font-semibold truncate">{a}</p><p className="text-xs text-muted truncate">{b}</p></div><StatusBadge status={st} /></div>)}</div>
              </div>
            </Reveal>
          </section>
        ))}
      </div>
      <section className="px-4 sm:px-10 lg:px-12 pb-16">
        <SectionHead eyebrow="Scope discipline" title="Scope boundaries & what comes next" desc="Keeping the initial MVP focused so committees can rely on it from day one." />
        <Reveal>
          <div className="grid md:grid-cols-2 gap-5 mt-10">
            <div className="rounded-xl bg-ivory-100 border border-sand-200 p-6">
              <h3 className="font-bold text-lg text-ink">Out of scope at launch (MVP)</h3>
              <ul className="mt-4 space-y-2.5 text-sm text-muted">
                {[
                  'No payment processing, holding or routing of community funds.',
                  'No replacing WhatsApp, phone calls or personal community outreach.',
                  'No courier marketplace, route optimisation or live GPS vehicle tracking.',
                  'No public donor reliability scores, rankings or punitive history.',
                  'No full procurement or supplier marketplace.',
                ].map((t) => (
                  <li key={t} className="flex gap-2.5"><X size={16} className="text-clay-600 shrink-0 mt-0.5" /><span>{t}</span></li>
                ))}
              </ul>
            </div>
            <div className="rounded-xl bg-pine-50 border border-pine-100 p-6">
              <h3 className="font-bold text-lg text-pine-950">Post-MVP roadmap</h3>
              <ul className="mt-4 space-y-2.5 text-sm text-pine-900">
                {[
                  'Consent-based automated WhatsApp reminders and notifications.',
                  'Payment gateway integration only after trust, compliance, refund and safeguarding reviews.',
                  'Expense reporting, financial summaries and multi-branch oversight.',
                  'Attendance estimates, RSVP/check-in and food preparation tracking.',
                  'Year-round community meals (weekly meals, Jumu’ah, food drives, Eid) and international localisation.',
                ].map((t) => (
                  <li key={t} className="flex gap-2.5"><Check size={16} className="text-pine-700 shrink-0 mt-0.5" /><span>{t}</span></li>
                ))}
              </ul>
            </div>
          </div>
        </Reveal>
      </section>
      <CtaBand />
    </>
  )
}

/* ---------------- How it works ---------------- */
const organiserSteps = [
  { t: 'Create your workspace', d: 'An administrator creates the organisation with name, location, contact details and timezone. About three minutes.', img: IMG.committee },
  { t: 'Invite the committee', d: 'Add committee members, an Amir for oversight, and assign each person the areas they look after.', img: IMG.committee, pos: '20% 50%' },
  { t: 'Create the Ramadan programme', d: 'Set the season, then pick the days you serve iftar: every day, alternate days, the last ten nights, or your own selection.', img: IMG.kitchen },
  { t: 'Add requirements, roles and tasks', d: 'List the food and supplies each event needs, publish volunteer roles, and create collection tasks.', img: IMG.delivery },
  { t: 'Review and publish', d: 'Check each event, publish the ones you want public, and share the link on WhatsApp.', img: IMG.hero },
]
const faqs = [
  ['Do contributors need an account?', 'No. Contributors and volunteers use a public link without creating an account. They receive a private link to view or change their own pledge.'],
  ['Does IftarLink handle payments?', 'No. IftarLink only records cash and bank transfers that your organisation receives in its own accounts. It never collects, holds or routes money.'],
  ['Can we keep using WhatsApp and phone calls?', 'Yes, and we expect you to. In the MVP, IftarLink gives you share links and ready-made WhatsApp message text while keeping your existing WhatsApp, phone and manual process as a reliable fallback. Consent-based WhatsApp automation is on the post-MVP roadmap.'],
  ['What if a sponsor cannot deliver?', 'Mark the commitment as changed or withdrawn with a private reason. The requirement shows the gap again and you can contact other supporters. If they offer money instead, it is a proposed alternative until received.'],
  ['Who can see donor details?', 'Only authorised organisation members. Public pages show aggregate progress, never names, phone numbers or amounts. Public thanks are opt-in.'],
  ['Does it cost anything?', 'The core coordination platform launches free for mosques and communities. Long-term sustainability will come from optional future Pro and Enterprise tiers, add-on services and sponsored access—never from taking a cut of donations or paywalling privacy. We do not promise every future feature will remain free forever.'],
  ['Does it work on a weak connection?', 'Public pages are lightweight and designed for phones and WhatsApp’s in-app browser, with clear retry and error messages.'],
]

export function Faq({ items = faqs }: { items?: string[][] }) {
  const [open, setOpen] = useState<number | null>(0)
  return (
    <div className="divide-y divide-sand-200 border-y border-sand-200">
      {items.map(([q, a], i) => (
        <div key={q}>
          <button onClick={() => setOpen(open === i ? null : i)} aria-expanded={open === i} className="w-full flex items-center justify-between gap-4 py-4 text-left font-semibold hover:text-pine-700">{q}<ChevronDown size={18} className={cn('shrink-0 transition-transform duration-300', open === i && 'rotate-180')} /></button>
          <div className={cn('grid transition-[grid-template-rows] duration-300', open === i ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]')}><div className="overflow-hidden"><p className="pb-4 text-muted leading-relaxed max-w-2xl">{a}</p></div></div>
        </div>
      ))}
    </div>
  )
}

export function HowItWorksPage() {
  return (
    <>
      <PageHero eyebrow="How it works" title="From first meeting to the last iftar" desc="A simple path for organisers, a simpler one for contributors, and one honest record of what is promised versus received." image={IMG.serve}>
        <Button variant="gold" size="lg" to="/signup">Start setting up</Button>
      </PageHero>
      <section className="px-4 sm:px-10 lg:px-12 py-14 sm:py-16">
        <SectionHead eyebrow="For organisers" title="Five steps to a published iftar programme" left />
        <ol className="mt-10 space-y-6">
          {organiserSteps.map((s, i) => (
            <Reveal key={s.t} dir={i % 2 ? 'right' : 'left'}>
              <li className="group grid sm:grid-cols-[72px_1fr_260px] gap-5 items-center rounded-xl bg-ivory-100 p-4 sm:p-5 hover:bg-gold-50 hover:shadow-card transition-all">
                <span className="size-12 rounded-full bg-pine-900 text-gold-400 font-bold flex items-center justify-center text-lg group-hover:scale-110 transition-transform">{i + 1}</span>
                <div><h3 className="text-xl font-bold">{s.t}</h3><p className="text-muted mt-1 leading-relaxed">{s.d}</p></div>
                <div className="rounded-lg overflow-hidden h-36 hidden sm:block"><Photo src={s.img} pos={s.pos} alt="" className="group-hover:scale-110" /></div>
              </li>
            </Reveal>
          ))}
        </ol>
      </section>
      <section className="px-4 sm:px-10 lg:px-12 pb-16">
        <div className="rounded-xl bg-pine-900 text-white p-5 sm:p-12 relative overflow-hidden">
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_90%_0%,rgba(63,200,120,.3),transparent_60%)]" aria-hidden />
          <div className="relative">
            <p className="text-[11px] font-semibold tracking-widest uppercase text-mint">The pledge to receipt flow</p>
            <h2 className="text-2xl sm:text-3xl font-bold mt-2 max-w-xl">A promise becomes a record only when it arrives</h2>
            <div className="grid sm:grid-cols-3 gap-3 mt-6 sm:mt-8">
              <p className="sm:col-span-3 text-xs text-pine-200 mb-1">During our controlled Nigeria pilot, organisations keep their existing WhatsApp, phone and manual process as a fallback alongside IftarLink.</p>
            </div>
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3 mt-4">
              {[['Contributor pledges', 'submitted', 'Via the public link, no account.'], ['Organiser confirms', 'confirmed', 'Or automatic, if you configure it.'], ['Items arrive', 'partial', 'Record the actual quantity, even if partial.'], ['Fully received', 'received', 'Requirement coverage updates.']].map(([t, s, d], i) => (
                <Reveal key={t} delay={i * 100}><div className="rounded-lg bg-white/8 border border-white/10 p-4 h-full text-white hover:bg-white/15 transition-colors">
                  <StatusBadge status={s} /><p className="font-bold mt-3">{t}</p><p className="text-sm text-white/75 mt-1">{d}</p></div></Reveal>
              ))}
            </div>
          </div>
        </div>
      </section>
      <section className="px-4 sm:px-10 lg:px-12 pb-16 grid md:grid-cols-2 gap-10 items-center">
        <Reveal dir="left"><div className="rounded-xl overflow-hidden aspect-[4/3]"><Photo src={IMG.dates} alt="" className="hover:scale-105" /></div></Reveal>
        <Reveal dir="right">
          <p className="text-[11px] font-semibold tracking-widest uppercase text-muted">For contributors</p>
          <h2 className="text-3xl font-bold mt-2 leading-tight">Three taps from WhatsApp to a pledge</h2>
          <ol className="mt-6 space-y-5">{[['Open the link', 'See the event, the organisation and what is still needed.'], ['Choose an item and amount', 'Give any quantity. Extra is welcome, never refused.'], ['Share minimal details', 'Name and a phone or email. Visible only to organisers.']].map(([t, d], i) => (
            <li key={t} className="flex gap-4"><span className="size-9 rounded-full bg-gold-400 font-bold flex items-center justify-center shrink-0">{i + 1}</span><div><p className="font-bold">{t}</p><p className="text-muted text-sm">{d}</p></div></li>))}</ol>
          <Button className="mt-6" variant="secondary" to="/e/e13">Try the sample public page <ArrowRight size={15} /></Button>
        </Reveal>
      </section>
      <section className="px-4 sm:px-10 lg:px-12 pb-16 max-w-3xl mx-auto"><SectionHead title="Common questions" left /><div className="mt-6"><Faq /></div></section>
      <CtaBand />
    </>
  )
}

/* ---------------- Organisations ---------------- */
const mods = ['Programmes & events', 'Contributions', 'Financial records', 'Sponsorships', 'Volunteers', 'Logistics', 'Organisation settings']
const roleDefs: { id: string; name: string; desc: string; perms: ('none' | 'view' | 'manage')[] }[] = [
  { id: 'admin', name: 'Administrator', desc: 'Creates the workspace, manages members and settings.', perms: ['manage', 'manage', 'manage', 'manage', 'manage', 'manage', 'manage'] },
  { id: 'amir', name: 'Amir / oversight', desc: 'Oversees the programme and checks in periodically. Read-only by default, with optional approvals.', perms: ['view', 'view', 'view', 'view', 'view', 'view', 'none'] },
  { id: 'lead', name: 'Committee lead', desc: 'Coordinates the programme and its day-to-day operations.', perms: ['manage', 'manage', 'view', 'manage', 'manage', 'manage', 'none'] },
  { id: 'member', name: 'Committee member', desc: 'Manages only assigned areas, such as food, volunteers or logistics.', perms: ['view', 'none', 'none', 'none', 'manage', 'manage', 'none'] },
]
export function OrganisationsPage() {
  const [role, setRole] = useState('amir')
  const r = roleDefs.find((x) => x.id === role)!
  return (
    <>
      <PageHero eyebrow="For mosques and Islamic organisations" title="Your structure, not ours" desc="Some committees have an Amir who checks in weekly, others a lead who runs everything daily. IftarLink adapts to how you already work." image={IMG.committee}>
        <Button variant="gold" size="lg" to="/signup">Create your workspace</Button>
      </PageHero>
      <section className="px-4 sm:px-10 lg:px-12 py-14 sm:py-16">
        <SectionHead eyebrow="Roles & permissions" title="See what each role can do" desc="Roles are configurable and one person can hold more than one. Permissions are enforced on the server, not only hidden in the interface." />
        <Reveal><div className="mt-10 grid lg:grid-cols-[320px_1fr] gap-6">
          <div className="space-y-2">{roleDefs.map((x) => (
            <button key={x.id} onClick={() => setRole(x.id)} aria-pressed={role === x.id} className={cn('w-full text-left rounded-xl border p-4 transition-all', role === x.id ? 'border-pine-900 bg-pine-900 text-white shadow-pop' : 'border-sand-200 hover:border-pine-500 hover:bg-ivory-50')}>
              <p className="font-bold">{x.name}</p><p className={cn('text-sm mt-0.5', role === x.id ? 'text-white/75' : 'text-muted')}>{x.desc}</p></button>))}</div>
          <div key={role} className="anim-page rounded-xl bg-ivory-100 p-4 sm:p-6">
            <p className="font-bold text-lg">{r.name}</p><p className="text-sm text-muted mb-4">Default access, fully editable per organisation.</p>
            <ul className="grid sm:grid-cols-2 gap-2.5">{mods.map((m, i) => (
              <li key={m} className="bg-white rounded-lg p-3 flex flex-wrap items-center justify-between gap-2 text-sm font-semibold"><span>{m}</span>
                <Badge tone={r.perms[i] === 'manage' ? 'solid' : r.perms[i] === 'view' ? 'blue' : 'neutral'}>{r.perms[i] === 'manage' ? 'Manage' : r.perms[i] === 'view' ? 'View only' : 'No access'}</Badge></li>))}</ul>
            <p className="text-xs text-muted mt-4">Volunteers and contributors never need an account: they use public links and a private link to their own commitment. Platform administrators hold restricted support access with a full audit trail.</p>
          </div>
        </div></Reveal>
      </section>
      <section className="px-4 sm:px-10 lg:px-12 pb-16 grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {[['Alongside WhatsApp', 'Share links and prefilled messages. Your groups, calls and personal follow-ups stay exactly as they are.', IMG.hero], ['Built for a busy kitchen', 'Mobile-first screens that work on common Android phones and weak connections.', IMG.kitchen], ['Assign by area', 'Give food, volunteers, finance or logistics to the person who looks after it.', IMG.serve]].map(([t, d, img], i) => (
          <Reveal key={t} delay={i * 100}><div className="group rounded-xl overflow-hidden border border-sand-200 hover:shadow-pop hover:-translate-y-1 transition-all h-full">
            <div className="h-44 overflow-hidden"><Photo src={img} alt="" className="group-hover:scale-110" /></div><div className="p-5"><h3 className="font-bold text-lg">{t}</h3><p className="text-muted text-sm mt-1.5 leading-relaxed">{d}</p></div></div></Reveal>
        ))}
      </section>
      <section className="px-4 sm:px-10 lg:px-12 pb-16">
        <Reveal>
          <div className="rounded-xl bg-ivory-100 border border-sand-200 p-5 sm:p-8 flex flex-col md:flex-row gap-6 items-start md:items-center justify-between">
            <div className="max-w-2xl">
              <p className="text-[11px] font-semibold tracking-widest uppercase text-pine-700 flex items-center gap-1.5"><Globe size={13} />Nigeria-first, configurable anywhere</p>
              <h3 className="text-2xl font-bold mt-1.5">Designed around Nigerian realities without hard-coding them</h3>
              <p className="text-sm text-muted mt-2 leading-relaxed">Defaults to <b className="text-ink">Africa/Lagos</b> timezone, <b className="text-ink">NGN (₦)</b> currency, Nigerian phone formats, mobile-first screens for everyday Android devices, and flexible local item names and units—while storing country, timezone, currency and locale per organisation for international expansion.</p>
            </div>
            <Button variant="secondary" to="/plans">See plans & roadmap <ArrowRight size={15} /></Button>
          </div>
        </Reveal>
      </section>
      <section className="px-3 sm:px-6 pb-6"><Reveal><div className="rounded-xl bg-pine-900 text-white p-6 sm:p-12 grid md:grid-cols-2 gap-8 items-center">
        <div><p className="text-[11px] font-semibold tracking-widest uppercase text-mint">Free to coordinate, built to stay sustainable</p><h2 className="text-3xl font-bold mt-2">Free core coordination for mosques and communities</h2><p className="text-white/80 mt-3 leading-relaxed">Core workflows launch free. We are starting with a controlled pilot with mosques and Islamic centres in Nigeria—keeping your existing WhatsApp, phone and manual process as a fallback while we test and improve together.</p></div>
        <div className="flex gap-3 flex-wrap md:justify-end"><Button variant="gold" size="lg" to="/signup">Register your organisation</Button><Button size="lg" to="/plans" className="!bg-transparent border border-white/30 hover:!bg-white/10">Plans & sustainability</Button></div>
      </div></Reveal></section>
      <CtaBand title="Bring your committee together" />
    </>
  )
}

/* ---------------- Trust ---------------- */
export function TrustPage() {
  return (
    <>
      <PageHero eyebrow="Trust & privacy · Coordination without coercion" title="Designed for communities who are rightly careful online" desc="People are wary of digital appeals. IftarLink makes the organisation clear, protects contributor privacy by default, and never confuses a promise with something actually received." image={IMG.dates}>
        <Button variant="gold" size="lg" to="/e/e13">See a public page</Button>
      </PageHero>
      <section className="px-4 sm:px-10 lg:px-12 py-14 sm:py-16">
        <SectionHead title="Six commitments" />
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4 mt-10">
          {[
            ['Privacy by default', 'Contributor identity and contribution details are private. Public acknowledgement happens only if a contributor explicitly opts in.', Lock],
            ['No money handled & no donation cut', 'IftarLink never collects, holds or routes funds in the MVP, and does not take a percentage of charitable donations as its business model.', HandCoins],
            ['Coordination without coercion', 'There is no public reliability score and no punitive history. Internal status helps organisers plan, never to shame anyone.', Eye],
            ['Minimal data & secure manage links', 'Public forms collect only needed contact details, with rate limits and validation. Guest manage links are unguessable, expiring and token-hashed.', EyeOff],
            ['Donor data is never sold', 'Contributor details and giving histories are never sold or exposed to corporate sponsors, foundations or suppliers. Partnership reports stay aggregate.', ShieldAlert],
            ['Safety & privacy never paywalled', 'Core security controls, privacy defaults, server-side permissions and data export remain accessible regardless of subscription tier.', ShieldCheck],
          ].map(([t, d, I], i) => {
            const Ic = I as typeof Lock
            return <Reveal key={t as string} delay={i * 70}><div className="rounded-xl border border-sand-200 p-5 sm:p-6 h-full flex flex-col sm:flex-row gap-3 sm:gap-4 hover:-translate-y-1 hover:shadow-pop transition-all"><span className="size-11 rounded-full bg-gold-400 flex items-center justify-center shrink-0"><Ic size={20} /></span><div><h3 className="font-bold text-lg">{t as string}</h3><p className="text-muted mt-1.5 leading-relaxed text-sm">{d as string}</p></div></div></Reveal>
          })}
        </div>
      </section>
      <section className="px-4 sm:px-10 lg:px-12 pb-16">
        <SectionHead title="What the public sees, and what they never do" />
        <Reveal><div className="grid md:grid-cols-2 gap-4 mt-10">
          <div className="rounded-xl bg-pine-50 p-5 sm:p-6"><p className="font-bold text-lg flex items-center gap-2"><Check className="text-pine-700" />Shown on public pages</p>
            <ul className="mt-4 space-y-2.5 text-[15px]">{['Organisation name, location and official contacts', 'Event date, time, venue and deadline', 'Items needed and outstanding quantities', 'Overall progress, in aggregate', 'Open volunteer roles', 'Official payment details with a safety warning'].map((t) => <li key={t} className="flex gap-2.5"><Check size={17} className="text-pine-600 mt-0.5 shrink-0" />{t}</li>)}</ul></div>
          <div className="rounded-xl bg-clay-50 p-5 sm:p-6"><p className="font-bold text-lg flex items-center gap-2"><X className="text-clay-600" />Never shown publicly</p>
            <ul className="mt-4 space-y-2.5 text-[15px]">{['Donor names, phone numbers or emails', 'Individual contribution amounts or histories', 'Financial records', 'Volunteer contact lists', 'Internal notes', 'Which pledges were late or withdrawn'].map((t) => <li key={t} className="flex gap-2.5"><X size={17} className="text-clay-600 mt-0.5 shrink-0" />{t}</li>)}</ul></div>
        </div></Reveal>
      </section>
      <section className="px-4 sm:px-10 lg:px-12 pb-16 grid md:grid-cols-2 gap-10 items-center">
        <Reveal dir="left"><div><p className="text-[11px] font-semibold tracking-widest uppercase text-muted">Organisation verification</p><h2 className="text-3xl font-bold mt-2 leading-tight">A verified badge is earned, not assumed</h2>
          <ol className="mt-6 space-y-4">{[['Identity', 'Name and address are provided.'], ['Official contacts', 'Phone and email are confirmed.'], ['Leadership confirmation', 'An imam, Amir or board member confirms authority.'], ['Review', 'A person reviews the details before the badge appears.']].map(([t, d], i) => <li key={t} className="flex gap-4"><span className="size-8 rounded-full bg-pine-900 text-gold-400 text-sm font-bold flex items-center justify-center shrink-0">{i + 1}</span><div><p className="font-bold">{t}</p><p className="text-sm text-muted">{d}</p></div></li>)}</ol></div></Reveal>
        <Reveal dir="right"><div className="rounded-xl overflow-hidden aspect-[4/3]"><Photo src={IMG.serve} alt="" className="hover:scale-105" /></div></Reveal>
      </section>
      <section className="px-4 sm:px-10 lg:px-12 pb-16 space-y-6">
        <Reveal>
          <div className="rounded-xl bg-ivory-100 border border-sand-200 p-5 sm:p-8 flex flex-col sm:flex-row gap-4 items-start">
            <span className="size-10 rounded-full bg-pine-900 text-gold-400 flex items-center justify-center shrink-0 mt-0.5"><Database size={18} /></span>
            <div>
              <h3 className="font-bold text-lg text-ink">Data protection & governance</h3>
              <p className="text-sm text-muted mt-1.5 leading-relaxed">IftarLink enforces role-based access, server-side authorisation, database row-level security and auditable activity logs for sensitive changes. Before public launch, data retention, deletion and incident-response procedures are reviewed against applicable Nigerian law, including the <b className="text-ink">Nigeria Data Protection Act (NDPA)</b>.</p>
            </div>
          </div>
        </Reveal>
        <Reveal><Alert tone="warn" title="Tips for contributors">Before sending any money, call the organisation using the official number on its page to confirm the account details. IftarLink will never ask for payment in a private chat. See something wrong? Use “Report this page” on any public event.</Alert></Reveal>
      </section>
      <CtaBand title="Build trust with your community" desc="Clear identity, private by default and honest records." />
    </>
  )
}

/* ---------------- Contact ---------------- */
export function ContactPage() {
  const toast = useToast()
  const [f, setF] = useState({ name: '', email: '', org: '', topic: 'pilot', msg: '' })
  const [err, setErr] = useState<Record<string, string>>({}); const [busy, setBusy] = useState(false); const [sent, setSent] = useState(false)
  const submit = () => {
    const n: Record<string, string> = {}
    if (f.name.trim().length < 2) n.name = 'Please enter your name'
    if (!/^\S+@\S+\.\S+$/.test(f.email)) n.email = 'Enter a valid email address'
    if (f.msg.trim().length < 10) n.msg = 'Tell us a little more (at least 10 characters)'
    setErr(n); if (Object.keys(n).length) return
    setBusy(true); setTimeout(() => { setBusy(false); setSent(true); toast('Message sent') }, 800)
  }
  return (
    <>
      <PageHero eyebrow="Help & contact" title="Talk to a person" desc="Questions about setting up, joining the pilot or reporting a problem? We read every message." />
      <section className="px-4 sm:px-10 lg:px-12 py-14 sm:py-16 grid lg:grid-cols-[1.1fr_0.9fr] gap-10">
        <Reveal dir="left"><div className="rounded-xl border border-sand-200 p-5 sm:p-8">
          {sent ? (
            <div className="text-center py-8"><span className="mx-auto size-14 rounded-full bg-pine-100 text-pine-700 flex items-center justify-center mb-3"><Check size={28} /></span><h2 className="text-2xl font-bold">Thank you, {f.name.split(' ')[0]}</h2><p className="text-muted mt-2">We will reply to {f.email} within two working days.</p><Button variant="secondary" className="mt-6" onClick={() => { setSent(false); setF({ name: '', email: '', org: '', topic: 'pilot', msg: '' }) }}>Send another message</Button></div>
          ) : (
            <div className="space-y-4"><h2 className="text-2xl font-bold">Send a message</h2>
              <div className="grid sm:grid-cols-2 gap-4"><Field label="Your name" required error={err.name}><Input value={f.name} invalid={!!err.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field><Field label="Email" required error={err.email}><Input type="email" value={f.email} invalid={!!err.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></Field></div>
              <div className="grid sm:grid-cols-2 gap-4"><Field label="Organisation"><Input value={f.org} onChange={(e) => setF({ ...f, org: e.target.value })} /></Field><Field label="Topic" required><Select value={f.topic} onChange={(e) => setF({ ...f, topic: e.target.value })}><option value="pilot">Join the pilot</option><option value="setup">Help with setup</option><option value="partnership">Institutional / sponsored access partnership</option><option value="report">Report a page</option><option value="other">Something else</option></Select></Field></div>
              <Field label="Message" required error={err.msg}><Textarea rows={5} value={f.msg} onChange={(e) => setF({ ...f, msg: e.target.value })} /></Field>
              <Button size="lg" loading={busy} onClick={submit}>Send message</Button></div>
          )}
        </div></Reveal>
        <Reveal dir="right"><div className="space-y-4">
          {[[Mail, 'Email', 'hello@iftarlink-demo.example'], [Phone, 'WhatsApp / phone', '+234 800 000 0000 (demo)'], [MapPin, 'Based in', 'Lagos, Nigeria (demo)']].map(([I, t, d]) => { const Ic = I as typeof Mail; return <div key={t as string} className="flex gap-4 rounded-xl bg-ivory-100 p-4 hover:bg-gold-50 transition-colors"><span className="size-10 rounded-full bg-pine-900 text-gold-400 flex items-center justify-center shrink-0"><Ic size={18} /></span><div><p className="font-bold">{t as string}</p><p className="text-sm text-muted">{d as string}</p></div></div> })}
          <div className="rounded-xl overflow-hidden h-48"><Photo src={IMG.committee} alt="" className="hover:scale-105" /></div>
        </div></Reveal>
      </section>
      <section className="px-4 sm:px-10 lg:px-12 pb-16 max-w-3xl mx-auto"><SectionHead title="Frequently asked questions" left /><div className="mt-6"><Faq /></div></section>
    </>
  )
}

export function NotFoundPage() {
  return (
    <section className="relative bg-pine-900 text-white px-6 py-40 text-center overflow-hidden">
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_100%,rgba(63,200,120,.3),transparent_60%)]" aria-hidden />
      <div className="relative"><p className="text-mint font-bold">404</p><h1 className="text-4xl sm:text-5xl font-bold mt-2">This page could not be found</h1><p className="text-white/75 mt-3">The link may be wrong or the page may have moved.</p>
        <div className="mt-8 flex justify-center gap-3 flex-wrap"><Button variant="gold" size="lg" to="/">Back to home</Button><Button size="lg" to="/contact" className="!bg-transparent border border-white/30">Get help</Button></div></div>
    </section>
  )
}
export { Link, Segmented }
