import { Building2, Check, FileSpreadsheet, HandCoins, HeartHandshake, Layers, Lock, PackagePlus, ShieldCheck } from 'lucide-react'
import { Alert, Badge, Button, Reveal, cn } from '../components/ui'
import { CtaBand, IMG, PageHero, SectionHead } from '../components/SiteLayout'
import { Faq } from './SitePages'

const tiers = [
  {
    name: 'Free',
    badge: { tone: 'green' as const, text: 'Core at launch' },
    label: 'Free at launch',
    audience: 'Small mosques and community organisations',
    highlight: false,
    items: [
      'Core programme and event creation',
      'Custom food & supply requirements with flexible units',
      'One-time and recurring pledge & receipt tracking',
      'Manual cash and bank-transfer records',
      'Basic volunteer coordination and shift sign-ups',
      'Lightweight, WhatsApp-shareable public event pages',
      'Basic readiness dashboard',
    ],
    cta: { label: 'Get started free', to: '/signup', variant: 'primary' as const },
  },
  {
    name: 'Pro',
    badge: { tone: 'gold' as const, text: 'Proposed future tier' },
    label: 'Pricing to be validated',
    audience: 'Organisations with more complex or frequent programmes',
    highlight: true,
    items: [
      'Everything in Free',
      'Advanced programme reports and exports',
      'Expanded team roles and module permissions',
      'Automated reminders where consented',
      'More detailed volunteer and logistics tools',
      'Customisable public contribution pages',
      'Additional programme and event capacity',
    ],
    cta: { label: 'Join the Nigeria pilot', to: '/contact', variant: 'gold' as const },
  },
  {
    name: 'Enterprise',
    badge: { tone: 'neutral' as const, text: 'Proposed future tier' },
    label: 'Custom / sponsored',
    audience: 'Large organisations, foundations and multi-branch networks',
    highlight: false,
    items: [
      'Everything in Pro',
      'Multi-branch oversight across locations',
      'Consolidated reporting for leadership or sponsors',
      'Advanced workspace administration',
      'Custom integrations with approved tools',
      'Guided onboarding and data migration assistance',
      'Dedicated operational support',
    ],
    cta: { label: 'Discuss a partnership', to: '/contact', variant: 'secondary' as const },
  },
]

const principles = [
  [
    Layers,
    'Free to coordinate, paid to scale',
    'Essential tools for organising community iftars stay accessible, while advanced organisational capabilities may be paid later. We do not promise every feature will stay free forever.',
  ],
  [
    HandCoins,
    'No cut of charitable donations',
    'IftarLink does not take a percentage of charitable donations as its default business model, and never deducts platform fees from a donation or pledge without an explicit separate arrangement.',
  ],
  [
    ShieldCheck,
    'No community funds handled in MVP',
    'At launch, IftarLink does not collect, process, hold or route money. Organisations keep using their own verified bank accounts and cash-handling practices.',
  ],
  [
    Lock,
    'Donor data is never sold',
    'We never sell donor identities, contributor contact details or individual giving histories, and never expose private records to corporate sponsors, foundations or suppliers.',
  ],
  [
    Check,
    'Safety & export never paywalled',
    'Core safety controls, privacy defaults, server-side permissions and your right to export your organisation’s data are never conditional on a paid subscription.',
  ],
  [
    FileSpreadsheet,
    'Billing separate from charity records',
    'Any future subscription invoices and service revenue are strictly separated from charitable contribution records, with clear terms, renewal dates and cancellation paths.',
  ],
]

const addons = [
  'Optional SMS or approved WhatsApp Business messaging packages, priced transparently to cover provider and service costs—with full consent and opt-outs.',
  'Custom organisation domains and branded public contribution pages.',
  'Optional onboarding, configuration, committee training and data migration services.',
  'Advanced reporting packages for organisations or institutional partners needing consolidated programme views.',
  'Optional integrations with approved accounting, communications or operational tools.',
]

const partnerships = [
  'Corporate social responsibility (CSR) partnerships funding platform access or clearly defined community programmes.',
  'Foundation and NGO partnerships sponsoring beneficiary networks with aggregate, privacy-preserving programme reporting.',
  'Disclosed food and supply vendor partnerships offering optional discounts—organisations stay free to choose suppliers, with no implied endorsement.',
  'Sponsored access: donors, foundations or corporates may underwrite plans for mosques without ever gaining access to private donor or workspace records.',
]

