import { useEffect, type JSX } from 'react'
import { match, navigate, usePath } from './lib/router'
import { StoreProvider, useStore } from './lib/store'
import { isSupabaseEnabled } from './lib/supabase'
import { BrandLoader, InitialLoader, ToastProvider } from './components/ui'
import { AppShell } from './components/Shell'
import { SiteLayout } from './components/SiteLayout'
import { Home } from './pages/SiteHome'
import { ContactPage, FeaturesPage, HowItWorksPage, NotFoundPage, OrganisationsPage, TrustPage } from './pages/SitePages'
import { PlansPage } from './pages/PlansPage'
import { TermsPage } from './pages/TermsPage'
import { Onboarding, ResetPassword, SignIn, SignUp } from './pages/Auth'
import { Overview } from './pages/Overview'
import { NewProgramme, ProgrammeDetail, ProgrammesPage } from './pages/Programmes'
import { EventDetail, EventsPage, NewEvent } from './pages/Events'
import { ContributionsPage } from './pages/Contributions'
import { SponsorshipsPage } from './pages/Sponsorships'
import { VolunteersPage } from './pages/Volunteers'
import { LogisticsPage } from './pages/Logistics'
import { SettingsPage } from './pages/Settings'
import { ManagePledge, PublicEvent } from './pages/PublicEvent'
import { AdminPage } from './pages/Admin'

function AuthGuard({ children }: { children: JSX.Element }) {
  const { authReady, currentUser } = useStore()
  useEffect(() => {
    if (isSupabaseEnabled && authReady && !currentUser) {
      navigate('/signin', { replace: true })
    }
  }, [authReady, currentUser])
  if (isSupabaseEnabled && !authReady) return <BrandLoader fullScreen />
  if (isSupabaseEnabled && !currentUser) return <SignIn />
  return children
}

function Routes({ path }: { path: string }) {
  let m: Record<string, string> | null
  const wrap = (n: JSX.Element) => <div key={path} className="anim-page">{n}</div>
  const site: Record<string, JSX.Element> = { '/': <Home />, '/features': <FeaturesPage />, '/how-it-works': <HowItWorksPage />, '/organisations': <OrganisationsPage />, '/plans': <PlansPage />, '/trust': <TrustPage />, '/terms': <TermsPage />, '/contact': <ContactPage /> }
  if (site[path]) return <SiteLayout path={path}><div key={path} className="anim-page">{site[path]}</div></SiteLayout>
  if (path === '/signin') return wrap(<SignIn />)
  if (path === '/signup') return wrap(<SignUp />)
  if (path === '/reset-password') return wrap(<ResetPassword />)
  if (path === '/onboarding') return wrap(<AuthGuard><Onboarding /></AuthGuard>)
  if (path === '/admin') return wrap(<AdminPage />)
  if ((m = match('/e/:id', path))) return wrap(<PublicEvent id={m.id} />)
  if ((m = match('/e/:id/manage/:cid', path))) return wrap(<ManagePledge eventId={m.id} cid={m.cid} />)
  if (path.startsWith('/app')) {
    let page
    if (path === '/app') page = <Overview />
    else if (path === '/app/programmes') page = <ProgrammesPage />
    else if (path === '/app/programmes/new') page = <NewProgramme />
    else if ((m = match('/app/programmes/:id', path))) page = <ProgrammeDetail id={m.id} />
    else if (path === '/app/events') page = <EventsPage />
    else if (path === '/app/events/new') page = <NewEvent />
    else if ((m = match('/app/events/:id', path))) page = <EventDetail id={m.id} />
    else if (path === '/app/contributions') page = <ContributionsPage />
    else if (path === '/app/sponsorships') page = <SponsorshipsPage />
    else if (path === '/app/volunteers') page = <VolunteersPage />
    else if (path === '/app/logistics') page = <LogisticsPage />
    else if (path === '/app/settings') page = <SettingsPage />
    else page = <Overview />
    return <AuthGuard><AppShell path={path}>{page}</AppShell></AuthGuard>
  }
  return <SiteLayout path={path}><NotFoundPage /></SiteLayout>
}

interface SeoConfig {
  title: string
  description: string
  indexable: boolean
}

const DEFAULT_SEO: SeoConfig = {
  title: 'IftarLink — Ramadan Iftar Coordination Platform for Mosques & Muslim Organisations',
  description:
    'Plan 30-night Ramadan iftar programmes, track food pledges, manage sponsors, coordinate volunteers and run delivery logistics in one privacy-first platform.',
  indexable: true,
}

