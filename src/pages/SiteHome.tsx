import { useEffect, useState } from 'react'
import { ArrowRight, Banknote, CalendarDays, CalendarRange, Check, HandCoins, Lock, MapPin, ShieldCheck, Truck, Users } from 'lucide-react'
import { Badge, Button, Coverage, CoverageLegend, Reveal, StatusBadge, cn, formatMoney } from '../components/ui'
import { CtaBand, SectionHead } from '../components/SiteLayout'
import { WelcomeSetupSheet } from '../components/WelcomeSetupSheet'
import { Link } from '../lib/router'
import { fmtDate } from '../lib/data'
import type { DiscoverPayload } from './ExplorePage'

const HERO_SENTENCES = [
  'Every iftar planned. Every pledge accounted for.',
  'Feed someone today and receive the reward from Allah.',
  'One meal shared brings a whole community together.',
  'Support a verified mosque near you — directly, with trust.',
]

function TypewriterHeading() {
  const [sentenceIdx, setSentenceIdx] = useState(0)
  const [charCount, setCharCount] = useState(HERO_SENTENCES[0].length)
  const [phase, setPhase] = useState<'holding' | 'deleting' | 'typing'>('holding')
  const [reducedMotion, setReducedMotion] = useState(false)

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    setReducedMotion(mq.matches)
    const onChange = (e: MediaQueryListEvent) => setReducedMotion(e.matches)
    mq.addEventListener?.('change', onChange)
    return () => mq.removeEventListener?.('change', onChange)
  }, [])

  useEffect(() => {
    if (reducedMotion) return
    const current = HERO_SENTENCES[sentenceIdx]
    let timer: number

    if (phase === 'holding') {
      timer = window.setTimeout(() => setPhase('deleting'), 2800)
    } else if (phase === 'deleting') {
      if (charCount > 0) {
        timer = window.setTimeout(() => setCharCount((c) => c - 1), 24)
      } else {
        timer = window.setTimeout(() => {
          setSentenceIdx((i) => (i + 1) % HERO_SENTENCES.length)
          setPhase('typing')
        }, 320)
      }
    } else {
      if (charCount < current.length) {
        timer = window.setTimeout(() => setCharCount((c) => c + 1), 50)
      } else {
        setPhase('holding')
      }
    }
    return () => window.clearTimeout(timer)
  }, [charCount, phase, sentenceIdx, reducedMotion])

  const shown = reducedMotion ? HERO_SENTENCES[0] : HERO_SENTENCES[sentenceIdx].slice(0, charCount)
  return (
    <h1
      aria-label={HERO_SENTENCES[sentenceIdx]}
      className="anim-rise text-[24px] sm:text-4xl lg:text-[52px] font-bold leading-[1.15] tracking-tight text-balance text-mint max-w-3xl mx-auto min-h-[3.8rem] sm:min-h-[6.5rem] lg:min-h-[7.5rem] flex items-center justify-center"
    >
      <span>
        {shown}
        {!reducedMotion && (
          <span
            aria-hidden="true"
            className="inline-block w-[2px] h-[0.9em] ml-1 align-middle bg-gold-400 animate-pulse"
          />
        )}
      </span>
    </h1>
  )
}

