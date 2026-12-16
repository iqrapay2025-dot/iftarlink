import { lazy, Suspense, useEffect, useState, type ComponentType, type JSX } from 'react'
import { match, navigate, usePath } from './lib/router'
import { StoreProvider, useStore } from './lib/store'
import { isSupabaseEnabled } from './lib/supabase'
import { BrandLoader, InitialLoader, ToastProvider } from './components/ui'
import { ErrorBoundary } from './components/ErrorBoundary'
import { SiteLayout } from './components/SiteLayout'
import { Home } from './pages/SiteHome'

function lazyNamed<T extends Record<string, any>, K extends keyof T>(
  loader: () => Promise<T>,
  name: K,
) {
  return lazy(async () => {
    try {
      const m = await loader()
      if (typeof sessionStorage !== 'undefined') sessionStorage.removeItem('iftarlink_chunk_reload')
      return { default: m[name] as T[K] & ComponentType<any> }
    } catch (firstErr) {
      await new Promise((r) => setTimeout(r, 200))
      try {
        const m = await loader()
        if (typeof sessionStorage !== 'undefined') sessionStorage.removeItem('iftarlink_chunk_reload')
        return { default: m[name] as T[K] & ComponentType<any> }
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err || firstErr || '')
        const isChunkErr = /dynamically imported module|loading chunk|failed to fetch|importing a module script/i.test(msg)
        if (isChunkErr && typeof sessionStorage !== 'undefined' && sessionStorage.getItem('iftarlink_chunk_reload') !== '1') {
          sessionStorage.setItem('iftarlink_chunk_reload', '1')
          window.location.reload()
          return new Promise<never>(() => {})
        }
        throw err
      }
    }
  })
}

const AppShell = lazyNamed(() => import('./components/Shell'), 'AppShell')
const ContactPage = lazyNamed(() => import('./pages/SitePages'), 'ContactPage')
const FeaturesPage = lazyNamed(() => import('./pages/SitePages'), 'FeaturesPage')
const HowItWorksPage = lazyNamed(() => import('./pages/SitePages'), 'HowItWorksPage')
const NotFoundPage = lazyNamed(() => import('./pages/SitePages'), 'NotFoundPage')
const OrganisationsPage = lazyNamed(() => import('./pages/SitePages'), 'OrganisationsPage')
const TrustPage = lazyNamed(() => import('./pages/SitePages'), 'TrustPage')
const ExplorePage = lazyNamed(() => import('./pages/ExplorePage'), 'ExplorePage')
const GuidePage = lazyNamed(() => import('./pages/GuidePage'), 'GuidePage')
const PlansPage = lazyNamed(() => import('./pages/PlansPage'), 'PlansPage')
const TermsPage = lazyNamed(() => import('./pages/TermsPage'), 'TermsPage')
const Onboarding = lazyNamed(() => import('./pages/Auth'), 'Onboarding')
const ResetPassword = lazyNamed(() => import('./pages/Auth'), 'ResetPassword')
const SignIn = lazyNamed(() => import('./pages/Auth'), 'SignIn')
const SignUp = lazyNamed(() => import('./pages/Auth'), 'SignUp')
const Overview = lazyNamed(() => import('./pages/Overview'), 'Overview')
const NewProgramme = lazyNamed(() => import('./pages/Programmes'), 'NewProgramme')
const ProgrammeDetail = lazyNamed(() => import('./pages/Programmes'), 'ProgrammeDetail')
const ProgrammesPage = lazyNamed(() => import('./pages/Programmes'), 'ProgrammesPage')
const EventDetail = lazyNamed(() => import('./pages/Events'), 'EventDetail')
const EventsPage = lazyNamed(() => import('./pages/Events'), 'EventsPage')
const NewEvent = lazyNamed(() => import('./pages/Events'), 'NewEvent')
const ContributionsPage = lazyNamed(() => import('./pages/Contributions'), 'ContributionsPage')
const SponsorshipsPage = lazyNamed(() => import('./pages/Sponsorships'), 'SponsorshipsPage')
const VolunteersPage = lazyNamed(() => import('./pages/Volunteers'), 'VolunteersPage')
const LogisticsPage = lazyNamed(() => import('./pages/Logistics'), 'LogisticsPage')
const SettingsPage = lazyNamed(() => import('./pages/Settings'), 'SettingsPage')
const ManagePledge = lazyNamed(() => import('./pages/PublicEvent'), 'ManagePledge')
const PublicEvent = lazyNamed(() => import('./pages/PublicEvent'), 'PublicEvent')
const AdminPage = lazyNamed(() => import('./pages/Admin'), 'AdminPage')

function AuthGuard({ children, requireOrg = false }: { children: JSX.Element; requireOrg?: boolean }) {
  const { authReady, currentUser, orgId } = useStore()
  useEffect(() => {
    if (isSupabaseEnabled && authReady && !currentUser) {
      navigate('/signin', { replace: true })
    } else if (requireOrg && isSupabaseEnabled && authReady && currentUser && !orgId) {
      navigate('/onboarding', { replace: true })
    }
  }, [authReady, currentUser, orgId, requireOrg])
  if (isSupabaseEnabled && !authReady) return <BrandLoader fullScreen />
  if (isSupabaseEnabled && !currentUser) return <SignIn />
  if (requireOrg && isSupabaseEnabled && authReady && currentUser && !orgId) return <BrandLoader fullScreen />
  return children
}