const ROUTE_SEO: Record<string, SeoConfig> = {
  '/': DEFAULT_SEO,
  '/features': {
    title: 'Features | IftarLink — Programmes, Food Pledges, Sponsors, Volunteers & Logistics',
    description:
      'Explore IftarLink modules for multi-night programmes, food & cash pledges, recurring sponsors, volunteer shifts, kitchen handoff logistics and WhatsApp-friendly pages.',
    indexable: true,
  },
  '/how-it-works': {
    title: 'How It Works | IftarLink — Run Stress-Free Ramadan Iftar Nights',
    description:
      'See how mosque committees set up a 30-night schedule, publish WhatsApp-shareable pledge links, receive supplies at the gate and keep nightly operations calm.',
    indexable: true,
  },
  '/organisations': {
    title: 'For Mosques & Muslim Organisations | IftarLink',
    description:
      'Built for central mosques, university MSAs, Ramadan feeding foundations and estate committees coordinating iftar meals without spreadsheets or payment friction.',
    indexable: true,
  },
  '/plans': {
    title: 'Plans & Sustainability | IftarLink — Free to Coordinate, Built for Charitable Trust',
    description:
      'Learn how IftarLink stays free at launch for core iftar coordination, takes zero cut of donations and protects donor data while scaling responsibly.',
    indexable: true,
  },
  '/trust': {
    title: 'Trust, Privacy & Data Protection | IftarLink',
    description:
      'IftarLink protects contributor privacy by default, keeps funds inside your organisation’s verified accounts and gives committees full data ownership.',
    indexable: true,
  },
  '/terms': {
    title: 'Terms & Conditions | IftarLink',
    description:
      'Read IftarLink’s plain-language Terms and Conditions covering non-payment-processor coordination, organisation responsibilities, donor privacy and data ownership.',
    indexable: true,
  },
  '/contact': {
    title: 'Contact & Pilot Access | IftarLink',
    description:
      'Reach the IftarLink team to join the Nigeria Ramadan pilot, request onboarding support for your mosque or discuss institutional partnerships.',
    indexable: true,
  },
  '/signin': {
    title: 'Sign in | IftarLink',
    description: 'Sign in to your mosque or Muslim organisation’s IftarLink coordination workspace.',
    indexable: false,
  },
  '/signup': {
    title: 'Create account | IftarLink',
    description: 'Create a free IftarLink account to coordinate your mosque or community iftar programme.',
    indexable: false,
  },
  '/onboarding': {
    title: 'Set up your organisation | IftarLink',
    description: 'Configure your organisation profile, verification details and Ramadan programme in IftarLink.',
    indexable: false,
  },
  '/admin': {
    title: 'Platform Admin | IftarLink',
    description: 'Review organisation verification requests and moderate reported public iftar pages.',
    indexable: false,
  },
}

function resolveSeo(path: string): SeoConfig {
  if (ROUTE_SEO[path]) return ROUTE_SEO[path]
  if (path.startsWith('/app')) {
    return {
      title: 'Workspace | IftarLink',
      description: 'Organiser coordination workspace for programmes, pledges, volunteers and logistics.',
      indexable: false,
    }
  }
  if (path.startsWith('/e/')) {
    return {
      title: 'Iftar event | IftarLink',
      description:
        'View real-time food & supply needs, pledge items or cash directly, and sign up for volunteer shifts for this community iftar.',
      indexable: true,
    }
  }
  return {
    title: 'Page not found | IftarLink',
    description: DEFAULT_SEO.description,
    indexable: false,
  }
}

function upsertMeta(selector: string, attrs: Record<string, string>, content: string) {
  let el = document.head.querySelector<HTMLMetaElement>(selector)
  if (!el) {
    el = document.createElement('meta')
    Object.entries(attrs).forEach(([k, v]) => el!.setAttribute(k, v))
    document.head.appendChild(el)
  }
  el.setAttribute('content', content)
}

function upsertLink(rel: string, href: string) {
  let el = document.head.querySelector<HTMLLinkElement>(`link[rel="${rel}"]`)
  if (!el) {
    el = document.createElement('link')
    el.setAttribute('rel', rel)
    document.head.appendChild(el)
  }
  el.setAttribute('href', href)
}

function useSeo(path: string) {
  useEffect(() => {
    const seo = resolveSeo(path)
    const canonical = `${window.location.origin}${path}`
    document.title = seo.title
    upsertMeta('meta[name="description"]', { name: 'description' }, seo.description)
    upsertMeta('meta[property="og:title"]', { property: 'og:title' }, seo.title)
    upsertMeta('meta[property="og:description"]', { property: 'og:description' }, seo.description)
    upsertMeta('meta[property="og:url"]', { property: 'og:url' }, canonical)
    upsertMeta('meta[name="twitter:title"]', { name: 'twitter:title' }, seo.title)
    upsertMeta('meta[name="twitter:description"]', { name: 'twitter:description' }, seo.description)
    upsertMeta(
      'meta[name="robots"]',
      { name: 'robots' },
      seo.indexable ? 'index, follow, max-image-preview:large' : 'noindex, nofollow',
    )
    upsertLink('canonical', canonical)
  }, [path])
}

export default function App() {
  const path = usePath()
  useSeo(path)
  return (
    <StoreProvider>
      <ToastProvider>
        <InitialLoader />
        <Routes path={path} />
      </ToastProvider>
    </StoreProvider>
  )
}