const phases = [
  {
    n: '01',
    t: 'Adoption & validation',
    d: 'Core product free during our Nigeria pilot. Keep WhatsApp, phone calls and manual lists as a fallback while we measure activation, repeat use and real value.',
  },
  {
    n: '02',
    t: 'Paid advanced capabilities',
    d: 'Identify recurring administrative pain points and willingness to pay, then pilot Pro subscriptions and optional add-ons with transparent, validated pricing.',
  },
  {
    n: '03',
    t: 'Institutional partnerships',
    d: 'Serve multi-branch networks, foundations and corporate partners through Enterprise plans, sponsored access and formal partnership agreements.',
  },
  {
    n: '04',
    t: 'Year-round expansion',
    d: 'Only after Ramadan workflows are validated: weekly community meals, Jumu’ah meal distribution, food drives, charitable food distribution, conference catering and Eid food distribution.',
  },
]

const plansFaqs = [
  [
    'Why are there no prices listed for Pro and Enterprise?',
    'We will not treat pricing hypotheses as final until we have completed pilot feedback, support-cost modelling and willingness-to-pay testing with mosques of different sizes in Nigeria (with currency and billing interval configurable for other regions).',
  ],
  [
    'Will IftarLink ever take a percentage of our iftar donations?',
    'No. Taking a percentage of charitable donations is not our default business model. In the MVP, no money passes through IftarLink at all. If payment processing is ever considered later, it will follow full legal, safeguarding and reconciliation reviews.',
  ],
  [
    'If a foundation sponsors our subscription, can they see our donors?',
    'Never. Sponsored or grant-funded access covers your workspace plan without granting the sponsor access to private donor identities, contact details or individual giving records. Any partnership reporting is strictly aggregate or consent-based.',
  ],
  [
    'What happens to our records if a paid plan expires or changes?',
    'Organisation data and team membership remain independent of subscription status. A billing issue will never corrupt or erase operational records, and core data export controls are never locked behind a paid plan.',
  ],
]

