import { useState } from 'react'
import { ArrowRight, Check, ChevronDown, Lock, Mail, MapPin, Phone, X, ShieldAlert, Eye, EyeOff, Globe, HandCoins, ShieldCheck, Database } from 'lucide-react'
import { Alert, Badge, Button, Field, Input, InstagramIcon, Reveal, SOCIAL_LINKS, Segmented, Select, StatusBadge, Textarea, XIcon, cn, useToast } from '../components/ui'
import { CtaBand, PageHero, SectionHead } from '../components/SiteLayout'
import { Link, navigate } from '../lib/router'

/* ---------------- Features ---------------- */
const features = [
  { id: 'programmes', kick: 'Programmes & events', title: 'One programme, as many iftars as you run', d: 'Create a Ramadan programme, then schedule events daily, on alternate days, on selected days or on a fully custom pattern. Everything stays a private draft until you publish.', bullets: ['Calendar and list views of every iftar', 'Duplicate an event with or without its requirements and volunteer roles', 'Date changes flag existing pledges for review instead of silently altering them'], link: '/signup', rows: [['Scheduled night', 'Time & venue set', 'published'], ['Upcoming draft', 'Hidden until ready', 'draft']] },
  { id: 'requirements', kick: 'Food & supply requirements', title: 'List exactly what each iftar needs', d: 'Add items with quantities in packs, bags, bottles, litres, trays, portions or your own units. A requirement can be split across many contributors.', bullets: ['Required, pledged, received and outstanding shown separately', 'Surplus is flagged, not refused', 'Adjust quantities. Existing pledges stay intact and the change is logged'], link: '/signup', rows: [['Staples & grains', 'Pledged vs received tracked', 'confirmed'], ['Cooking oil', 'Marked received on delivery', 'received']] },
  { id: 'contributions', kick: 'Contributions', title: 'Pledges, receipts and money, kept honest', d: 'Record one-time material donations and partial contributions. Log cash and bank transfers as expected or received. IftarLink never touches the money.', bullets: ['Pledged is never confused with received', 'Money counts only after you confirm it arrived', 'Contributor details are private to authorised organisers'], link: '/signup', rows: [['Bank transfer', 'Recorded after confirmation', 'received'], ['Expected contribution', 'Marked pending arrival', 'expected']] },
  { id: 'sponsorships', kick: 'Recurring sponsorships', title: 'Sponsors who commit across many days', d: 'Record a sponsor who will supply water, dates or food across several iftars, delivered in bulk, daily or periodically. Each delivery is logged on its own.', bullets: ['Days covered and quantity per delivery', 'Actual delivery records with partial and missed deliveries', 'Change or withdraw a commitment with a private reason'], link: '/signup', rows: [['Daily sponsor schedule', 'Batch deliveries logged', 'active'], ['Bulk supply', 'Scheduled delivery tracked', 'expected']] },
  { id: 'volunteers', kick: 'Volunteers', title: 'Fill every shift, see every gap', d: 'Publish roles with a shift, location and headcount. People register from a link without an account, and coordinators confirm, waitlist or decline.', bullets: ['Serving, kitchen, crowd control, set-up and general support', 'Confirmed vs outstanding places by role and event', 'Volunteer contact details visible only to coordinators'], link: '/signup', rows: [['Serving shift', 'Confirmed vs open spots', 'assigned'], ['Kitchen team', 'Registration open', 'pending']] },
  { id: 'logistics', kick: 'Logistics', title: 'Light collection and delivery tracking', d: 'Create a task for anything that needs collecting: what, from where, to where, who and by when. No courier platform, no GPS, just clarity.', bullets: ['Unassigned, assigned, collection pending, collected, in transit, delivered', 'Late tasks surface on the dashboard', 'Record delivery with a short note'], link: '/signup', rows: [['Pickup assignment', 'En route to store', 'transit'], ['Store delivery', 'Confirmed delivered', 'delivered']] },
  { id: 'public', kick: 'Public event pages', title: 'One link people trust and can use on a phone', d: 'Every published event gets a lightweight page that works in WhatsApp’s browser. Visitors see what is needed, pledge, volunteer and find official contacts.', bullets: ['Aggregate progress only, never donor names or amounts', 'Official payment details with a safety warning', 'Report a suspicious page, and share via WhatsApp'], link: '/signup', rows: [['Needs progress', 'Open items prioritised', 'pending'], ['Volunteer shifts', 'Direct mobile sign-up', 'pending']] },
]

