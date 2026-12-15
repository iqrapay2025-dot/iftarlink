import { useState } from 'react'
import {
  ArrowRight,
  Bell,
  Building2,
  CalendarPlus,
  Check,
  ChevronDown,
  Compass,
  HandCoins,
  HelpCircle,
  Mail,
  MessageSquare,
  Share2,
  ShieldCheck,
  Truck,
  UserPlus,
  Users,
} from 'lucide-react'
import { Alert, Button, InstagramIcon, Reveal, SOCIAL_LINKS, Segmented, XIcon, cn } from '../components/ui'
import { CtaBand, PageHero, SectionHead } from '../components/SiteLayout'

interface GuideStep {
  id: string
  num: string
  icon: typeof UserPlus
  title: string
  summary: string
  bullets: string[]
  tip?: string
  ctaLabel: string
  ctaTo: string
  secondaryLabel?: string
  secondaryTo?: string
}

const ORGANISER_STEPS: GuideStep[] = [
  {
    id: 'step-account',
    num: '01',
    icon: UserPlus,
    title: 'Create your account & sign in',
    summary:
      'Start by creating a free organiser account with your name, email, and password. Already registered? Use Sign in anytime—or Reset password if you forget your login.',
    bullets: [
      'Tap Get started free on the homepage to open the registration form.',
      'After signing up, you go straight to setting up your mosque or organisation workspace.',
      'Returning committee members can tap Sign in from the top bar and tick Keep me signed in.',
    ],
    tip: 'Only one person needs to create the organisation workspace first; you can invite the rest of your committee in Step 3.',
    ctaLabel: 'Create free account',
    ctaTo: '/signup',
    secondaryLabel: 'Sign in instead',
    secondaryTo: '/signin',
  },
  {
    id: 'step-profile',
    num: '02',
    icon: Building2,
    title: 'Set up organisation profile, location & direct bank details',
    summary:
      'Enter your mosque or organisation name, contact details, Nigerian state, and exact street address using the location search so neighbours can find your iftar nearby.',
    bullets: [
      'Type your address and choose a suggestion—or tap Use my current GPS location to fill state and coordinates automatically.',
      'Enter your organisation’s own bank name, account number, and account name (required for financial appeals).',
      'IftarLink never touches donations; every transfer goes straight into your mosque’s own bank account.',
    ],
    tip: 'Double-check your receiving phone number and WhatsApp contact—donors often call to confirm before transferring.',
    ctaLabel: 'Open settings',
    ctaTo: '/app/settings',
  },
  {
    id: 'step-team',
    num: '03',
    icon: Users,
    title: 'Add committee members & custom leadership posts',
    summary:
      'Share the workload across Ramadan by adding your Amir, Ramadan Committee Lead, and Committee Members—or typing any custom role title your mosque uses.',
    bullets: [
      'Choose a built-in post (Amir / Oversight, Committee Lead, Committee Member) or enter a custom post like Welfare Lead or Treasurer.',
      'Add the person’s name and email, then generate or copy an invite link for them.',
      'Reviewers only see what their role permits, keeping donor records private and tidy.',
    ],
    ctaLabel: 'Manage team & roles',
    ctaTo: '/app/settings?tab=team',
  },
  {
    id: 'step-verify',
    num: '04',
    icon: ShieldCheck,
    title: 'Submit for your Verified badge & update details if needed',
    summary:
      'Only Verified organisations appear on the public Explore Iftars directory. Submitting your verification request notifies the IftarLink review team right away.',
    bullets: [
      'Open Settings → Verification, confirm your mosque identity and bank details, and click Submit for review.',
      'While In review, fields lock so your submission stays accurate—if you spot a mistake, click Update details to unlock, edit, and resubmit.',
      'Once approved, your mosque receives the Verified badge and goes live on Explore Iftars automatically.',
    ],
    tip: 'Need urgent verification for an ongoing Ramadan programme? Send us a message with your mosque name via Help & contact.',
    ctaLabel: 'Check verification',
    ctaTo: '/app/settings?tab=verification',
  },
  {
    id: 'step-programme',
    num: '05',
    icon: CalendarPlus,
    title: 'Create a Ramadan programme, amount needed & food items',
    summary:
      'Plan a full 30-night Ramadan schedule or individual iftar nights. Set a clear monetary target so donors see a live progress bar, plus exact food items needed.',
    bullets: [
      'Set your total Amount needed (e.g. ₦500,000) so the live funding bar updates as donations and pledges are confirmed.',
      'Add food and drink items using familiar units—bags of rice, cartons of dates, packs of water, or meal packs.',
      'Keep drafts private until you are ready, then publish your event link for WhatsApp groups.',
    ],
    ctaLabel: 'Create programme',
    ctaTo: '/app/programmes/new',
    secondaryLabel: 'Schedule an event',
    secondaryTo: '/app/events/new',
  },
  {
    id: 'step-pledges',
    num: '06',
    icon: HandCoins,
    title: 'Review pledges, confirm receipts & track funds live',
    summary:
      'Every donation or food pledge from your public page lands inside Contributions. Pledged items never count as received until your team checks and confirms them.',
    bullets: [
      'Open Contributions to review pending food pledges and bank transfer notifications from donors.',
      'Tap Accept / Mark Received once the food arrives at your store or the transfer lands in your bank app.',
      'Use Sponsorships for regular donors committing across multiple Ramadan nights, and update your realised total anytime.',
    ],
    ctaLabel: 'Open contributions',
    ctaTo: '/app/contributions',
    secondaryLabel: 'View sponsorships',
    secondaryTo: '/app/sponsorships',
  },
  {
    id: 'step-volunteers',
    num: '07',
    icon: Truck,
    title: 'Coordinate volunteer shifts & delivery logistics',
    summary:
      'Publish volunteer roles (serving, kitchen prep, gate reception, clean-up) and track item pickups cleanly without drowning in chat messages.',
    bullets: [
      'Set required headcount per role in Volunteers—community members can sign up on your event page without creating an account.',
      'Confirm, waitlist, or manage shifts from your workspace while keeping volunteer phone numbers private.',
      'Create light Logistics tasks for food pickups (collection point, assignee, status: in transit or delivered).',
    ],
    ctaLabel: 'Manage volunteers',
    ctaTo: '/app/volunteers',
    secondaryLabel: 'Open logistics',
    secondaryTo: '/app/logistics',
  },
  {
    id: 'step-alerts',
    num: '08',
    icon: Bell,
    title: 'Enable push notifications & use the activity bell',
    summary:
      'Never miss a new donation, food pledge, or volunteer sign-up. Turn on device alerts in Settings and watch your top-bar activity bell for updates.',
    bullets: [
      'Go to Organisation Settings → Push Notifications and tap Enable notifications (then send a Test alert to confirm it works).',
      'On iPhone/iPad, tap Share → Add to Home Screen in Safari first before turning on push alerts.',
      'The top-bar bell beams when new activity arrives and marks everything seen as soon as you open and check it.',
    ],
    ctaLabel: 'Notification settings',
    ctaTo: '/app/settings',
  },
]