function HeroMarquee() {
  const cards = [
    <div key="funding" className="w-64 sm:w-72 shrink-0 rounded-2xl bg-white text-ink p-4 shadow-pop border border-white/20 flex flex-col justify-between">
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-pine-700">
          <Banknote size={14} />Live donations
        </span>
        <Badge tone="green">Direct to bank</Badge>
      </div>
      <div className="mt-3">
        <p className="text-xs font-semibold text-muted">Al-Huda Central Mosque</p>
        <p className="text-xl font-extrabold text-pine-950 tabular-nums mt-0.5">₦340,000 <span className="text-xs font-medium text-muted">of ₦500,000</span></p>
      </div>
      <div className="mt-3 space-y-1.5">
        <Coverage required={500000} pledged={340000} received={290000} height={7} />
        <p className="text-[11px] text-muted flex justify-between">
          <span>68% reached</span>
          <span>₦160,000 needed</span>
        </p>
      </div>
    </div>,

    <div key="supplies" className="w-64 sm:w-72 shrink-0 rounded-2xl bg-pine-950/90 text-white p-4 border border-white/15 backdrop-blur flex flex-col justify-between">
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-mint">
          <HandCoins size={14} />Food &amp; supplies
        </span>
        <span className="text-[11px] text-white/65">Iftar Night 13</span>
      </div>
      <div className="mt-2.5 space-y-2">
        {[
          ['Bottled water', 300, 260, 120],
          ['Rice (50kg bags)', 6, 5, 2],
          ['Dates (packs)', 40, 40, 40],
        ].map(([label, req, pl, rec]) => (
          <div key={label as string}>
            <div className="flex justify-between text-[11px] mb-1">
              <span className="font-medium text-ivory-50">{label}</span>
              <span className="text-white/70 tabular-nums">{rec}/{pl}/{req}</span>
            </div>
            <Coverage required={req as number} pledged={pl as number} received={rec as number} height={5} />
          </div>
        ))}
      </div>
    </div>,

    <div key="today" className="w-64 sm:w-72 shrink-0 rounded-2xl bg-gold-400 text-pine-950 p-4 shadow-pop flex flex-col justify-between">
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-[11px] font-bold">
          <CalendarDays size={14} />Iftar today
        </span>
        <Badge tone="solid">Verified</Badge>
      </div>
      <div className="mt-3">
        <p className="font-bold text-base leading-snug">Lagos Central Mosque</p>
        <p className="text-xs text-pine-900/80 mt-1 flex items-center gap-1">
          <MapPin size={12} className="shrink-0" />Main courtyard · Victoria Island
        </p>
      </div>
      <div className="mt-3 pt-2.5 border-t border-pine-950/15 flex items-center justify-between text-xs font-semibold">
        <span>Served at 7:05 PM</span>
        <span>~300 guests</span>
      </div>
    </div>,

    <div key="volunteers" className="w-64 sm:w-72 shrink-0 rounded-2xl bg-pine-200 text-pine-950 p-4 shadow-pop flex flex-col justify-between">
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-[11px] font-bold">
          <Users size={14} />Volunteer shifts
        </span>
        <span className="text-[11px] font-semibold text-pine-800">No login needed</span>
      </div>
      <div className="mt-2.5 space-y-2">
        {[
          ['Serving meals', 10, 8, 8],
          ['Kitchen prep', 8, 6, 6],
          ['Gate & parking', 6, 6, 6],
        ].map(([role, need, conf, rec]) => (
          <div key={role as string}>
            <div className="flex justify-between text-[11px] font-semibold mb-1">
              <span>{role}</span>
              <span className="tabular-nums">{conf}/{need}</span>
            </div>
            <Coverage required={need as number} pledged={conf as number} received={rec as number} height={5} />
          </div>
        ))}
      </div>
    </div>,

    <div key="trust" className="w-64 sm:w-72 shrink-0 rounded-2xl bg-white/10 text-white p-4 border border-white/15 backdrop-blur flex flex-col justify-between">
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-mint">
          <ShieldCheck size={14} />Verified &amp; private
        </span>
        <Badge tone="green">0% fee</Badge>
      </div>
      <ul className="mt-2.5 space-y-1.5 text-xs text-white/90">
        <li className="flex items-center gap-2"><Check size={13} className="text-gold-400 shrink-0" />Money goes straight to your mosque</li>
        <li className="flex items-center gap-2"><Check size={13} className="text-gold-400 shrink-0" />Donor names stay private</li>
        <li className="flex items-center gap-2"><Check size={13} className="text-gold-400 shrink-0" />Share one link on WhatsApp</li>
      </ul>
      <p className="mt-2 text-[11px] text-mint">Free for mosques &amp; communities</p>
    </div>,
  ]

  return (
    <div className="marquee-wrap relative mt-8 sm:mt-10 pb-6 sm:pb-8 overflow-hidden mask-[linear-gradient(90deg,transparent,#000_6%,#000_94%,transparent)]">
      <div className="marquee-hero flex w-max gap-3.5 sm:gap-5 px-4">
        {[0, 1].map((dup) => (
          <div key={dup} aria-hidden={dup === 1} className="flex gap-3.5 sm:gap-5 shrink-0">
            {cards}
          </div>
        ))}
      </div>
    </div>
  )
}

