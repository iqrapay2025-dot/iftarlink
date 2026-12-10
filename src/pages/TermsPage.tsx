import { Check, FileText, Lock, ShieldCheck } from 'lucide-react'
import { Alert, Button, Reveal } from '../components/ui'
import { CtaBand, PageHero } from '../components/SiteLayout'

const highlights = [
  {
    icon: ShieldCheck,
    title: 'Coordination tool, not a payment processor',
    desc: 'IftarLink does not collect, hold, escrow or route money. Donations and transfers stay directly inside your organisation’s verified accounts.',
  },
  {
    icon: Lock,
    title: 'Contributor privacy stays protected',
    desc: 'Public pages show aggregate progress only. Contact details are restricted to authorised organisers on your committee.',
  },
  {
    icon: FileText,
    title: 'Your records belong to your organisation',
    desc: 'You can export your programmes, pledges, sponsorship schedules and volunteer rosters cleanly without paywalls.',
  },
  {
    icon: Check,
    title: 'Free at launch, zero cut of donations',
    desc: 'Essential coordination starts free. We never take a percentage of charitable donations or sell donor identities.',
  },
]

const sections = [
  {
    n: '01',
    title: 'About IftarLink & scope of service',
    body: [
      'IftarLink provides web-based coordination software for mosques, Muslim Students’ Associations (MSAs), community feeding programmes and charitable committees to plan Ramadan iftar programmes, list supply needs, record pledges and receipts, track recurring sponsorships, coordinate volunteer shifts and manage light collection logistics.',
      'By creating an account, registering an organisation workspace or publishing an event page, you agree to these Terms and Conditions on behalf of yourself and the organisation you represent.',
    ],
  },
  {
    n: '02',
    title: 'Account & organisation registration',
    body: [
      'You must provide accurate information when creating a user account and setting up an organisation, including the true name, city and official contact details of the mosque or community body.',
      'You are responsible for safeguarding your sign-in credentials, assigning appropriate role permissions to committee members and removing access promptly when a volunteer or officer steps down.',
    ],
  },
  {
    n: '03',
    title: 'Contributions, pledges & financial records',
    body: [
      'IftarLink is a record-keeping and coordination workspace, not a bank, payment gateway, money transmitter or escrow agent. Cash and bank transfers take place directly between contributors and your organisation’s own verified accounts.',
      'Pledges reflect an intention to contribute, not a confirmed delivery. Organisers must mark pledges or bank transfers as received only after physically receiving items or confirming funds in their own bank statement.',
    ],
  },
  {
    n: '04',
    title: 'Donor & volunteer privacy',
    body: [
      'Public event pages are designed to display aggregate requirement progress, schedule details and approved organisation contact channels. Individual donor names, phone numbers and giving histories must never be published publicly without explicit permission.',
      'Organisers agree to use contributor and volunteer contact details strictly for coordinating the programme—such as confirming arrival times, clarifying shift logistics or sharing essential schedule changes—and never for unrelated marketing or third-party resale.',
    ],
  },
  {
    n: '05',
    title: 'Public event pages & community safety',
    body: [
      'Organisations are solely responsible for the accuracy of published event dates, venue addresses, supply lists, official phone numbers and bank account details shown on public event pages.',
      'Any public event page includes a community reporting option. We may temporarily restrict or unpublish a workspace or public page if we detect impersonation, misleading fundraising claims, fraud or abuse.',
    ],
  },
  {
    n: '06',
    title: 'Acceptable use',
    body: [
      'You agree not to use IftarLink for unlawful fundraising, impersonation of a mosque or charity, spam messaging, automated scraping, unauthorised access attempts or uploading malicious content.',
      'Organisations must only publish genuine community feeding programmes with accurate official contact and transfer details.',
    ],
  },
  {
    n: '07',
    title: 'Plans, sustainability & no cut of donations',
    body: [
      'Core coordination features launch free for eligible mosques and community organisations. Optional future Pro, Enterprise or value-added organisational tiers—when introduced—will be governed by transparent pricing and separate service billing.',
      'IftarLink does not deduct a platform percentage from community donations and never gates core safety controls, privacy protections or data export behind a paid tier.',
    ],
  },
  {
    n: '08',
    title: 'Data ownership, export & account closure',
    body: [
      'Your organisation retains ownership of the programme schedules, item requirements, pledge logs, sponsor commitments and volunteer records entered into your workspace.',
      'You may export your organisation’s operational data or request closure of your workspace by contacting support via the Help & Contact page.',
    ],
  },
  {
    n: '09',
    title: 'Availability & disclaimers',
    body: [
      'IftarLink is provided on an “as is” and “as available” basis. While we design for dependable performance on low-bandwidth mobile connections, uninterrupted availability cannot be guaranteed.',
      'Organisations should keep their own periodic exports or offline summaries ahead of high-volume Ramadan nights and verify all financial transfers directly in their bank accounts.',
    ],
  },
  {
    n: '10',
    title: 'Changes to these terms & contact',
    body: [
      'We may update these Terms and Conditions from time to time as IftarLink evolves from pilot launch into broader community rollout. Material changes will be clearly dated here and shared with active workspace administrators.',
      'Questions about these terms or your organisation’s eligibility can be sent directly through our Help & Contact page.',
    ],
  },
]