const COMMUNITY_STEPS: GuideStep[] = [
  {
    id: 'donor-explore',
    num: '01',
    icon: Compass,
    title: 'Find verified appeals & today’s iftars near you',
    summary:
      'Open Explore Iftars anytime—no account needed—to see verified mosques seeking financial/food support or hosting iftar today across all 36 Nigerian states + FCT.',
    bullets: [
      'Switch between Seeking support (verified appeals with progress bars) and Iftars today & upcoming.',
      'Filter by any Nigerian state or tap Near me to sort the closest verified iftars by distance.',
      'Search by mosque name, area, or event title to jump straight to a community near you.',
    ],
    ctaLabel: 'Explore iftars now',
    ctaTo: '/explore',
  },
  {
    id: 'donor-pledge',
    num: '02',
    icon: HandCoins,
    title: 'Donate directly or pledge food items',
    summary:
      'Tap any verified mosque card to view their exact bank account, live funding target, and remaining food items—then contribute directly with zero middleman fees.',
    bullets: [
      'Transfer directly to the verified organisation’s bank account shown on their page, then record your amount so their progress updates.',
      'Or pick a food/drink item (such as bags of rice or packs of water) and pledge how many you will deliver.',
      'Choose whether your name appears on the private organiser sheet only or in public thanks; save your manage link if you need to edit later.',
    ],
    tip: 'Always verify the account name matches the mosque before sending money, and use the mosque’s official contact number on the page if unsure.',
    ctaLabel: 'Browse verified appeals',
    ctaTo: '/explore',
  },
  {
    id: 'donor-alerts',
    num: '03',
    icon: Share2,
    title: 'Get notified of new iftars & share on WhatsApp',
    summary:
      'Opt into instant alerts on Explore Iftars so you are notified the moment a newly verified mosque opens nearby—and share appeals with one tap.',
    bullets: [
      'Tap Notify me of new iftars at the top of Explore Iftars to get alerts when new mosques are approved.',
      'On any appeal or iftar card, tap Share to send a pre-formatted message directly to WhatsApp groups and family.',
      'Sharing helps mosques hit their target faster—even when you cannot donate yourself.',
    ],
    ctaLabel: 'Turn on alerts & share',
    ctaTo: '/explore',
  },
  {
    id: 'donor-volunteer',
    num: '04',
    icon: Users,
    title: 'Sign up for volunteer shifts — no account needed',
    summary:
      'Want to serve meals, welcome guests, or help in the kitchen? Open any mosque’s event page and register for an open volunteer role in under a minute.',
    bullets: [
      'Scroll to Volunteer shifts on the mosque’s public event page to see open spots and shift times.',
      'Enter your name, phone number, area, and availability—no sign-up or password required.',
      'The mosque’s volunteer coordinator will confirm your spot and reach out with arrival details.',
    ],
    ctaLabel: 'Find iftars today',
    ctaTo: '/explore',
  },
]

