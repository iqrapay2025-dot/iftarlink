import { Building2, Check, FileSpreadsheet, HandCoins, Lock, ShieldCheck } from 'lucide-react'
import { Badge, Button, Reveal, cn } from '../components/ui'
import { CtaBand, PageHero, SectionHead } from '../components/SiteLayout'
import { Faq } from './SitePages'

const plans = [
  {
    name: 'Mosque & Community Workspace',
    badge: { tone: 'green' as const, text: 'Included free' },
    price: 'Free',
    audience: 'For mosques, MSAs, and community Ramadan committees',
    highlight: false,
    items: [
      'Full Ramadan programme and nightly event scheduling',
      'Custom food & supply needs with live coverage bars',
      'Monetary goals and live donor donation progress',
      'Direct bank account display once your mosque is verified',
      'Recurring sponsor tracking across multiple days',
      'Volunteer role publishing and shift sign-ups',
      'Pickup and kitchen delivery task tracking',
      'Lightweight WhatsApp-ready public event pages',
    ],
    cta: { label: 'Get started free', to: '/signup', variant: 'primary' as const },
  },
  {
    name: 'Foundations & Multi-Branch',
    badge: { tone: 'gold' as const, text: 'Partner support' },
    price: 'Talk to us',
    audience: 'For mosque networks, charities, and institutional sponsors',
    highlight: true,
    items: [
      'Everything in the free mosque workspace',
      'Consolidated reporting across multiple branches or mosques',
      'Custom team roles and committee permissions',
      'Guided onboarding for large Ramadan feeding programmes',
      'Optional consent-based donor & volunteer reminders',
      'Dedicated setup and operational support',
    ],
    cta: { label: 'Contact our team', to: '/contact', variant: 'gold' as const },
  },
]

const promises = [
  [
    HandCoins,
    'Zero cut of donations',
    'IftarLink never takes a percentage of charitable donations. Every naira donated goes directly towards your iftar.',
  ],
  [
    ShieldCheck,
    'Direct to your bank',
    'Money never passes through IftarLink. Supporters transfer straight to your mosque’s own verified bank account.',
  ],
  [
    Lock,
    'Donor data is never sold',
    'We never sell, rent, or expose donor names, phone numbers, or giving histories to anyone.',
  ],
  [
    FileSpreadsheet,
    'Your records belong to you',
    'Your committee retains full ownership of your programmes, pledge records, and volunteer lists.',
  ],
]

const plansFaqs = [
  [
    'Is it really free for mosques?',
    'Yes. All core tools for planning Ramadan nights, tracking food and cash donations, managing sponsors, and coordinating volunteers are free for mosques and Muslim communities.',
  ],
  [
    'Does IftarLink take any percentage from donations?',
    'Never. Donations go straight into your mosque’s own bank account. We do not handle community funds or deduct any fee from donations.',
  ],
  [
    'If a sponsor or foundation supports a multi-branch network, can they see donor phone numbers?',
    'No. Donor contact details stay private with each mosque’s committee. Any partnership summaries only show overall totals.',
  ],
]

export function PlansPage() {
  return (
    <>
      <PageHero
        eyebrow="Plans"
        title="Free for mosques & Muslim communities"
        desc="Run your full Ramadan iftar programme at zero cost. Donations go straight to your mosque’s own bank account — IftarLink never takes a cut."
        image={{ src: '/images/organisations-committee.jpg?v=2', alt: 'Mosque Ramadan committee planning an iftar programme' }}
      >
        <Button variant="gold" size="lg" to="/signup">Get started free</Button>
        <Button size="lg" to="/contact" className="bg-transparent! border border-white/30 hover:bg-white/10!">Talk to our team</Button>
      </PageHero>

      <section className="px-4 sm:px-10 lg:px-12 py-10 sm:py-14">
        <SectionHead
          eyebrow="Simple & transparent"
          title="Everything your committee needs, ready today"
          desc="Built to stay accessible for every local mosque while supporting larger multi-branch networks."
        />
        <div className="grid md:grid-cols-2 gap-4 sm:gap-6 mt-8 sm:mt-10 max-w-4xl mx-auto items-stretch">
          {plans.map((tier, i) => (
            <Reveal key={tier.name} dir={i === 0 ? 'left' : 'right'} delay={i * 90} className="h-full">
              <div
                className={cn(
                  'rounded-xl border p-5 sm:p-7 flex flex-col h-full transition-all',
                  tier.highlight
                    ? 'bg-pine-900 text-white border-pine-800 shadow-pop'
                    : 'bg-white border-sand-200 hover:border-pine-500 hover:shadow-card',
                )}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className={cn('text-lg sm:text-xl font-bold', tier.highlight ? 'text-ivory-50' : 'text-ink')}>{tier.name}</h3>
                  <Badge tone={tier.badge.tone}>{tier.badge.text}</Badge>
                </div>
                <p className={cn('text-2xl sm:text-3xl font-extrabold mt-3', tier.highlight ? 'text-gold-400' : 'text-pine-900')}>{tier.price}</p>
                <p className={cn('text-sm mt-1', tier.highlight ? 'text-white/75' : 'text-muted')}>{tier.audience}</p>
                <ul className="mt-5 space-y-2.5 text-sm flex-1">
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

      <section className="px-4 sm:px-10 lg:px-12 pb-12 sm:pb-16">
        <SectionHead
          eyebrow="Our commitment"
          title="Four promises that protect your mosque’s trust"
          desc="Community giving relies on clarity and amanah. These principles apply to every organisation on IftarLink."
        />
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 mt-8 sm:mt-10">
          {promises.map(([Icon, title, desc], i) => {
            const Ic = Icon as typeof Lock
            return (
              <Reveal key={title as string} delay={i * 70}>
                <div className="rounded-xl border border-sand-200 p-4 sm:p-5 h-full hover:-translate-y-1 hover:shadow-pop transition-all">
                  <span className="size-10 rounded-full bg-gold-400 text-pine-950 flex items-center justify-center">
                    <Ic size={19} />
                  </span>
                  <h3 className="font-bold text-base sm:text-lg mt-3.5">{title as string}</h3>
                  <p className="text-sm text-muted mt-1.5 leading-relaxed">{desc as string}</p>
                </div>
              </Reveal>
            )
          })}
        </div>
      </section>

      <section className="px-4 sm:px-10 lg:px-12 pb-12 sm:pb-16">
        <Reveal>
          <div className="rounded-xl bg-ivory-100 border border-sand-200 p-5 sm:p-8 max-w-4xl mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <span className="size-10 rounded-full bg-pine-900 text-gold-400 flex items-center justify-center shrink-0 mt-0.5">
                <Building2 size={18} />
              </span>
              <div>
                <h3 className="font-bold text-base sm:text-lg text-ink">Running a city-wide or multi-branch Ramadan programme?</h3>
                <p className="text-sm text-muted mt-1">Reach out and we will help set up your branches and committee roles smoothly.</p>
              </div>
            </div>
            <Button variant="secondary" to="/contact" className="shrink-0">Get setup help</Button>
          </div>
        </Reveal>
      </section>

      <section className="px-4 sm:px-10 lg:px-12 pb-12 sm:pb-16 max-w-3xl mx-auto">
        <SectionHead title="Common questions" left />
        <div className="mt-6">
          <Faq items={plansFaqs} />
        </div>
      </section>

      <CtaBand />
    </>
  )
}