export function TermsPage() {
  return (
    <>
      <PageHero
        eyebrow="Legal & trust"
        title="Terms and Conditions"
        desc="Plain-language terms explaining why you sign up, what your organisation manages directly, and how IftarLink protects charitable trust."
        image={{ src: '/images/trust-amanah.jpg', alt: 'Trustworthy mosque coordination and donor protection' }}
      >
        <Button variant="gold" size="lg" to="/signup">
          Create your account
        </Button>
        <Button size="lg" to="/trust" className="bg-transparent! border border-white/30 hover:bg-white/10!">
          Trust &amp; privacy principles
        </Button>
      </PageHero>

      <section className="px-4 sm:px-10 lg:px-12 py-10 sm:py-16">
        <Reveal>
          <Alert tone="info" title="Before you create an account — key points">
            Signing up creates a private workspace for your mosque or organisation to schedule iftar nights, share
            needs and coordinate volunteers. IftarLink never handles money or takes a cut of donations.
          </Alert>
        </Reveal>

        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 mt-8">
          {highlights.map((h, i) => {
            const Icon = h.icon
            return (
              <Reveal key={h.title} delay={i * 70}>
                <div className="rounded-xl bg-ivory-100 p-4 sm:p-5 h-full">
                  <span className="size-9 rounded-full bg-gold-400 text-pine-950 inline-flex items-center justify-center">
                    <Icon size={17} />
                  </span>
                  <h2 className="font-bold text-base mt-3 text-ink">{h.title}</h2>
                  <p className="text-sm text-muted mt-1.5 leading-relaxed">{h.desc}</p>
                </div>
              </Reveal>
            )
          })}
        </div>

        <div className="mt-12 max-w-4xl space-y-5">
          {sections.map((s) => (
            <Reveal key={s.n} once>
              <article className="rounded-xl border border-sand-200 p-4 sm:p-6">
                <div className="flex items-start gap-3.5">
                  <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-full bg-pine-900 text-gold-400 text-xs font-bold mt-0.5">
                    {s.n}
                  </span>
                  <div className="min-w-0">
                    <h2 className="text-lg sm:text-xl font-bold text-ink leading-snug">{s.title}</h2>
                    <div className="mt-2.5 space-y-2.5 text-sm sm:text-[15px] text-muted leading-relaxed">
                      {s.body.map((p) => (
                        <p key={p}>{p}</p>
                      ))}
                    </div>
                  </div>
                </div>
              </article>
            </Reveal>
          ))}
        </div>

        <div className="mt-8 sm:mt-10 max-w-4xl rounded-xl bg-ivory-100 border border-sand-200 p-4 sm:p-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-sm font-bold text-ink">Last updated: Ramadan 1447 / 2026 Pilot Edition</p>
            <p className="text-xs sm:text-sm text-muted mt-1">
              Have a question about registering your mosque or reviewing governance details?
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <Button to="/signup">Create account</Button>
            <Button variant="secondary" to="/contact">
              Contact us
            </Button>
          </div>
        </div>
      </section>

      <CtaBand />
    </>
  )
}