const TROUBLESHOOTING_FAQS: [string, string][] = [
  [
    'Why is my organisation not showing on Explore Iftars yet?',
    'To protect donors, only Verified organisations appear on the public Explore Iftars directory. Make sure you have completed Settings → Profile & Bank Details, clicked Submit for review in Settings → Verification, and published at least one iftar event. Once our review team approves your mosque, it appears on Explore automatically.',
  ],
  [
    'I clicked "Submit for review" and noticed a typo—how do I edit my details?',
    'Open Organisation Settings → Verification and click Update details. That unlocks the fields so you can fix your bank account, address, or phone number, then click Submit for review again.',
  ],
  [
    'How do I add a custom post that isn’t Amir or Committee Lead?',
    'In Onboarding or Organisation Settings → Team, open the role dropdown or custom role input, type the exact title your mosque uses (for example, Welfare Lead, Treasurer, or Logistics Coordinator), fill in their name and email, and click Add member.',
  ],
  [
    'Why didn’t I receive a notification on my iPhone or in a preview window?',
    'On iPhone or iPad, Apple requires you to open IftarLink in Safari, tap Share, and choose Add to Home Screen first—push alerts only work from the installed Home Screen app. On desktop, make sure you are using Chrome, Edge, or Firefox in a regular tab (embedded preview windows block push) and allow notifications when prompted.',
  ],
  [
    'How do I accept a donor’s pledge or update the money raised?',
    'Open Contributions inside your workspace (/app/contributions). Pending donor pledges appear there with a button to confirm / mark received once the food arrives or the bank transfer clears. You can also record offline cash or direct bank gifts anytime so your live progress bar stays accurate.',
  ],
  [
    'Does IftarLink take any percentage from mosque donations?',
    'No. IftarLink takes 0% and does not handle or hold funds. Every financial donation goes directly from the donor’s bank app to your mosque’s own verified bank account.',
  ],
]