export function PlansPage() {
  return (
    <>
      <PageHero
        eyebrow="Plans & sustainability"
        title="Free to coordinate, paid to scale"
        desc="IftarLink launches with a free core coordination experience for mosques and communities. Long-term sustainability comes from optional advanced tiers, services and partnerships—never from taking a cut of donations or selling donor data."
        image={IMG.dates}
      >
        <Button variant="gold" size="lg" to="/signup">Get started free</Button>
        <Button size="lg" to="/contact" className="!bg-transparent border border-white/30 hover:!bg-white/10">Join the Nigeria pilot</Button>
      </PageHero>

      <section className="px-4 sm:px-10 lg:px-12 pt-10 sm:pt-12">
        <Reveal>
          <Alert tone="info" title="Working model — no approved prices yet">
            The Free, Pro and Enterprise tiers below are proposed future packaging from our working strategy, not a final pricing commitment. Core coordination launches free while we validate real operational needs and willingness to pay with pilot organisations in Nigeria.
          </Alert>
        </Reveal>
      </section>

      <section className="px-4 sm:px-10 lg:px-12 py-14">
        <SectionHead
          eyebrow="Proposed future tiers"
          title="Built to keep essential coordination accessible"
          desc="Small mosques stay able to coordinate core iftar programmes at no cost, while larger or multi-branch organisations get clear value if they opt for advanced administration."
        />
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5 mt-10 items-stretch">
          {tiers.map((tier, i) => (
            <Reveal key={tier.name} delay={i * 90} className="h-full">
              <div
                className={cn(
                  'rounded-xl border p-6 flex flex-col h-full transition-all',
                  tier.highlight
                    ? 'bg-pine-900 text-white border-pine-800 shadow-pop'
                    : 'bg-white border-sand-200 hover:border-pine-500 hover:shadow-card',
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <h3 className={cn('text-2xl font-bold', tier.highlight ? 'text-ivory-50' : 'text-ink')}>{tier.name}</h3>
                  <Badge tone={tier.badge.tone}>{tier.badge.text}</Badge>
                </div>
                <p className={cn('text-sm font-semibold mt-3', tier.highlight ? 'text-gold-400' : 'text-pine-700')}>{tier.label}</p>
                <p className={cn('text-sm mt-1', tier.highlight ? 'text-white/75' : 'text-muted')}>{tier.audience}</p>
                <ul className="mt-6 space-y-2.5 text-sm flex-1">
                  {tier.items.map((item) => (
                    <li key={item} className="flex gap-2.5">
                      <span
                        className={cn(
                          'size-5 rounded-full flex items-center justify-center shrink-0 mt-0.5',
                          tier.highlight ? 'bg-gold-400 text-pine-950' : 'bg-pine-50 text-pine-700',
                        )}
                      >
                        <Check size={13} />
                      </span>
                      <span className={tier.highlight ? 'text-white/90' : 'text-ink'}>{item}</span>
                    </li>
                  ))}
                </ul>
                <div className="mt-7 pt-5 border-t border-current/10">
                  <Button to={tier.cta.to} variant={tier.cta.variant} className="w-full">
                    {tier.cta.label}
                  </Button>
                </div>
              </div>
            </Reveal>
          ))}
        </div>
      </section>

      <section className="px-4 sm:px-10 lg:px-12 pb-16">
        <SectionHead
          eyebrow="Commercial safeguards"
          title="Six principles that protect charitable trust"
          desc="Sustainable revenue must strengthen—never undermine—the trust and voluntary spirit on which community giving depends."
        />
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4 mt-10">
          {principles.map(([Icon, title, desc], i) => {
            const Ic = Icon as typeof Lock
            return (
              <Reveal key={title as string} delay={i * 70}>
                <div className="rounded-xl border border-sand-200 p-6 h-full hover:-translate-y-1 hover:shadow-pop transition-all">
                  <span className="size-10 rounded-full bg-gold-400 text-pine-950 flex items-center justify-center">
                    <Ic size={19} />
                  </span>
                  <h3 className="font-bold text-lg mt-4">{title as string}</h3>
                  <p className="text-sm text-muted mt-2 leading-relaxed">{desc as string}</p>
                </div>
              </Reveal>
            )
          })}
        </div>
      </section>

      <section className="px-4 sm:px-10 lg:px-12 pb-16">
        <div className="grid lg:grid-cols-2 gap-6">
          <Reveal dir="left">
            <div className="rounded-xl bg-ivory-100 p-6 sm:p-8 h-full">
              <div className="flex items-center gap-2.5 text-pine-800">
                <PackagePlus size={20} />
                <p className="text-[11px] font-semibold tracking-widest uppercase">Potential paid add-ons</p>
              </div>
              <h3 className="text-2xl font-bold mt-2">Optional services when organisations need more</h3>
              <ul className="mt-5 space-y-3 text-sm text-ink">
                {addons.map((a) => (
                  <li key={a} className="flex gap-2.5">
                    <span className="size-5 rounded-full bg-gold-400 text-pine-950 flex items-center justify-center shrink-0 mt-0.5">
                      <Check size={13} />
                    </span>
                    <span className="leading-relaxed">{a}</span>
                  </li>
                ))}
              </ul>
            </div>
          </Reveal>
          <Reveal dir="right">
            <div className="rounded-xl bg-pine-900 text-white p-6 sm:p-8 h-full">
              <div className="flex items-center gap-2.5 text-mint">
                <HeartHandshake size={20} />
                <p className="text-[11px] font-semibold tracking-widest uppercase">Ecosystem & sponsorship</p>
              </div>
              <h3 className="text-2xl font-bold mt-2 text-ivory-50">Institutional partnerships & sponsored access</h3>
              <ul className="mt-5 space-y-3 text-sm text-white/85">
                {partnerships.map((p) => (
                  <li key={p} className="flex gap-2.5">
                    <span className="size-5 rounded-full bg-white/15 text-gold-400 flex items-center justify-center shrink-0 mt-0.5">
                      <Building2 size={13} />
                    </span>
                    <span className="leading-relaxed">{p}</span>
                  </li>
                ))}
              </ul>
            </div>
          </Reveal>
        </div>
      </section>

      <section className="px-4 sm:px-10 lg:px-12 pb-16">
        <SectionHead
          eyebrow="Phased roadmap"
          title="From Ramadan pilot to year-round community meals"
          desc="Each stage unlocks only after the previous one is validated with real organisations."
        />
        <Reveal>
          <ol className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 mt-10">
            {phases.map((p) => (
              <li key={p.n} className="rounded-xl bg-ivory-100 p-6 hover:bg-gold-50 hover:-translate-y-1 hover:shadow-card transition-all">
                <span className="inline-flex size-9 items-center justify-center rounded-full bg-pine-900 text-gold-400 text-sm font-bold">{p.n}</span>
                <h3 className="text-lg font-bold mt-4">{p.t}</h3>
                <p className="text-muted text-sm mt-1.5 leading-relaxed">{p.d}</p>
              </li>
            ))}
          </ol>
        </Reveal>
      </section>

      <section className="px-4 sm:px-10 lg:px-12 pb-16 max-w-3xl mx-auto">
        <SectionHead title="Questions about plans & sustainability" left />
        <div className="mt-6">
          <Faq items={plansFaqs} />
        </div>
      </section>

      <CtaBand />
    </>
  )
}