export function FeaturesPage() {
  return (
    <>
      <PageHero
        eyebrow="Features"
        title="Everything a Ramadan committee needs, nothing it doesn’t"
        desc="Seven connected tools built around food, sponsors and volunteers, not generic event management."
        image={{ src: '/images/features-coordination.jpg?v=2', alt: 'Ramadan volunteers organising mosque food and water supplies' }}
      >
        <Button variant="gold" size="lg" to="/signup">Get started free</Button><Button size="lg" to="/signin" className="bg-transparent! border border-white/30 hover:bg-white/10!">Sign in</Button>
      </PageHero>
      <div className="sticky top-15 sm:top-20 z-30 bg-white/95 backdrop-blur border-b border-sand-200 px-4 sm:px-8">
        <div className="flex gap-1.5 overflow-x-auto no-scrollbar py-2 sm:py-2.5">{features.map((f) => <button key={f.id} onClick={() => navigate('/features#' + f.id)} className="px-3 py-1.5 rounded-full text-xs sm:text-sm font-semibold whitespace-nowrap text-muted hover:bg-ivory-100 hover:text-ink">{f.kick}</button>)}</div>
      </div>
      <div className="px-4 sm:px-10 lg:px-12 py-8 sm:py-10 space-y-12 sm:space-y-24">
        {features.map((f, i) => (
          <section key={f.id} id={f.id} className="scroll-mt-36 grid md:grid-cols-2 gap-6 sm:gap-8 md:gap-14 items-center">
            <Reveal dir={i % 2 ? 'right' : 'left'} className={cn(i % 2 === 1 && 'md:order-2')}>
              <p className="text-[11px] font-semibold tracking-widest uppercase text-muted">{f.kick}</p>
              <h2 className="text-xl sm:text-2xl lg:text-3xl font-bold leading-tight mt-2">{f.title}</h2>
              <p className="text-sm sm:text-base text-muted mt-2.5 sm:mt-3 leading-relaxed">{f.d}</p>
              <ul className="mt-4 sm:mt-5 space-y-2.5 text-sm sm:text-[15px]">{f.bullets.map((b) => <li key={b} className="flex gap-2.5"><span className="size-5 rounded-full bg-gold-400 flex items-center justify-center shrink-0 mt-0.5"><Check size={13} /></span>{b}</li>)}</ul>
              <Button variant="secondary" className="mt-5 sm:mt-6" to={f.link}>Get started <ArrowRight size={15} /></Button>
            </Reveal>
            <Reveal dir={i % 2 ? 'left' : 'right'} delay={100}>
              <div className="rounded-xl bg-ivory-100 border border-sand-200 p-4 sm:p-6 space-y-2.5 sm:space-y-3">
                <p className="text-xs font-semibold uppercase tracking-wider text-pine-700">{f.kick}</p>
                {f.rows.map(([a, b, st]) => (
                  <div key={a} className="bg-white rounded-lg p-3 sm:p-3.5 shadow-card flex flex-col items-start sm:flex-row sm:items-center sm:justify-between gap-2">
                    <div className="min-w-0 sm:flex-1"><p className="text-[13px] sm:text-sm font-semibold text-ink">{a}</p><p className="text-xs text-muted mt-0.5">{b}</p></div>
                    <StatusBadge status={st} />
                  </div>
                ))}
              </div>
            </Reveal>
          </section>
        ))}
      </div>
      <section className="px-4 sm:px-10 lg:px-12 pb-12 sm:pb-16">
        <SectionHead eyebrow="Built for mosque trust" title="Clear boundaries that keep your programme safe" desc="Simple safeguards designed around how mosque committees actually operate." />
        <div className="grid md:grid-cols-2 gap-4 sm:gap-5 mt-8 sm:mt-10 items-stretch">
          <Reveal dir="left" className="h-full">
            <div className="h-full rounded-xl bg-ivory-100 border border-sand-200 p-4 sm:p-6">
              <h3 className="font-bold text-base sm:text-lg text-ink">How donations &amp; privacy stay safe</h3>
              <ul className="mt-4 space-y-2.5 text-sm text-muted">
                {[
                  'All bank transfers go straight to your mosque’s own verified account — never through us.',
                  'Works alongside your WhatsApp groups, phone calls and handwritten notes.',
                  'Donor names and phone numbers are visible only to authorised organisers.',
                  'No public donor rankings, scores or shaming — ever.',
                ].map((t) => (
                  <li key={t} className="flex gap-2.5"><Check size={16} className="text-pine-700 shrink-0 mt-0.5" /><span>{t}</span></li>
                ))}
              </ul>
            </div>
          </Reveal>
          <Reveal dir="right" delay={80} className="h-full">
            <div className="h-full rounded-xl bg-pine-50 border border-pine-100 p-4 sm:p-6">
              <h3 className="font-bold text-base sm:text-lg text-pine-950">Growing with your community</h3>
              <ul className="mt-4 space-y-2.5 text-sm text-pine-900">
                {[
                  'Optional WhatsApp reminders sent only when supporters opt in.',
                  'Consolidated reports for foundations and multi-branch mosque networks.',
                  'Meal preparation counts and gate check-in tracking for busy nights.',
                  'Year-round community feeding: Jumu’ah meals, food drives and Eid distribution.',
                ].map((t) => (
                  <li key={t} className="flex gap-2.5"><Check size={16} className="text-pine-700 shrink-0 mt-0.5" /><span>{t}</span></li>
                ))}
              </ul>
            </div>
          </Reveal>
        </div>
      </section>
      <CtaBand />
    </>
  )
}