const tabs = [
  { k: 'Programmes', icon: CalendarRange, link: '/features#programmes', kick: 'Plan • Schedule • Publish', title: 'One programme, every iftar of the month', d: 'Daily, alternate-day or selected-day schedules under one Ramadan programme. Duplicate any event, keep drafts private and publish when ready.', rows: [['Iftar · Day 13', 'Tue · 7:05 PM', 'published'], ['Iftar · Day 15', 'Thu · 7:06 PM', 'published'], ['Iftar · Day 25', 'Sun · 7:05 PM', 'draft']] },
  { k: 'Food & contributions', icon: HandCoins, link: '/features#contributions', kick: 'Required • Pledged • Received', title: 'Know what is promised and what has actually arrived', d: 'Flexible units, partial pledges and surplus handling. Cash and bank transfers are recorded as received only when you confirm them.', rows: [['Dates', 'Pledged vs received tracked separately', 'confirmed'], ['Rice', 'Open requirements visible live', 'submitted'], ['Cooking oil', 'Marked received only on arrival', 'received']] },
  { k: 'Sponsors & volunteers', icon: Users, link: '/features#sponsorships', kick: 'Recurring • Shifts • Coverage', title: 'Multi-day sponsors and shift-based volunteers', d: 'Track a sponsor who gives water or dates across many days, with every delivery recorded. Publish roles, confirm sign-ups and spot gaps early.', rows: [['Recurring sponsor', 'Daily / bulk / periodic schedule', 'active'], ['Serving shift', 'Confirmed vs open spots tracked', 'assigned'], ['Kitchen shift', 'Open shifts highlighted clearly', 'pending']] },
  { k: 'Logistics', icon: Truck, link: '/features#logistics', kick: 'Collect • Transit • Delivered', title: 'Light logistics, no courier platform', d: 'Who is collecting what, from where and to where. Move a task from assigned to collected, in transit and delivered.', rows: [['Market pickup', 'Awaiting collection assignment', 'collection'], ['Kitchen supply', 'In transit to centre store', 'transit'], ['Dry goods delivery', 'Confirmed delivered', 'delivered']] },
]
const steps = [
  { n: '01', t: 'Set up your workspace', d: 'Add your mosque or organisation and invite committee members with the right access.' },
  { n: '02', t: 'Plan your iftar nights', d: 'Choose the days you serve iftar and list the food, supplies, or funds needed.' },
  { n: '03', t: 'Share one WhatsApp link', d: 'Publish an event page. Supporters can pledge food, donate, or volunteer with no login.' },
  { n: '04', t: 'Record what arrives', d: 'Mark items and bank transfers as received only after they actually arrive.' },
]