export function GuidePage() {
  const [audience, setAudience] = useState<'organiser' | 'community'>('organiser')
  const [openFaq, setOpenFaq] = useState<number | null>(0)

  const steps = audience === 'organiser' ? ORGANISER_STEPS : COMMUNITY_STEPS

  const jumpTo = (id: string) => {
    const el = document.getElementById(id)
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  return (
    <>
      <PageHero
        eyebrow="First-time user guide"
        title="Everything you need to use IftarLink with confidence"
        desc="New here? Follow this step-by-step walkthrough for mosque committees setting up Ramadan nights, or for donors and neighbours looking to support and find iftars nearby."
        image={{
          src: '/images/how-it-works-flow.jpg?v=2',
          alt: 'Step-by-step Ramadan iftar coordination walkthrough for mosques and communities',
        }}
      >
        <Button variant="gold" size="lg" to="/signup">
          Get started free
          <ArrowRight size={15} />
        </Button>
        <Button size="lg" to="/explore" className="bg-transparent! border border-white/30 hover:bg-white/10!">
          Explore iftars
        </Button>
        <Button size="lg" to="/contact" className="bg-white/10! border border-white/20 text-white hover:bg-white/18!">
          <HelpCircle size={15} />
          Need help? Contact us
        </Button>
      </PageHero>

      {/* Audience Switcher & Quick-Jump Strip */}
      <div className="bg-ivory-50/90 border-b border-sand-200 px-4 sm:px-8 lg:px-12 py-4">
        <div className="max-w-6xl mx-auto flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <Segmented<'organiser' | 'community'>
              value={audience}
              onChange={setAudience}
              options={[
                { value: 'organiser', label: 'Organisers & Mosques (8)' },
                { value: 'community', label: 'Donors & Community (4)' },
              ]}
            />
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => jumpTo('guide-faq')}
                className="px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap bg-pine-50 text-pine-800 hover:bg-pine-100 transition-colors"
              >
                Troubleshooting
              </button>
              <button
                type="button"
                onClick={() => jumpTo('guide-support')}
                className="px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap bg-pine-900 text-gold-400 hover:bg-pine-800 transition-colors"
              >
                Contact support
              </button>
            </div>
          </div>
          <div className="flex items-center gap-1.5 overflow-x-auto md:overflow-visible md:flex-wrap no-scrollbar">
            {steps.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => jumpTo(s.id)}
                className="px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap bg-white border border-sand-200 text-ink hover:bg-gold-100 transition-colors shrink-0"
              >
                {s.num} · {s.title.split('&')[0].trim().slice(0, 24)}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Main Walkthrough Steps */}
      <section className="px-4 sm:px-10 lg:px-12 py-10 sm:py-14 max-w-6xl mx-auto">
        <SectionHead
          eyebrow={audience === 'organiser' ? 'Organiser walkthrough' : 'Community & donor walkthrough'}
          title={
            audience === 'organiser'
              ? 'From signing up to running calm, transparent Ramadan nights'
              : 'Support a verified mosque or find iftar near you in seconds'
          }
          desc={
            audience === 'organiser'
              ? 'Follow these eight steps in order the first time you set up your mosque or Muslim organisation on IftarLink.'
              : 'You do not need an account to browse, donate directly, pledge food items, or sign up to volunteer.'
          }
        />

        <div className="mt-8 sm:mt-10 grid md:grid-cols-2 gap-5 sm:gap-6 items-stretch">
          {steps.map((s, idx) => {
            const Icon = s.icon
            return (
              <Reveal key={s.id} dir={idx % 2 === 0 ? 'left' : 'right'} delay={(idx % 2) * 60} className="h-full">
                <article
                  id={s.id}
                  className="scroll-mt-40 h-full rounded-2xl border border-sand-200 bg-white p-5 sm:p-6 shadow-card flex flex-col justify-between gap-4 hover:border-pine-200 transition-colors"
                >
                  <div className="space-y-3.5 min-w-0">
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="size-10 rounded-full bg-pine-900 text-gold-400 flex items-center justify-center shrink-0">
                          <Icon size={18} />
                        </span>
                        <span className="inline-flex items-center rounded-full bg-ivory-200 px-3 py-1 text-xs font-bold tracking-wider text-pine-900">
                          STEP {s.num}
                        </span>
                      </div>
                    </div>

                    <h3 className="text-lg sm:text-xl font-bold text-ink leading-snug">{s.title}</h3>
                    <p className="text-sm text-muted leading-relaxed">{s.summary}</p>

                    <div className="rounded-xl bg-ivory-50 border border-sand-200/80 p-3.5 sm:p-4 space-y-2">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-pine-800">What to do</p>
                      <ul className="space-y-2 text-[13px] sm:text-sm text-ink">
                        {s.bullets.map((b) => (
                          <li key={b} className="flex gap-2.5 items-start">
                            <span className="size-4.5 rounded-full bg-gold-400 text-pine-950 flex items-center justify-center shrink-0 mt-0.5">
                              <Check size={11} strokeWidth={3} />
                            </span>
                            <span className="min-w-0 leading-snug">{b}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    {s.tip && (
                      <Alert tone="info" title="Helpful tip">
                        {s.tip}
                      </Alert>
                    )}
                  </div>

                  <div className="pt-2 flex flex-wrap items-center gap-2.5 border-t border-sand-200/70">
                    <Button size="sm" variant="primary" to={s.ctaTo}>
                      {s.ctaLabel}
                      <ArrowRight size={14} />
                    </Button>
                    {s.secondaryLabel && s.secondaryTo && (
                      <Button size="sm" variant="secondary" to={s.secondaryTo}>
                        {s.secondaryLabel}
                      </Button>
                    )}
                  </div>
                </article>
              </Reveal>
            )
          })}
        </div>
      </section>

      {/* Troubleshooting & Common Questions */}
      <section id="guide-faq" className="scroll-mt-36 px-4 sm:px-10 lg:px-12 pb-12 sm:pb-16 max-w-4xl mx-auto">
        <SectionHead
          eyebrow="Troubleshooting"
          title="Finding something tricky? Quick answers"
          desc="Common questions from first-time committees, donors, and community visitors."
        />
        <div className="mt-7 divide-y divide-sand-200 rounded-2xl border border-sand-200 bg-white px-4 sm:px-6 shadow-card">
          {TROUBLESHOOTING_FAQS.map(([q, a], idx) => {
            const isOpen = openFaq === idx
            return (
              <div key={q} className="py-4 sm:py-5">
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => setOpenFaq(isOpen ? null : idx)}
                  className="w-full flex items-center justify-between gap-4 text-left font-bold text-sm sm:text-base text-ink"
                >
                  <span className="min-w-0">{q}</span>
                  <ChevronDown
                    size={18}
                    className={cn('shrink-0 text-muted transition-transform duration-200', isOpen && 'rotate-180 text-pine-700')}
                  />
                </button>
                {isOpen && <p className="mt-2.5 text-sm text-muted leading-relaxed pr-6">{a}</p>}
              </div>
            )
          })}
        </div>
      </section>

      {/* Dedicated Still Stuck / Contact Us Support Block */}
      <section id="guide-support" className="scroll-mt-36 px-4 sm:px-10 lg:px-12 pb-12 max-w-6xl mx-auto">
        <Reveal>
          <div className="rounded-2xl bg-pine-900 text-white p-6 sm:p-10 shadow-pop grid lg:grid-cols-[1.2fr_0.8fr] gap-6 lg:gap-10 items-center">
            <div className="space-y-3">
              <p className="text-[11px] font-bold tracking-widest uppercase text-mint">Human support</p>
              <h2 className="text-xl sm:text-3xl font-bold text-ivory-50 leading-tight">
                Still stuck or need help setting up your mosque?
              </h2>
              <p className="text-sm sm:text-base text-white/80 leading-relaxed">
                If anything feels confusing—from verifying your mosque’s bank details to adding custom roles or importing your 30-night Ramadan schedule—reach out directly and a real person on the IftarLink team will walk you through it.
              </p>
              <div className="pt-2 flex flex-wrap gap-3">
                <Button variant="gold" size="lg" to="/contact">
                  <MessageSquare size={16} />
                  Contact our team
                </Button>
                <a
                  href="mailto:iftarlink@gmail.com?subject=IftarLink%20Setup%20Help"
                  className="inline-flex items-center justify-center gap-2 min-h-11 px-5 py-2.5 rounded-full border border-white/30 text-sm font-semibold text-white hover:bg-white/10 transition-colors"
                >
                  <Mail size={15} />
                  Email iftarlink@gmail.com
                </a>
                <a
                  href={SOCIAL_LINKS.instagram}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Follow IftarLink on Instagram"
                  className="inline-flex items-center justify-center gap-2 min-h-11 px-4 py-2.5 rounded-full border border-white/25 text-sm font-semibold text-white hover:bg-white/10 transition-colors"
                >
                  <InstagramIcon size={15} />
                  <span>Instagram</span>
                </a>
                <a
                  href={SOCIAL_LINKS.x}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Follow IftarLink on X"
                  className="inline-flex items-center justify-center gap-2 min-h-11 px-4 py-2.5 rounded-full border border-white/25 text-sm font-semibold text-white hover:bg-white/10 transition-colors"
                >
                  <XIcon size={14} />
                  <span>X</span>
                </a>
              </div>
            </div>

            <div className="rounded-xl bg-white/8 border border-white/15 p-5 space-y-3 text-sm">
              <p className="font-bold text-gold-400">Helpful things to include when contacting us:</p>
              <ul className="space-y-2 text-white/85">
                <li className="flex gap-2 items-start">
                  <Check size={15} className="text-mint shrink-0 mt-0.5" />
                  <span>Your mosque or Muslim organisation name and city/state</span>
                </li>
                <li className="flex gap-2 items-start">
                  <Check size={15} className="text-mint shrink-0 mt-0.5" />
                  <span>The email address on your account (if already registered)</span>
                </li>
                <li className="flex gap-2 items-start">
                  <Check size={15} className="text-mint shrink-0 mt-0.5" />
                  <span>Which step or button is giving you trouble so we can reply fast</span>
                </li>
              </ul>
            </div>
          </div>
        </Reveal>
      </section>

      <CtaBand
        title="Ready to put this guide into action?"
        desc="Create your mosque workspace in minutes—or explore verified iftars happening near you today."
      />
    </>
  )
}