/* ---------------- How it works ---------------- */
const organiserSteps = [
  { t: 'Create your workspace', d: 'An administrator creates the organisation with name, location, contact details and timezone. About three minutes.' },
  { t: 'Invite the committee', d: 'Add committee members, an Amir for oversight, and assign each person the areas they look after.' },
  { t: 'Create the Ramadan programme', d: 'Set the season, then pick the days you serve iftar: every day, alternate days, the last ten nights, or your own selection.' },
  { t: 'Add requirements, roles and tasks', d: 'List the food and supplies each event needs, publish volunteer roles, and create collection tasks.' },
  { t: 'Review and publish', d: 'Check each event, publish the ones you want public, and share the link on WhatsApp.' },
]
const faqs = [
  ['Do contributors need an account?', 'No. Donors and volunteers can use your public event link without signing up. They also receive a private link to view or update their own pledge.'],
  ['Does IftarLink hold our donations?', 'No. All transfers go directly to your mosque’s own verified bank account. IftarLink simply helps you track what was promised and confirm what arrived.'],
  ['Can we keep using WhatsApp and phone calls?', 'Yes. IftarLink gives you short shareable links and ready-to-send WhatsApp messages so it fits right into your existing group chats and phone follow-ups.'],
  ['What if a sponsor cannot deliver?', 'Mark the pledge as changed or withdrawn with a private note. The remaining gap immediately shows up again so your team can arrange an alternative.'],
  ['Who can see donor details?', 'Only authorised members of your mosque committee. Public pages show overall progress totals only — never donor names, phone numbers, or individual amounts.'],
  ['Does it cost anything?', 'IftarLink is free for mosques and Muslim communities to run their Ramadan programmes. We never take a cut of charitable donations.'],
  ['Does it work on slow mobile data?', 'Yes. Public event pages are lightweight and built to load quickly inside WhatsApp’s mobile browser.'],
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
      <PageHero
        eyebrow="How it works"
        title="From first meeting to the last iftar"
        desc="A simple path for organisers, a simpler one for contributors, and one honest record of what is promised versus received."
        image={{ src: '/images/how-it-works-flow.jpg?v=2', alt: 'Organiser and supporters handing over Ramadan iftar boxes at the mosque entrance' }}
      >
        <Button variant="gold" size="lg" to="/signup">Start setting up</Button>
      </PageHero>
      <section className="px-4 sm:px-10 lg:px-12 py-10 sm:py-16">
        <SectionHead eyebrow="For organisers" title="Five steps to a published iftar programme" left />
        <ol className="mt-8 sm:mt-10 space-y-3.5 sm:space-y-4">
          {organiserSteps.map((s, i) => (
            <Reveal key={s.t} dir={i % 2 ? 'right' : 'left'}>
              <li className="group grid sm:grid-cols-[72px_1fr] gap-3.5 sm:gap-5 items-center rounded-xl bg-ivory-100 p-4 sm:p-6 hover:bg-gold-50 hover:shadow-card transition-all">
                <span className="size-10 sm:size-12 rounded-full bg-pine-900 text-gold-400 font-bold flex items-center justify-center text-base sm:text-lg group-hover:scale-110 transition-transform">{i + 1}</span>
                <div><h3 className="text-base sm:text-xl font-bold">{s.t}</h3><p className="text-sm sm:text-base text-muted mt-1 leading-relaxed">{s.d}</p></div>
              </li>
            </Reveal>
          ))}
        </ol>
      </section>
      <section className="px-4 sm:px-10 lg:px-12 pb-12 sm:pb-16">
        <div className="rounded-xl bg-pine-900 text-white p-4 sm:p-10 lg:p-12 relative overflow-hidden">
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_90%_0%,rgba(63,200,120,.3),transparent_60%)]" aria-hidden />
          <div className="relative">
            <p className="text-[11px] font-semibold tracking-widest uppercase text-mint">The pledge to receipt flow</p>
            <h2 className="text-xl sm:text-2xl lg:text-3xl font-bold mt-2 max-w-xl leading-snug">A promise becomes a record only when it arrives</h2>
            <div className="grid sm:grid-cols-3 gap-3 mt-4 sm:mt-8">
              <p className="sm:col-span-3 text-xs text-pine-200 mb-1">Works smoothly alongside your existing WhatsApp groups, phone calls, and notebooks.</p>
            </div>
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3 mt-4">
              {[['Contributor pledges', 'submitted', 'Via the public link, no account.'], ['Organiser confirms', 'confirmed', 'Or automatic, if you configure it.'], ['Items arrive', 'partial', 'Record the actual quantity, even if partial.'], ['Fully received', 'received', 'Requirement coverage updates.']].map(([t, s, d], i) => (
                <Reveal key={t} delay={i * 100}><div className="rounded-lg bg-white/8 border border-white/10 p-3.5 sm:p-4 h-full text-white hover:bg-white/15 transition-colors">
                  <StatusBadge status={s} /><p className="font-bold text-sm sm:text-base mt-2.5 sm:mt-3">{t}</p><p className="text-xs sm:text-sm text-white/75 mt-1">{d}</p></div></Reveal>
              ))}
            </div>
          </div>
        </div>
      </section>
      <section className="px-4 sm:px-10 lg:px-12 pb-12 sm:pb-16">
        <Reveal>
          <div className="rounded-xl bg-ivory-100 border border-sand-200 p-5 sm:p-10 max-w-3xl mx-auto">
            <p className="text-[11px] font-semibold tracking-widest uppercase text-muted">For contributors</p>
            <h2 className="text-xl sm:text-2xl lg:text-3xl font-bold mt-2 leading-snug">Three taps from WhatsApp to a pledge</h2>
            <ol className="mt-5 sm:mt-6 space-y-4 sm:space-y-5">{[['Open the link', 'See the event, the organisation and what is still needed.'], ['Choose an item and amount', 'Give any quantity. Extra is welcome, never refused.'], ['Share minimal details', 'Name and a phone or email. Visible only to organisers.']].map(([t, d], i) => (
              <li key={t} className="flex gap-3.5 sm:gap-4"><span className="size-8 sm:size-9 rounded-full bg-gold-400 text-sm font-bold flex items-center justify-center shrink-0">{i + 1}</span><div><p className="font-bold text-sm sm:text-base">{t}</p><p className="text-muted text-xs sm:text-sm">{d}</p></div></li>))}</ol>
            <Button className="mt-6 sm:whitespace-nowrap" variant="secondary" to="/signup">Create your event page <ArrowRight size={15} /></Button>
          </div>
        </Reveal>
      </section>
      <section className="px-4 sm:px-10 lg:px-12 pb-12 sm:pb-16 max-w-3xl mx-auto"><SectionHead title="Common questions" left /><div className="mt-6"><Faq /></div></section>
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
      <PageHero
        eyebrow="For mosques and Islamic organisations"
        title="Your structure, not ours"
        desc="Some committees have an Amir who checks in weekly, others a lead who runs everything daily. IftarLink adapts to how you already work."
        image={{ src: '/images/organisations-committee.jpg?v=2', alt: 'Mosque Ramadan committee planning iftar logistics together' }}
      >
        <Button variant="gold" size="lg" to="/signup">Create your workspace</Button>
      </PageHero>
      <section className="px-4 sm:px-10 lg:px-12 py-10 sm:py-16">
        <SectionHead eyebrow="Roles & permissions" title="See what each role can do" desc="Roles are configurable and one person can hold more than one. Permissions are enforced on the server, not only hidden in the interface." />
        <Reveal><div className="mt-8 sm:mt-10 grid lg:grid-cols-[320px_1fr] gap-5 sm:gap-6">
          <div className="space-y-2">{roleDefs.map((x) => (
            <button key={x.id} onClick={() => setRole(x.id)} aria-pressed={role === x.id} className={cn('w-full text-left rounded-xl border p-3.5 sm:p-4 transition-all', role === x.id ? 'border-pine-900 bg-pine-900 text-white shadow-pop' : 'border-sand-200 hover:border-pine-500 hover:bg-ivory-50')}>
              <p className="font-bold text-sm sm:text-base">{x.name}</p><p className={cn('text-xs sm:text-sm mt-0.5', role === x.id ? 'text-white/75' : 'text-muted')}>{x.desc}</p></button>))}</div>
          <div key={role} className="anim-page rounded-xl bg-ivory-100 p-4 sm:p-6">
            <p className="font-bold text-base sm:text-lg">{r.name}</p><p className="text-xs sm:text-sm text-muted mb-4">Default access, fully editable per organisation.</p>
            <ul className="grid sm:grid-cols-2 gap-2.5">{mods.map((m, i) => (
              <li key={m} className="bg-white rounded-lg p-3 flex items-center justify-between gap-2 text-[13px] sm:text-sm font-semibold"><span>{m}</span>
                <Badge tone={r.perms[i] === 'manage' ? 'solid' : r.perms[i] === 'view' ? 'blue' : 'neutral'}>{r.perms[i] === 'manage' ? 'Manage' : r.perms[i] === 'view' ? 'View only' : 'No access'}</Badge></li>))}</ul>
            <p className="text-xs text-muted mt-4">Volunteers and contributors never need an account: they use public links and a private link to their own commitment. Platform administrators hold restricted support access with a full audit trail.</p>
          </div>
        </div></Reveal>
      </section>
      <section className="px-4 sm:px-10 lg:px-12 pb-12 sm:pb-16 grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {[['Alongside WhatsApp', 'Share links and prefilled messages. Your groups, calls and personal follow-ups stay exactly as they are.'], ['Built for a busy kitchen', 'Mobile-first screens that work on common Android phones and weak connections.'], ['Assign by area', 'Give food, volunteers, finance or logistics to the person who looks after it.']].map(([t, d], i) => (
          <Reveal key={t} delay={i * 100}><div className="rounded-xl bg-ivory-100 border border-sand-200 hover:shadow-pop hover:-translate-y-1 transition-all h-full p-4 sm:p-6">
            <h3 className="font-bold text-base sm:text-lg text-ink">{t}</h3><p className="text-muted text-sm mt-1.5 sm:mt-2 leading-relaxed">{d}</p></div></Reveal>
        ))}
      </section>
      <section className="px-4 sm:px-10 lg:px-12 pb-12 sm:pb-16">
        <Reveal>
          <div className="rounded-xl bg-ivory-100 border border-sand-200 p-5 sm:p-8 flex flex-col md:flex-row gap-5 sm:gap-6 items-start md:items-center justify-between">
            <div className="max-w-2xl">
              <p className="text-[11px] font-semibold tracking-widest uppercase text-pine-700 flex items-center gap-1.5"><Globe size={13} />Nigeria-first, configurable anywhere</p>
              <h3 className="text-xl sm:text-2xl font-bold mt-1.5 leading-snug">Designed around Nigerian realities without hard-coding them</h3>
              <p className="text-sm text-muted mt-2 leading-relaxed">Defaults to <b className="text-ink">Africa/Lagos</b> timezone, <b className="text-ink">NGN (₦)</b> currency, Nigerian phone formats, mobile-first screens for everyday Android devices, and flexible local item names and units—while storing country, timezone, currency and locale per organisation for international expansion.</p>
            </div>
            <Button variant="secondary" to="/plans" className="sm:whitespace-nowrap">See plans &amp; roadmap <ArrowRight size={15} /></Button>
          </div>
        </Reveal>
      </section>
      <section className="px-3 sm:px-6 pb-6"><Reveal><div className="rounded-xl bg-pine-900 text-white p-5 sm:p-10 lg:p-12 grid md:grid-cols-2 gap-6 sm:gap-8 items-center">
        <div><p className="text-[11px] font-semibold tracking-widest uppercase text-mint">Free for mosques &amp; communities</p><h2 className="text-xl sm:text-2xl lg:text-3xl font-bold mt-2 leading-snug">Run your full Ramadan programme at zero cost</h2><p className="text-sm sm:text-base text-white/80 mt-2.5 sm:mt-3 leading-relaxed">Keep using your WhatsApp groups, phone calls, and your own mosque bank account — IftarLink simply brings every pledge, supply need, and volunteer shift into one calm view.</p></div>
        <div className="flex gap-2.5 sm:gap-3 flex-wrap md:justify-end"><Button variant="gold" size="lg" to="/signup">Register your organisation</Button><Button size="lg" to="/plans" className="bg-transparent! border border-white/30 hover:bg-white/10!">What’s included free</Button></div>
      </div></Reveal></section>
      <CtaBand title="Bring your committee together" />
    </>
  )
}