export function Home() {
  const [tab, setTab] = useState(0)
  const [discover, setDiscover] = useState<DiscoverPayload | null>(null)
  const T = tabs[tab]

  useEffect(() => {
    let active = true
    fetch('/api/public/discover')
      .then(async (r) => (r.ok && (r.headers.get('content-type') || '').includes('json') ? (r.json() as Promise<DiscoverPayload>) : null))
      .then((json) => {
        if (active && json) setDiscover(json)
      })
      .catch(() => null)
    return () => {
      active = false
    }
  }, [])

  return (
    <>
      <section className="relative bg-pine-900 text-white overflow-hidden">
        <div className="absolute inset-x-0 bottom-0 h-2/3 bg-[radial-gradient(ellipse_at_50%_100%,rgba(63,200,120,.35),transparent_65%)]" aria-hidden />
        <div className="relative px-4 sm:px-6 pt-22 sm:pt-34 text-center">
          <TypewriterHeading />
          <p style={{ animationDelay: '120ms' }} className="anim-rise mt-3.5 sm:mt-5 text-sm sm:text-base text-white/80 max-w-xl mx-auto leading-relaxed">Plan your Ramadan iftar nights, track food and cash donations, organise volunteers, and share one trusted link on WhatsApp.</p>
          <div style={{ animationDelay: '240ms' }} className="anim-rise mt-6 sm:mt-8 flex flex-col sm:flex-row justify-center gap-2.5 sm:gap-3 max-w-xs sm:max-w-none mx-auto"><Button variant="gold" size="lg" to="/signup">Set up your mosque</Button><Button size="lg" to="/explore" className="bg-transparent! border border-white/30 hover:bg-white/10!">Explore iftars</Button><Button size="lg" to="/how-it-works" className="bg-transparent! border border-white/20 hover:bg-white/10!">How it works</Button></div>
          <p style={{ animationDelay: '320ms' }} className="anim-rise mt-3.5 flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-[11px] sm:text-xs text-white/65">
            <span className="whitespace-nowrap">Free for mosques</span>
            <span aria-hidden>·</span>
            <span className="whitespace-nowrap">Direct to your bank</span>
            <span aria-hidden>·</span>
            <span className="whitespace-nowrap">Donor privacy protected</span>
          </p>
          <p style={{ animationDelay: '400ms' }} className="anim-rise mt-2 text-[11px] sm:text-xs text-mint text-balance">Bringing communities together, one meal at a time.</p>
        </div>
        <div style={{ animationDelay: '450ms' }} className="anim-rise">
          <HeroMarquee />
        </div>
      </section>

      <section className="px-4 sm:px-10 lg:px-12 py-8 sm:py-10 text-center">
        <p className="text-xs sm:text-sm text-muted mb-4 sm:mb-5">Built to work alongside how your community already organises</p>
        <div className="marquee-wrap overflow-hidden mask-[linear-gradient(90deg,transparent,#000_12%,#000_88%,transparent)]"><div className="marquee flex w-max gap-8 sm:gap-14 text-base sm:text-xl font-bold text-faint">
          {[0, 1].flatMap((k) => ['WhatsApp', 'Phone calls', 'Flyers', 'Bank transfers', 'Cash', 'Google Forms', 'Handwritten lists'].map((t) => <span key={t + k} className="hover:text-pine-900 transition-colors cursor-default">{t}</span>))}
        </div></div>
      </section>

      <section className="px-4 sm:px-10 lg:px-12 pb-12 sm:pb-16">
        <SectionHead title="Core features that power your Ramadan programme" desc="Simple, private and dependable tools built for the way mosques work." />
        <div className="mt-6 sm:mt-8 flex justify-center">
          <div role="tablist" aria-label="Core features" className="grid grid-cols-2 lg:inline-flex gap-1.5 p-1.5 rounded-[14px] lg:rounded-full bg-ivory-100 border border-sand-200 w-full max-w-2xl lg:max-w-none lg:w-auto shadow-card">
            {tabs.map((t, i) => {
              const Icon = t.icon
              const active = tab === i
              return (
                <button
                  key={t.k}
                  role="tab"
                  aria-selected={active}
                  onClick={() => setTab(i)}
                  className={cn(
                    'flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-2 px-2.5 sm:px-4 py-2 sm:py-2.5 rounded-[10px] lg:rounded-full text-[12px] sm:text-sm font-semibold text-center leading-tight transition-all min-w-0',
                    active ? 'bg-pine-900 text-white shadow-pop' : 'text-muted hover:text-ink hover:bg-white',
                  )}
                >
                  <Icon size={15} className={cn('shrink-0', active ? 'text-gold-400' : 'text-pine-700/70')} />
                  <span>{t.k}</span>
                </button>
              )
            })}
          </div>
        </div>
        <div key={tab} className="anim-page grid md:grid-cols-[0.8fr_1.2fr] gap-6 sm:gap-8 md:gap-12 items-center mt-8 sm:mt-10">
          <Reveal dir="left">
            <div>
              <p className="text-[11px] font-semibold tracking-widest uppercase text-muted">{T.kick}</p>
              <h3 className="text-xl sm:text-3xl font-bold mt-2 leading-tight">{T.title}</h3>
              <p className="text-muted mt-2.5 sm:mt-3 leading-relaxed text-sm sm:text-[15px]">{T.d}</p>
              <div className="mt-5 sm:mt-6 flex gap-2.5 sm:gap-3 flex-wrap"><Button to="/signup">Get started</Button><Button variant="ghost" to={T.link}>Learn more <ArrowRight size={15} /></Button></div>
            </div>
          </Reveal>
          <Reveal dir="right" delay={80}>
            <div className="rounded-xl bg-gold-400 p-4 sm:p-6">
              <div className="w-full space-y-2.5">
                {T.rows.map(([a, b, st]) => (
                  <div key={a} className="bg-white rounded-lg p-3 shadow-card flex flex-col items-start sm:flex-row sm:items-center sm:justify-between gap-2 hover:-translate-y-0.5 transition-transform">
                    <div className="min-w-0 sm:flex-1"><p className="text-[13px] sm:text-sm font-semibold text-ink">{a}</p><p className="text-xs text-muted mt-0.5">{b}</p></div>
                    <StatusBadge status={st} />
                  </div>
                ))}
                <div className="rounded-lg bg-pine-950/10 px-3 py-2 text-xs text-pine-950 flex flex-col sm:flex-row sm:items-center justify-between gap-0.5 sm:gap-2">
                  <span className="font-semibold">Private by default</span>
                  <span>Donor details stay with organisers</span>
                </div>
              </div>
            </div>
          </Reveal>
        </div>
      </section>

      <section className="px-4 sm:px-10 lg:px-12 pb-12 sm:pb-16">
        <SectionHead title="From first meeting to the last iftar, in four steps" />
        <ol className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 mt-8 sm:mt-10 items-stretch">
          {steps.map((s, i) => (
            <Reveal key={s.n} dir="up" delay={i * 75} className="h-full">
              <li className="h-full rounded-xl bg-ivory-100 p-4 sm:p-6 hover:bg-gold-50 hover:-translate-y-1 hover:shadow-card transition-all duration-300 group">
                <span className="inline-flex size-9 items-center justify-center rounded-full bg-pine-900 text-gold-400 text-sm font-bold group-hover:scale-110 group-hover:rotate-6 transition-transform">{s.n}</span>
                <h3 className="text-base sm:text-lg font-bold mt-3 sm:mt-4">{s.t}</h3><p className="text-muted text-sm sm:text-[15px] mt-1.5 leading-relaxed">{s.d}</p>
              </li>
            </Reveal>
          ))}
        </ol>
        <div className="text-center mt-6 sm:mt-8"><Button variant="secondary" to="/how-it-works" className="sm:whitespace-nowrap">See the full walkthrough <ArrowRight size={15} /></Button></div>
      </section>

      <section className="px-4 sm:px-10 lg:px-12 pb-12 sm:pb-16 grid md:grid-cols-2 gap-8 sm:gap-10 items-center">
        <Reveal dir="left"><div>
          <p className="text-[11px] font-semibold tracking-widest uppercase text-muted">Honest tracking</p>
          <h2 className="text-xl sm:text-3xl md:text-4xl font-bold leading-tight mt-2">Know what’s promised vs. what arrived</h2>
          <p className="text-sm sm:text-base text-muted mt-3 sm:mt-4 leading-relaxed">Every item shows what was needed, promised, and delivered, so the day before iftar you know exactly what still needs follow-up.</p>
          <ul className="mt-5 sm:mt-6 space-y-2.5 sm:space-y-3 text-sm sm:text-[15px]">
            {['Surplus is flagged, not refused. Useful donations are never turned away automatically.', 'Changed or withdrawn pledges keep the requirement visible as outstanding.', 'No donor scores, rankings or public shaming. Ever.'].map((t) => <li key={t} className="flex gap-2.5"><span className="size-5 rounded-full bg-gold-400 flex items-center justify-center shrink-0 mt-0.5"><Check size={13} /></span>{t}</li>)}
          </ul>
        </div></Reveal>
        <Reveal dir="right" delay={80}><div className="bg-gold-400 rounded-xl p-4 sm:p-6 space-y-4">
          <div className="rounded-lg overflow-hidden border border-pine-950/10 aspect-video bg-pine-900">
            <img src="/images/how-it-works-flow.jpg?v=2" alt="Community gathering together for Ramadan iftar" className="w-full h-full object-cover block" />
          </div>
          <div className="bg-white rounded-lg p-4 sm:p-5 space-y-5">
            <p className="text-xs font-semibold text-muted uppercase tracking-wide">Sample · Iftar Day 15</p>
            {[['Rice', 6, 5, 2, 'bags'], ['Cooking oil', 25, 25, 10, 'litres'], ['Takeaway packs', 12, 15, 4, 'packs']].map(([n, r, p, rc, u]) => (
              <div key={n as string}><div className="flex flex-wrap justify-between gap-x-2 text-sm mb-1.5"><b>{n}</b><span className="text-muted tabular-nums text-xs">{rc}/{p} received · {r} needed {u}</span></div><Coverage required={r as number} pledged={p as number} received={rc as number} /></div>
            ))}
            <CoverageLegend /></div></div></Reveal>
      </section>

      <section className="mx-3 sm:mx-6 rounded-xl bg-pine-900 text-white relative overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_90%_0%,rgba(63,200,120,.3),transparent_60%)]" aria-hidden />
        <div className="relative px-4 sm:px-10 lg:px-12 py-10 sm:py-14 grid md:grid-cols-2 gap-8 sm:gap-10 items-center">
          <Reveal dir="left"><div>
            <p className="text-[11px] font-semibold tracking-widest uppercase text-mint">For mosques and Islamic organisations</p>
            <h2 className="text-xl sm:text-3xl md:text-4xl font-bold leading-tight mt-2">Your structure, not ours</h2>
            <p className="text-sm sm:text-base text-white/80 mt-3 sm:mt-4 leading-relaxed">Some committees have an Amir who checks in weekly, others have a lead who runs everything daily. Create your own roles, choose what each can see or manage, and share the work.</p>
            <div className="mt-6 sm:mt-8 flex gap-2.5 sm:gap-3 flex-wrap"><Button variant="gold" to="/organisations">Explore roles</Button><Button className="bg-transparent! border border-white/30 hover:bg-white/10!" to="/signup">Create your workspace</Button></div>
          </div></Reveal>
          <Reveal dir="right" delay={80}>
            <div className="rounded-xl bg-white/10 border border-white/15 p-3.5 sm:p-5 space-y-2 sm:space-y-2.5">
              {[
                ['Administrator', 'Full access & verification'],
                ['Amir / oversight', 'View programmes & approvals'],
                ['Committee lead', 'Pledges, events & logistics'],
                ['Committee member', 'Assigned areas only'],
              ].map(([role, access]) => (
                <div key={role} className="rounded-lg bg-white/10 px-3.5 py-2.5 sm:px-4 sm:py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-0.5 sm:gap-3">
                  <span className="font-semibold text-[13px] sm:text-sm text-ivory-50">{role}</span>
                  <span className="text-xs text-mint">{access}</span>
                </div>
              ))}
            </div>
          </Reveal>
        </div>
      </section>

      <section className="px-4 sm:px-10 lg:px-12 py-12 sm:py-16">
        <SectionHead title="Designed for communities who are rightly careful online" />
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4 mt-8 sm:mt-10 text-sm sm:text-[15px] items-stretch">
          {[[ShieldCheck, 'Clear organisation identity', 'Every public page names the organisation, location and official contacts, and can be reported. A verified badge appears only after a real review.'], [HandCoins, 'No money handled by us', 'IftarLink records cash and transfers you receive in your own accounts. It never collects, holds or routes funds.'], [Lock, 'Donor privacy first', 'Public pages show aggregate progress only. Contact details are seen only by organisers who need them.']].map(([I, t, d], idx) => {
            const Ic = I as typeof Lock
            const dir = idx === 0 ? 'left' : idx === 1 ? 'up' : 'right'
            return (
              <Reveal key={t as string} dir={dir} delay={idx * 70} className="h-full">
                <div className="h-full rounded-xl border border-sand-200 p-4 sm:p-6 hover:-translate-y-1 hover:shadow-pop hover:border-pine-200 transition-all duration-300">
                  <span className="size-10 rounded-full bg-gold-400 flex items-center justify-center"><Ic size={19} /></span>
                  <h3 className="font-bold text-base sm:text-lg mt-3.5 sm:mt-4">{t as string}</h3>
                  <p className="text-muted mt-1.5 sm:mt-2 leading-relaxed">{d as string}</p>
                </div>
              </Reveal>
            )
          })}
        </div>
        <div className="text-center mt-6 sm:mt-8"><Button variant="secondary" to="/trust" className="sm:whitespace-nowrap">Read our trust principles <ArrowRight size={15} /></Button></div>
      </section>

      <section id="directory-preview" className="px-4 sm:px-10 lg:px-12 pb-12 sm:pb-16">
        <Reveal dir="up"><div className="rounded-xl bg-white border border-sand-200 shadow-card p-4 sm:p-8 space-y-5 sm:space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <p className="text-[11px] font-semibold tracking-widest uppercase text-pine-700">Live directory</p>
              <h2 className="text-xl sm:text-3xl font-bold leading-tight mt-1 text-ink">Verified appeals &amp; iftars today</h2>
              <p className="text-sm text-muted mt-1.5 max-w-xl">Donors can support verified mosques directly, and community members can check where iftar is happening today.</p>
            </div>
            <Button variant="secondary" to="/explore" className="w-full sm:w-auto sm:whitespace-nowrap">Explore directory <ArrowRight size={15} /></Button>
          </div>

          {discover && (discover.appeals.length > 0 || discover.iftars.length > 0) ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {discover.appeals.slice(0, 3).map((a) => {
                const shownFund = a.funding.tracking === 'received_only' ? a.funding.received : a.funding.pledged
                const pct = a.funding.target > 0 ? Math.min(Math.round((shownFund / a.funding.target) * 100), 100) : 0
                return (
                  <div key={a.eventId} className="rounded-lg border border-sand-200 bg-ivory-50 p-4 flex flex-col justify-between gap-3">
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-sm text-ink truncate">{a.orgName}</span>
                        <Badge tone={a.completed ? 'solid' : 'green'}>{a.completed ? 'Completed' : 'Verified'}</Badge>
                      </div>
                      <p className="font-bold text-base text-pine-950">{a.eventName}</p>
                      <p className="text-xs text-muted">{fmtDate(a.date, { weekday: 'short', day: 'numeric', month: 'short' })} · {a.city || a.venue}</p>
                      {a.funding.target > 0 && (
                        <div className="space-y-1 pt-1">
                          <div className="flex justify-between text-xs tabular-nums">
                            <span className="font-semibold">{formatMoney(shownFund, a.currency)}</span>
                            <span className="text-muted">{pct}% of {formatMoney(a.funding.target, a.currency)}</span>
                          </div>
                          <Coverage required={a.funding.target} pledged={shownFund} received={a.funding.received} height={7} />
                        </div>
                      )}
                      {a.topItems.length > 0 && (
                        <div className="flex flex-wrap gap-1 pt-1">
                          {a.topItems.slice(0, 2).map((it) => (
                            <span key={it.item} className="inline-flex items-center rounded-full bg-white border border-sand-200 px-2 py-0.5 text-[11px] text-ink">
                              {it.stillNeeded} {it.unit} {it.item.toLowerCase()}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                    <Button size="sm" variant={a.completed ? 'secondary' : 'primary'} to={`/e/${a.eventId}`} className="w-full">
                      {a.completed ? 'View completed appeal' : 'Donate or pledge'}
                    </Button>
                  </div>
                )
              })}
              {discover.appeals.length < 3 && discover.iftars.filter((ev) => !discover.appeals.some((ap) => ap.eventId === ev.eventId)).slice(0, 3 - discover.appeals.length).map((ev) => (
                <div key={ev.eventId} className="rounded-lg border border-sand-200 bg-ivory-50 p-4 flex flex-col justify-between gap-3">
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-sm text-ink truncate">{ev.orgName}</span>
                      <Badge tone={ev.isToday ? 'solid' : 'gold'}>{ev.isToday ? 'Today' : 'Upcoming'}</Badge>
                    </div>
                    <p className="font-bold text-base text-pine-950">{ev.eventName}</p>
                    <p className="text-xs text-muted flex items-center gap-1"><CalendarDays size={12} />{fmtDate(ev.date, { weekday: 'short', day: 'numeric', month: 'short' })} · {ev.time}</p>
                    <p className="text-xs text-muted flex items-center gap-1 truncate"><MapPin size={12} />{[ev.venue, ev.city].filter(Boolean).join(', ')}</p>
                  </div>
                  <Button size="sm" variant="secondary" to={`/e/${ev.eventId}`} className="w-full">
                    View iftar details
                  </Button>
                </div>
              ))}
            </div>
          ) : (
            <div className="grid sm:grid-cols-2 gap-4">
              <div className="rounded-lg border border-sand-200 bg-ivory-50 p-4 flex items-start gap-3">
                <span className="size-9 rounded-full bg-pine-900 text-gold-400 flex items-center justify-center shrink-0"><Banknote size={17} /></span>
                <div>
                  <p className="font-semibold text-sm text-ink">Verified appeals</p>
                  <p className="text-xs text-muted mt-1 leading-relaxed">Once an organisation passes verification, donors can see their bank details, food gaps and live funding progress on the directory.</p>
                </div>
              </div>
              <div className="rounded-lg border border-sand-200 bg-ivory-50 p-4 flex items-start gap-3">
                <span className="size-9 rounded-full bg-gold-400 text-pine-950 flex items-center justify-center shrink-0"><MapPin size={17} /></span>
                <div>
                  <p className="font-semibold text-sm text-ink">Iftars happening today</p>
                  <p className="text-xs text-muted mt-1 leading-relaxed">Published mosques appear with their venue, serving time and directions so people fasting nearby know where iftar is served.</p>
                </div>
              </div>
            </div>
          )}
        </div></Reveal>
      </section>

      <section className="px-4 sm:px-10 lg:px-12 pb-12">
        <Reveal>
          <div className="rounded-xl bg-ivory-100 border border-sand-200 p-4 sm:p-8 lg:p-10 grid lg:grid-cols-[1.2fr_0.8fr] gap-5 sm:gap-8 items-center">
            <div>
              <p className="text-[11px] font-semibold tracking-widest uppercase text-pine-700">Zero fee on donations</p>
              <h2 className="text-xl sm:text-3xl font-bold leading-tight mt-2 text-ink">Free for mosques &amp; communities</h2>
              <p className="text-sm sm:text-[15px] text-muted mt-2.5 sm:mt-3 leading-relaxed">100% of donations go straight to your mosque’s own bank account. We never take a cut of charitable giving or sell donor data.</p>
            </div>
            <div className="flex flex-col sm:flex-row lg:flex-col gap-3 lg:items-end justify-center">
              <Button size="lg" to="/plans" className="w-full sm:w-auto sm:whitespace-nowrap">See what’s included free <ArrowRight size={15} /></Button>
              <p className="text-xs text-muted lg:text-right">Core safety, privacy and data export are always included.</p>
            </div>
          </div>
        </Reveal>
      </section>
      <CtaBand />
      <WelcomeSetupSheet />
    </>
  )
}