function GuestOnly({ children }: { children: JSX.Element; preferOnboarding?: boolean }) {
  const { authReady, currentUser, orgId } = useStore()
  const target = !orgId ? '/onboarding' : '/app'
  useEffect(() => {
    if (isSupabaseEnabled && authReady && currentUser) {
      navigate(target, { replace: true })
    }
  }, [authReady, currentUser, target])
  if (isSupabaseEnabled && authReady && currentUser) return <BrandLoader fullScreen />
  return children
}

function useRouteTransition(path: string) {
  const [shownPath, setShownPath] = useState(path)
  const [stage, setStage] = useState<'in' | 'out'>('in')

  useEffect(() => {
    if (path === shownPath) return
    const reduced =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (reduced) {
      setShownPath(path)
      setStage('in')
      return
    }
    setStage('out')
    const t = window.setTimeout(() => {
      setShownPath(path)
      setStage('in')
    }, 150)
    return () => window.clearTimeout(t)
  }, [path, shownPath])

  return { shownPath, stage }
}

function Routes({ path }: { path: string }) {
  const { shownPath, stage } = useRouteTransition(path)
  const pageAnim = stage === 'out' ? 'anim-page-out' : 'anim-page-in'
  let m: Record<string, string> | null
  const wrap = (n: JSX.Element) => <div key={shownPath} className={pageAnim}>{n}</div>
  const site: Record<string, JSX.Element> = { '/': <Home />, '/explore': <ExplorePage />, '/guide': <GuidePage />, '/features': <FeaturesPage />, '/how-it-works': <HowItWorksPage />, '/organisations': <OrganisationsPage />, '/plans': <PlansPage />, '/trust': <TrustPage />, '/terms': <TermsPage />, '/contact': <ContactPage /> }
  if (site[shownPath]) return <SiteLayout path={path}><div key={shownPath} className={pageAnim}>{site[shownPath]}</div></SiteLayout>
  if (shownPath === '/signin') return wrap(<GuestOnly><SignIn /></GuestOnly>)
  if (shownPath === '/signup') return wrap(<GuestOnly preferOnboarding><SignUp /></GuestOnly>)
  if (shownPath === '/reset-password') return wrap(<ResetPassword />)
  if (shownPath === '/onboarding') return wrap(<AuthGuard><Onboarding /></AuthGuard>)
  if (shownPath === '/admin') return wrap(<AdminPage />)
  if ((m = match('/e/:id', shownPath))) return wrap(<PublicEvent id={m.id} />)
  if ((m = match('/e/:id/manage/:cid', shownPath))) return wrap(<ManagePledge eventId={m.id} cid={m.cid} />)
  if (shownPath.startsWith('/app')) {
    let page
    if (shownPath === '/app') page = <Overview />
    else if (shownPath === '/app/programmes') page = <ProgrammesPage />
    else if (shownPath === '/app/programmes/new') page = <NewProgramme />
    else if ((m = match('/app/programmes/:id', shownPath))) page = <ProgrammeDetail id={m.id} />
    else if (shownPath === '/app/events') page = <EventsPage />
    else if (shownPath === '/app/events/new') page = <NewEvent />
    else if ((m = match('/app/events/:id', shownPath))) page = <EventDetail id={m.id} />
    else if (shownPath === '/app/contributions') page = <ContributionsPage />
    else if (shownPath === '/app/sponsorships') page = <SponsorshipsPage />
    else if (shownPath === '/app/volunteers') page = <VolunteersPage />
    else if (shownPath === '/app/logistics') page = <LogisticsPage />
    else if (shownPath === '/app/settings') page = <SettingsPage />
    else page = <Overview />
    return <AuthGuard requireOrg><AppShell path={path}>{wrap(page)}</AppShell></AuthGuard>
  }
  return <SiteLayout path={path}>{wrap(<NotFoundPage />)}</SiteLayout>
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
  '/explore': {
    title: 'Explore Verified Appeals & Today’s Iftars | IftarLink',
    description:
      'Support verified mosques seeking food and monetary donations, or discover community iftars happening today near you.',
    indexable: true,
  },
  '/guide': {
    title: 'User Guide & Walkthrough | IftarLink',
    description:
      'Step-by-step first-time user guide for mosque organisers and community supporters on IftarLink, with troubleshooting answers and direct help.',
    indexable: true,
  },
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
    <ErrorBoundary resetKey={path}>
      <StoreProvider>
        <ToastProvider>
          <InitialLoader />
          <Suspense fallback={<BrandLoader fullScreen />}>
            <Routes path={path} />
          </Suspense>
        </ToastProvider>
      </StoreProvider>
    </ErrorBoundary>
  )
}