/* ---------------- Trust ---------------- */
export function TrustPage() {
  return (
    <>
      <PageHero
        eyebrow="Trust & privacy"
        title="Designed for communities who are rightly careful online"
        desc="People want to know their donations reach the right mosque. IftarLink verifies every organisation, protects donor privacy by default, and never confuses a promise with something actually received."
        image={{ src: '/images/trust-amanah.jpg', alt: 'Community trust and donor privacy under illuminated mosque arches' }}
      >
        <Button variant="gold" size="lg" to="/signup">Register your organisation</Button>
      </PageHero>
      <section className="px-4 sm:px-10 lg:px-12 py-10 sm:py-16">
        <SectionHead title="Six commitments" />
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4 mt-8 sm:mt-10 items-stretch">
          {[
            ['Privacy by default', 'Donor names and contact details stay private with your committee. Public thanks only appear if a contributor chooses to opt in.', Lock],
            ['Direct to your bank — zero cut', 'Donations go straight into your mosque’s own verified bank account. IftarLink never holds funds or takes a percentage.', HandCoins],
            ['Respectful, private tracking', 'There are no public donor scores, leaderboards or shaming. Status tracking helps your team plan calmly.', Eye],
            ['Safe links & minimal forms', 'Public forms ask only for needed contact details, and guest manage links are protected with private expiring tokens.', EyeOff],
            ['Donor data is never sold', 'Contributor details and giving records are never sold or shared with advertisers or external parties.', ShieldAlert],
            ['Only overall progress is public', 'Anyone opening your event link sees total goals and remaining needs — never individual donors or phone numbers.', ShieldCheck],
          ].map(([t, d, I], i) => {
            const Ic = I as typeof Lock
            const dir = i % 3 === 0 ? 'left' : i % 3 === 1 ? 'up' : 'right'
            return <Reveal key={t as string} dir={dir} delay={(i % 3) * 70} className="h-full"><div className="rounded-xl border border-sand-200 p-4 sm:p-6 h-full flex flex-col sm:flex-row gap-3 sm:gap-4 hover:-translate-y-1 hover:shadow-pop transition-all"><span className="size-10 sm:size-11 rounded-full bg-gold-400 flex items-center justify-center shrink-0"><Ic size={19} /></span><div><h3 className="font-bold text-base sm:text-lg">{t as string}</h3><p className="text-muted mt-1 sm:mt-1.5 leading-relaxed text-sm">{d as string}</p></div></div></Reveal>
          })}
        </div>
      </section>
      <section className="px-4 sm:px-10 lg:px-12 pb-12 sm:pb-16">
        <SectionHead title="What the public sees, and what they never do" />
        <div className="grid md:grid-cols-2 gap-4 mt-8 sm:mt-10 items-stretch">
          <Reveal dir="left" className="h-full">
            <div className="h-full rounded-xl bg-pine-50 p-4 sm:p-6"><p className="font-bold text-base sm:text-lg flex items-center gap-2"><Check className="text-pine-700" />Shown on public pages</p>
              <ul className="mt-4 space-y-2.5 text-sm sm:text-[15px]">{['Organisation name, location and official contacts', 'Event date, time, venue and deadline', 'Items needed and outstanding quantities', 'Overall progress, in aggregate', 'Open volunteer roles', 'Official payment details with a safety warning'].map((t) => <li key={t} className="flex gap-2.5"><Check size={17} className="text-pine-600 mt-0.5 shrink-0" />{t}</li>)}</ul></div>
          </Reveal>
          <Reveal dir="right" delay={80} className="h-full">
            <div className="h-full rounded-xl bg-clay-50 p-4 sm:p-6"><p className="font-bold text-base sm:text-lg flex items-center gap-2"><X className="text-clay-600" />Never shown publicly</p>
              <ul className="mt-4 space-y-2.5 text-sm sm:text-[15px]">{['Donor names, phone numbers or emails', 'Individual contribution amounts or histories', 'Financial records', 'Volunteer contact lists', 'Internal notes', 'Which pledges were late or withdrawn'].map((t) => <li key={t} className="flex gap-2.5"><X size={17} className="text-clay-600 mt-0.5 shrink-0" />{t}</li>)}</ul></div>
          </Reveal>
        </div>
      </section>
      <section className="px-4 sm:px-10 lg:px-12 pb-12 sm:pb-16">
        <Reveal>
          <div className="rounded-xl bg-ivory-100 border border-sand-200 p-5 sm:p-8 max-w-3xl">
            <p className="text-[11px] font-semibold tracking-widest uppercase text-muted">Organisation verification</p>
            <h2 className="text-xl sm:text-2xl lg:text-3xl font-bold mt-2 leading-snug">A verified badge is earned, not assumed</h2>
            <ol className="mt-5 sm:mt-6 space-y-3.5 sm:space-y-4">{[['Identity', 'Name and physical address are provided.'], ['Official contacts', 'Phone, email and bank ownership are confirmed.'], ['Leadership confirmation', 'An Imam, Amir or board member confirms authority (flyers alone are never accepted).'], ['Human review', 'A reviewer verifies details directly before the badge appears.']].map(([t, d], i) => <li key={t} className="flex gap-3.5 sm:gap-4"><span className="size-8 rounded-full bg-pine-900 text-gold-400 text-sm font-bold flex items-center justify-center shrink-0">{i + 1}</span><div><p className="font-bold text-sm sm:text-base">{t}</p><p className="text-xs sm:text-sm text-muted">{d}</p></div></li>)}</ol>
          </div>
        </Reveal>
      </section>
      <section className="px-4 sm:px-10 lg:px-12 pb-12 sm:pb-16 space-y-6">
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
  const submit = async () => {
    const n: Record<string, string> = {}
    if (f.name.trim().length < 2) n.name = 'Please enter your name'
    if (!/^\S+@\S+\.\S+$/.test(f.email)) n.email = 'Enter a valid email address'
    if (f.msg.trim().length < 10) n.msg = 'Tell us a little more (at least 10 characters)'
    setErr(n); if (Object.keys(n).length) return
    setBusy(true)
    try {
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: f.name.trim(), email: f.email.trim(), org: f.org.trim(), message: `[${f.topic}] ${f.msg.trim()}` }),
      })
      if (!res.ok) {
        const json = await res.json().catch(() => null)
        throw new Error(json?.error || 'Could not send message')
      }
      setSent(true)
      toast('Message sent')
    } catch (ex) {
      toast(ex instanceof Error ? ex.message : 'Could not send message right now', 'error')
    } finally {
      setBusy(false)
    }
  }
  return (
    <>
      <PageHero
        eyebrow="Help & contact"
        title="Talk to a person"
        desc="Questions about setting up, joining the pilot or reporting a problem? We read every message."
        image={{ src: '/images/contact-welcome.jpg?v=2', alt: 'Community coordinators welcoming a mosque representative with tea and dates' }}
      />
      <section className="px-4 sm:px-10 lg:px-12 py-10 sm:py-16 grid lg:grid-cols-[1.1fr_0.9fr] gap-8 sm:gap-10">
        <Reveal dir="left" once><div className="rounded-xl border border-sand-200 p-4 sm:p-8">
          {sent ? (
            <div className="text-center py-8"><span className="mx-auto size-14 rounded-full bg-pine-100 text-pine-700 flex items-center justify-center mb-3"><Check size={28} /></span><h2 className="text-xl sm:text-2xl font-bold">Thank you, {f.name.split(' ')[0]}</h2><p className="text-muted mt-2">We will reply to {f.email} within two working days.</p><Button variant="secondary" className="mt-6" onClick={() => { setSent(false); setF({ name: '', email: '', org: '', topic: 'pilot', msg: '' }) }}>Send another message</Button></div>
          ) : (
            <div className="space-y-4"><h2 className="text-xl sm:text-2xl font-bold">Send a message</h2>
              <div className="grid sm:grid-cols-2 gap-4"><Field label="Your name" required error={err.name}><Input value={f.name} invalid={!!err.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field><Field label="Email" required error={err.email}><Input type="email" value={f.email} invalid={!!err.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></Field></div>
              <div className="grid sm:grid-cols-2 gap-4"><Field label="Organisation"><Input value={f.org} onChange={(e) => setF({ ...f, org: e.target.value })} /></Field><Field label="Topic" required><Select value={f.topic} onChange={(e) => setF({ ...f, topic: e.target.value })}><option value="pilot">Join the pilot</option><option value="setup">Help with setup</option><option value="partnership">Institutional / sponsored access partnership</option><option value="report">Report a page</option><option value="other">Something else</option></Select></Field></div>
              <Field label="Message" required error={err.msg}><Textarea rows={5} value={f.msg} onChange={(e) => setF({ ...f, msg: e.target.value })} /></Field>
              <Button size="lg" loading={busy} onClick={submit}>Send message</Button></div>
          )}
        </div></Reveal>
        <Reveal dir="right"><div className="space-y-4">
          {[[Mail, 'Email', 'iftarlink@gmail.com'], [Phone, 'WhatsApp / phone', 'Available through pilot onboarding'], [MapPin, 'Region', 'Nigeria-first · Lagos, Nigeria']].map(([I, t, d]) => { const Ic = I as typeof Mail; return <div key={t as string} className="flex gap-4 rounded-xl bg-ivory-100 p-4 hover:bg-gold-50 transition-colors"><span className="size-10 rounded-full bg-pine-900 text-gold-400 flex items-center justify-center shrink-0"><Ic size={18} /></span><div><p className="font-bold">{t as string}</p><p className="text-sm text-muted">{d as string}</p></div></div> })}
          <div className="flex gap-4 rounded-xl bg-ivory-100 p-4">
            <span className="size-10 rounded-full bg-pine-900 text-gold-400 flex items-center justify-center shrink-0">
              <Globe size={18} />
            </span>
            <div className="min-w-0">
              <p className="font-bold">Social channels</p>
              <div className="mt-2 flex flex-wrap gap-2">
                <a
                  href={SOCIAL_LINKS.instagram}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white border border-sand-200 text-xs font-semibold text-ink hover:bg-gold-100 transition-colors"
                >
                  <InstagramIcon size={14} className="text-pine-800" />
                  <span>@iftarlink</span>
                </a>
                <a
                  href={SOCIAL_LINKS.x}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white border border-sand-200 text-xs font-semibold text-ink hover:bg-gold-100 transition-colors"
                >
                  <XIcon size={13} className="text-pine-800" />
                  <span>@iftarlink</span>
                </a>
              </div>
            </div>
          </div>
        </div></Reveal>
      </section>
      <section className="px-4 sm:px-10 lg:px-12 pb-16 max-w-3xl mx-auto"><SectionHead title="Frequently asked questions" left /><div className="mt-6"><Faq /></div></section>
    </>
  )
}

export function NotFoundPage() {
  return (
    <section className="relative bg-pine-900 text-white px-4 sm:px-6 py-28 sm:py-40 text-center overflow-hidden">
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_100%,rgba(63,200,120,.3),transparent_60%)]" aria-hidden />
      <div className="relative"><p className="text-mint font-bold">404</p><h1 className="text-2xl sm:text-4xl lg:text-5xl font-bold mt-2">This page could not be found</h1><p className="text-sm sm:text-base text-white/75 mt-3">The link may be wrong or the page may have moved.</p>
        <div className="mt-8 flex justify-center gap-3 flex-wrap"><Button variant="gold" size="lg" to="/">Back to home</Button><Button size="lg" to="/contact" className="bg-transparent! border border-white/30">Get help</Button></div></div>
    </section>
  )
}
export { Link, Segmented }
