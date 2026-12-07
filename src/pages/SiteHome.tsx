import { useRef, useState } from 'react'
import { ArrowRight, CalendarRange, Check, ChevronLeft, ChevronRight, HandCoins, Lock, ShieldCheck, Truck, Users } from 'lucide-react'
import { Button, Coverage, CoverageLegend, Logo, Reveal, StatusBadge, cn } from '../components/ui'
import { CtaBand, SectionHead } from '../components/SiteLayout'
import { Link } from '../lib/router'

function PhoneMock() {
  return (
    <div className="relative w-[min(280px,calc(100vw-2.5rem))] sm:w-[270px] rounded-[38px] bg-pine-950 p-2 border border-white/20 shadow-[0_0_80px_10px_rgba(134,240,180,.28)]">
      <div className="rounded-[30px] bg-white overflow-hidden text-ink pb-3">
        <div className="mx-auto mt-2 mb-2 h-5 w-20 rounded-full bg-pine-950" />
        <div className="px-3.5 flex items-center justify-between"><Logo className="!h-6" /><span className="size-6 rounded-full bg-pine-100" /></div>
        <div className="mx-3 mt-3 rounded-2xl bg-gradient-to-br from-pine-900 to-[#0f6b45] text-white p-3.5">
          <p className="text-[10px] text-white/70">Iftar · Day 13 · Tue 2 Mar</p>
          <p className="text-[28px] font-extrabold leading-tight">82% <span className="text-xs font-medium text-mint">pledged</span></p>
          <div className="grid grid-cols-4 gap-1 mt-2.5 text-center text-[8.5px] sm:text-[9px]">{['Pledge', 'Receive', 'Volunteers', 'Tasks'].map((a) => <span key={a} className="rounded-[8px] bg-white/15 py-1.5 px-0.5 truncate">{a}</span>)}</div>
        </div>
        <p className="px-3.5 mt-3 text-[11px] font-bold">Still needed</p>
        {[['Bottled water', 300, 260, 120], ['Rice (bags)', 6, 5, 2], ['Takeaway packs', 12, 8, 0]].map(([n, r, p, rc]) => (
          <div key={n as string} className="mx-3 mt-1.5 rounded-[10px] border border-sand-200 p-2">
            <div className="flex justify-between text-[10px] font-semibold mb-1"><span>{n}</span><span className="text-muted">{rc}/{p}/{r}</span></div>
            <Coverage required={r as number} pledged={p as number} received={rc as number} height={5} />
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
const cases = [
  { t: 'Plan every iftar', d: 'Schedule events, set requirements and publish a page.', icon: CalendarRange, bg: 'bg-pine-900 text-white', to: '/features#programmes' },
  { t: 'Track pledges and receipts', d: 'See promises and arrivals side by side.', icon: HandCoins, bg: 'bg-ivory-100 text-ink border border-sand-200', to: '/features#contributions' },
  { t: 'Fill every shift', d: 'Publish roles, take sign-ups, confirm volunteers.', icon: Users, bg: 'bg-gold-400 text-pine-950', to: '/features#volunteers' },
  { t: 'Move supplies', d: 'Assign collection and confirm delivery.', icon: Truck, bg: 'bg-pine-50 text-pine-950 border border-pine-100', to: '/features#logistics' },
]

function CaseCard({ c }: { c: (typeof cases)[number] }) {
  const Icon = c.icon
  return (
    <Link to={c.to} className={cn('group rounded-xl p-5 flex flex-col justify-between h-full hover:-translate-y-1.5 hover:shadow-pop transition-all duration-300', c.bg)}>
      <div className="mb-6">
        <span className="inline-flex size-10 rounded-lg bg-white/15 border border-black/5 items-center justify-center">
          <Icon size={18} />
        </span>
      </div>
      <div>
        <p className="font-bold text-lg leading-tight flex items-center justify-between gap-2">{c.t}<ArrowRight size={16} className="shrink-0 opacity-75 md:opacity-0 md:-translate-x-2 md:group-hover:opacity-100 md:group-hover:translate-x-0 transition-all" /></p>
        <p className="text-sm mt-1.5 opacity-80">{c.d}</p>
      </div>
    </Link>
  )
}
const steps = [
  { n: '01', t: 'Set up your workspace', d: 'Create the organisation, invite the committee and decide who can see and manage what.' },
  { n: '02', t: 'Plan the programme', d: 'Schedule iftar events on the days you actually run them and list what each one needs.' },
  { n: '03', t: 'Share one link', d: 'Publish an event page and send it on WhatsApp. People pledge or volunteer, no account needed.' },
  { n: '04', t: 'Record what arrives', d: 'Mark items and money as received only when they really are.' },
]

export function Home() {
  const [tab, setTab] = useState(0)
  const [slide, setSlide] = useState(0)
  const touchStartX = useRef<number | null>(null)
  const T = tabs[tab]
  const prevSlide = () => setSlide((s) => (s - 1 + cases.length) % cases.length)
  const nextSlide = () => setSlide((s) => (s + 1) % cases.length)
  return (
    <>
      <section className="relative bg-pine-900 text-white overflow-hidden">
        <div className="absolute inset-x-0 bottom-0 h-2/3 bg-[radial-gradient(ellipse_at_50%_100%,rgba(63,200,120,.35),transparent_65%)]" aria-hidden />
        <div className="relative px-4 sm:px-6 pt-24 sm:pt-36 text-center">
          <h1 className="anim-rise text-[26px] sm:text-5xl lg:text-6xl font-bold leading-[1.12] tracking-tight text-balance text-mint max-w-3xl mx-auto">Every iftar planned. Every pledge accounted for.</h1>
          <p style={{ animationDelay: '120ms' }} className="anim-rise mt-3.5 sm:mt-5 text-sm sm:text-base text-white/80 max-w-xl mx-auto leading-relaxed">With IftarLink, mosques get a standalone, mobile-first workspace for Ramadan iftar programmes, food and financial records, recurring sponsorships, volunteers and light logistics.</p>
          <div style={{ animationDelay: '240ms' }} className="anim-rise mt-6 sm:mt-8 flex flex-col sm:flex-row justify-center gap-2.5 sm:gap-3 max-w-xs sm:max-w-none mx-auto"><Button variant="gold" size="lg" to="/signup">Set up your mosque</Button><Button size="lg" to="/how-it-works" className="!bg-transparent border border-white/30 hover:!bg-white/10">See how it works</Button></div>
          <p style={{ animationDelay: '320ms' }} className="anim-rise mt-3.5 flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-[11px] sm:text-xs text-white/65">
            <span className="whitespace-nowrap">Free core coordination at launch</span>
            <span aria-hidden>·</span>
            <span className="whitespace-nowrap">Nigeria-first</span>
            <span aria-hidden>·</span>
            <span className="whitespace-nowrap">No payments handled</span>
          </p>
          <p style={{ animationDelay: '400ms' }} className="anim-rise mt-2 text-[11px] sm:text-xs text-mint text-balance">Bringing communities together, one meal at a time.</p>
        </div>
        <div style={{ animationDelay: '450ms' }} className="anim-rise relative mt-8 sm:mt-10 flex items-end justify-center gap-4 sm:gap-6 px-4 pt-2 sm:pt-0 sm:h-[380px] overflow-hidden">
          <div className="float-a hidden sm:flex w-44 h-48 rounded-xl -rotate-2 mb-8 bg-white/10 border border-white/15 p-3.5 flex-col justify-between text-white backdrop-blur">
            <p className="text-xs font-semibold text-mint">Privacy by default</p>
            <div>
              <p className="text-sm font-bold leading-snug">Aggregate progress only</p>
              <p className="text-xs text-white/75 mt-1">Contributor names and phones stay private.</p>
            </div>
          </div>
          <div className="shrink-0 self-end"><PhoneMock /></div>
          <div className="float-c hidden sm:flex w-44 h-48 rounded-xl rotate-2 mb-8 bg-pine-200 p-3.5 flex-col justify-between text-pine-950 shadow-[0_0_50px_rgba(134,240,180,.35)]">
            <p className="text-xs font-bold">Volunteers · Shifts</p>
            <div><p className="text-3xl font-extrabold">Covered</p><p className="text-xs">Live role capacity tracking</p></div>
            <Coverage required={100} pledged={85} received={70} height={7} />
          </div>
        </div>
      </section>

      <section className="px-4 sm:px-10 lg:px-12 py-10 text-center">
        <p className="text-sm text-muted mb-5">Built to work alongside how your community already organises</p>
        <div className="marquee-wrap overflow-hidden [mask-image:linear-gradient(90deg,transparent,#000_12%,#000_88%,transparent)]"><div className="marquee flex w-max gap-14 text-xl font-bold text-faint">
          {[0, 1].flatMap((k) => ['WhatsApp', 'Phone calls', 'Flyers', 'Bank transfers', 'Cash', 'Google Forms', 'Handwritten lists'].map((t) => <span key={t + k} className="hover:text-pine-900 transition-colors cursor-default">{t}</span>))}
        </div></div>
      </section>

      <section className="px-4 sm:px-10 lg:px-12 pb-16">
        <SectionHead title="Core features that power your Ramadan programme" desc="Simple, private and dependable tools built for the way mosques work." />
        <div className="mt-8 flex justify-center">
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
                    'flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-2 px-2.5 sm:px-4 py-2.5 rounded-[10px] lg:rounded-full text-[12px] sm:text-sm font-semibold text-center leading-tight transition-all min-w-0',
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
        <div key={tab} className="anim-page grid md:grid-cols-[0.8fr_1.2fr] gap-8 md:gap-12 items-center mt-10">
          <div>
            <p className="text-[11px] font-semibold tracking-widest uppercase text-muted">{T.kick}</p>
            <h3 className="text-2xl sm:text-3xl font-bold mt-2 leading-tight">{T.title}</h3>
            <p className="text-muted mt-3 leading-relaxed text-[15px]">{T.d}</p>
            <div className="mt-6 flex gap-3 flex-wrap"><Button to="/signup">Get started</Button><Button variant="ghost" to={T.link}>Learn more <ArrowRight size={15} /></Button></div>
          </div>
          <div className="rounded-xl bg-gold-400 p-4 sm:p-6">
            <div className="w-full space-y-2.5">
              {T.rows.map(([a, b, st]) => (
                <div key={a} className="bg-white rounded-lg p-3 shadow-card flex flex-wrap items-center justify-between gap-2 hover:-translate-y-0.5 transition-transform">
                  <div className="min-w-0 flex-1"><p className="text-sm font-semibold truncate">{a}</p><p className="text-xs text-muted truncate">{b}</p></div>
                  <StatusBadge status={st} />
                </div>
              ))}
              <div className="rounded-lg bg-pine-950/10 px-3 py-2 text-xs text-pine-950 flex items-center justify-between gap-2">
                <span className="font-semibold">Private by default</span>
                <span>Donor details stay with organisers</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="px-4 sm:px-10 lg:px-12 pb-16">
        <SectionHead title="Where organisers use IftarLink" desc="One workspace for the whole committee, from the first planning meeting to the last iftar." />
        <Reveal className="sm:hidden mt-8">
          <div
            className="overflow-hidden rounded-xl"
            onTouchStart={(e) => { touchStartX.current = e.touches[0]?.clientX ?? null }}
            onTouchEnd={(e) => {
              if (touchStartX.current === null) return
              const dx = (e.changedTouches[0]?.clientX ?? 0) - touchStartX.current
              touchStartX.current = null
              if (Math.abs(dx) > 40) dx < 0 ? nextSlide() : prevSlide()
            }}
          >
            <div className="flex transition-transform duration-500 ease-out" style={{ transform: `translateX(-${slide * 100}%)` }}>
              {cases.map((c) => (
                <div key={c.t} className="w-full shrink-0">
                  <CaseCard c={c} />
                </div>
              ))}
            </div>
          </div>
          <div className="mt-4 flex items-center justify-between gap-4">
            <div className="flex items-center gap-2" role="tablist" aria-label="Use case slides">
              {cases.map((c, i) => (
                <button
                  key={c.t}
                  type="button"
                  role="tab"
                  aria-selected={slide === i}
                  aria-label={`Go to slide ${i + 1}: ${c.t}`}
                  onClick={() => setSlide(i)}
                  className={cn('h-2 rounded-full transition-all', slide === i ? 'w-6 bg-pine-900' : 'w-2 bg-sand-300 hover:bg-pine-500')}
                />
              ))}
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-muted tabular-nums mr-1">{slide + 1} / {cases.length}</span>
              <button
                type="button"
                aria-label="Previous slide"
                onClick={prevSlide}
                className="size-10 rounded-full border border-sand-300 bg-white text-ink inline-flex items-center justify-center hover:bg-pine-900 hover:text-white hover:border-pine-900 active:scale-95 shadow-card"
              >
                <ChevronLeft size={18} />
              </button>
              <button
                type="button"
                aria-label="Next slide"
                onClick={nextSlide}
                className="size-10 rounded-full border border-sand-300 bg-white text-ink inline-flex items-center justify-center hover:bg-pine-900 hover:text-white hover:border-pine-900 active:scale-95 shadow-card"
              >
                <ChevronRight size={18} />
              </button>
            </div>
          </div>
        </Reveal>
        <div className="hidden sm:grid sm:grid-cols-2 lg:grid-cols-4 gap-4 mt-10">
          {cases.map((c, i) => (
            <Reveal key={c.t} delay={i * 100}>
              <CaseCard c={c} />
            </Reveal>
          ))}
        </div>
      </section>

      <section className="px-4 sm:px-10 lg:px-12 pb-16">
        <SectionHead title="From first meeting to the last iftar, in four steps" />
        <Reveal><ol className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 mt-10">
          {steps.map((s) => (
            <li key={s.n} className="rounded-xl bg-ivory-100 p-5 sm:p-6 hover:bg-gold-50 hover:-translate-y-1 hover:shadow-card transition-all duration-300 group">
              <span className="inline-flex size-9 items-center justify-center rounded-full bg-pine-900 text-gold-400 text-sm font-bold group-hover:scale-110 group-hover:rotate-6 transition-transform">{s.n}</span>
              <h3 className="text-lg font-bold mt-4">{s.t}</h3><p className="text-muted text-[15px] mt-1.5 leading-relaxed">{s.d}</p></li>
          ))}
        </ol></Reveal>
        <div className="text-center mt-8"><Button variant="secondary" to="/how-it-works">See the full walkthrough <ArrowRight size={15} /></Button></div>
      </section>

      <section className="px-4 sm:px-10 lg:px-12 pb-16 grid md:grid-cols-2 gap-10 items-center">
        <Reveal dir="left"><div>
          <p className="text-[11px] font-semibold tracking-widest uppercase text-muted">Coordination without coercion</p>
          <h2 className="text-2xl sm:text-3xl md:text-4xl font-bold leading-tight mt-2">A promise is not a delivery</h2>
          <p className="text-sm sm:text-base text-muted mt-3.5 sm:mt-4 leading-relaxed">Every requirement shows four numbers, so the day before an iftar you know exactly what still needs a phone call.</p>
          <ul className="mt-6 space-y-3 text-[15px]">
            {['Surplus is flagged, not refused. Useful donations are never turned away automatically.', 'Changed or withdrawn pledges keep the requirement visible as outstanding.', 'No donor scores, rankings or public shaming. Ever.'].map((t) => <li key={t} className="flex gap-2.5"><span className="size-5 rounded-full bg-gold-400 flex items-center justify-center shrink-0 mt-0.5"><Check size={13} /></span>{t}</li>)}
          </ul>
        </div></Reveal>
        <Reveal dir="right"><div className="bg-gold-400 rounded-xl p-4 sm:p-6"><div className="bg-white rounded-lg p-4 sm:p-5 space-y-5">
          <p className="text-xs font-semibold text-muted uppercase tracking-wide">Sample · Iftar Day 15</p>
          {[['Rice', 6, 5, 2, 'bags'], ['Cooking oil', 25, 25, 10, 'litres'], ['Takeaway packs', 12, 15, 4, 'packs']].map(([n, r, p, rc, u]) => (
            <div key={n as string}><div className="flex flex-wrap justify-between gap-x-2 text-sm mb-1.5"><b>{n}</b><span className="text-muted tabular-nums text-xs">{rc}/{p} received · {r} needed {u}</span></div><Coverage required={r as number} pledged={p as number} received={rc as number} /></div>
          ))}
          <CoverageLegend /></div></div></Reveal>
      </section>

      <section className="mx-3 sm:mx-6 rounded-xl bg-pine-900 text-white relative overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_90%_0%,rgba(63,200,120,.3),transparent_60%)]" aria-hidden />
        <div className="relative px-5 sm:px-10 lg:px-12 py-12 sm:py-14 grid md:grid-cols-2 gap-10 items-center">
          <Reveal dir="left"><div>
            <p className="text-[11px] font-semibold tracking-widest uppercase text-mint">For mosques and Islamic organisations</p>
            <h2 className="text-2xl sm:text-3xl md:text-4xl font-bold leading-tight mt-2">Your structure, not ours</h2>
            <p className="text-sm sm:text-base text-white/80 mt-3.5 sm:mt-4 leading-relaxed">Some committees have an Amir who checks in weekly, others have a lead who runs everything daily. Create your own roles, choose what each can see or manage, and share the work.</p>
            <div className="mt-8 flex gap-3 flex-wrap"><Button variant="gold" to="/organisations">Explore roles</Button><Button className="!bg-transparent border border-white/30 hover:!bg-white/10" to="/signup">Create your workspace</Button></div>
          </div></Reveal>
          <Reveal dir="right">
            <div className="rounded-xl bg-white/10 border border-white/15 p-5 space-y-2.5">
              {[
                ['Administrator', 'Full access & verification'],
                ['Amir / oversight', 'View programmes & approvals'],
                ['Committee lead', 'Pledges, events & logistics'],
                ['Committee member', 'Assigned areas only'],
              ].map(([role, access]) => (
                <div key={role} className="rounded-lg bg-white/10 px-4 py-3 flex items-center justify-between gap-3">
                  <span className="font-semibold text-sm text-ivory-50">{role}</span>
                  <span className="text-xs text-mint">{access}</span>
                </div>
              ))}
            </div>
          </Reveal>
        </div>
      </section>

      <section className="px-4 sm:px-10 lg:px-12 py-16">
        <SectionHead title="Designed for communities who are rightly careful online" />
        <Reveal delay={100}><div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4 mt-10 text-[15px]">
          {[[ShieldCheck, 'Clear organisation identity', 'Every public page names the organisation, location and official contacts, and can be reported. A verified badge appears only after a real review.'], [HandCoins, 'No money handled by us', 'IftarLink records cash and transfers you receive in your own accounts. It never collects, holds or routes funds.'], [Lock, 'Donor privacy first', 'Public pages show aggregate progress only. Contact details are seen only by organisers who need them.']].map(([I, t, d]) => {
            const Ic = I as typeof Lock
            return <div key={t as string} className="rounded-xl border border-sand-200 p-5 sm:p-6 hover:-translate-y-1 hover:shadow-pop hover:border-pine-200 transition-all duration-300"><span className="size-10 rounded-full bg-gold-400 flex items-center justify-center"><Ic size={19} /></span><h3 className="font-bold text-lg mt-4">{t as string}</h3><p className="text-muted mt-2 leading-relaxed">{d as string}</p></div>
          })}
        </div></Reveal>
        <div className="text-center mt-8"><Button variant="secondary" to="/trust">Read our trust and privacy principles <ArrowRight size={15} /></Button></div>
      </section>

      <section className="px-4 sm:px-10 lg:px-12 pb-12">
        <Reveal>
          <div className="rounded-xl bg-ivory-100 border border-sand-200 p-5 sm:p-8 lg:p-10 grid lg:grid-cols-[1.2fr_0.8fr] gap-5 sm:gap-8 items-center">
            <div>
              <p className="text-[11px] font-semibold tracking-widest uppercase text-pine-700">Sustainable & free-first</p>
              <h2 className="text-xl sm:text-3xl font-bold leading-tight mt-2 text-ink">Free to coordinate, paid to scale</h2>
              <p className="text-sm sm:text-[15px] text-muted mt-2.5 sm:mt-3 leading-relaxed">Essential coordination launches free for mosques and communities. Long-term sustainability will come from optional future Pro and Enterprise organisational tiers, value-added services and sponsored access—never from taking a cut of charitable donations or selling donor data.</p>
            </div>
            <div className="flex flex-col sm:flex-row lg:flex-col gap-3 lg:items-end justify-center">
              <Button size="lg" to="/plans" className="w-full sm:w-auto">Explore plans & sustainability <ArrowRight size={16} /></Button>
              <p className="text-xs text-muted lg:text-right">Core safety, privacy and data export are never paywalled.</p>
            </div>
          </div>
        </Reveal>
      </section>
      <CtaBand />
    </>
  )
}
