import { useEffect, useState, type ReactNode } from 'react'
import { ArrowUpRight, BookOpen, CalendarRange, LayoutDashboard, Menu as MenuIcon, ShieldCheck, Users, X } from 'lucide-react'
import { Button, InstagramIcon, Logo, Reveal, SOCIAL_LINKS, XIcon, cn, useExit } from './ui'
import { Link, NavLink } from '../lib/router'
import { useOptionalStore } from '../lib/store'

const mobileQuickLinks = [
  [BookOpen, 'User guide', 'Step-by-step walkthrough for first-time users', '/guide'],
  [LayoutDashboard, 'Features', 'Everything a Ramadan committee needs', '/features'],
  [CalendarRange, 'How it works', 'From setup to the last iftar', '/how-it-works'],
  [Users, 'For organisations', 'Roles and permissions for your committee', '/organisations'],
] as const

export function SiteNav({ path }: { path: string }) {
  const currentUser = useOptionalStore()?.currentUser ?? null
  const [open, setOpen] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  const ex = useExit(open, 220)
  useEffect(() => { setOpen(false) }, [path])
  useEffect(() => {
    document.documentElement.style.overflow = open ? 'hidden' : ''
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    const rs = () => window.innerWidth >= 1024 && setOpen(false)
    document.addEventListener('keydown', esc); window.addEventListener('resize', rs)
    return () => { document.documentElement.style.overflow = ''; document.removeEventListener('keydown', esc); window.removeEventListener('resize', rs) }
  }, [open])
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 12)
    on(); window.addEventListener('scroll', on, { passive: true })
    return () => window.removeEventListener('scroll', on)
  }, [])
  const top = [
    ['/explore', 'Explore iftars'],
    ['/guide', 'Guide'],
    ['/features', 'Features'],
    ['/how-it-works', 'How it works'],
    ['/plans', 'Plans'],
    ['/trust', 'Trust & privacy'],
    ['/contact', 'Help'],
  ]
  const cls = (a: boolean) => cn('px-3 py-2 rounded-full text-sm font-medium whitespace-nowrap shrink-0', a ? 'text-white bg-white/12' : 'text-white/75 hover:text-white hover:bg-white/8')
  return (
    <>
      {ex.mounted && <div className={cn('lg:hidden fixed inset-0 z-40 bg-pine-950/60 backdrop-blur-sm', ex.closing ? 'anim-fade-out' : 'anim-fade')} onClick={() => setOpen(false)} aria-hidden />}
      <div className={cn('fixed inset-x-0 z-50 px-2.5 sm:px-6 lg:px-10 pointer-events-none transition-[top] duration-300', scrolled || open ? 'top-2 sm:top-3' : 'top-3 sm:top-8 lg:top-12')}>
        <div className="max-w-295 mx-auto px-0 sm:px-5">
          <header className={cn(
            'pointer-events-auto border transition-[background-color,border-color,box-shadow,border-radius] duration-300',
            open
              ? 'rounded-3xl bg-pine-950/98 backdrop-blur-xl border-white/15 shadow-pop'
              : scrolled
                ? 'rounded-full bg-pine-950/95 backdrop-blur-md border-white/10 shadow-pop'
                : 'rounded-full bg-pine-950/45 backdrop-blur-sm border-white/10 lg:bg-transparent lg:backdrop-blur-none lg:border-transparent',
          )}>
            <div className="h-13 sm:h-16 pl-3.5 pr-2 sm:pl-5 sm:pr-3 flex items-center justify-between gap-2">
              <Link to="/" className="shrink-0 whitespace-nowrap"><Logo dark className="h-7 sm:h-9" /></Link>
              <nav className="hidden lg:flex items-center gap-1" aria-label="Main">
                {top.map(([to, l]) => <NavLink key={to} to={to} path={path} className={cls}>{l}</NavLink>)}
              </nav>
              <div className="hidden lg:flex items-center gap-2 shrink-0">
                {currentUser ? (
                  <Button to="/app" variant="gold" size="sm">Open workspace<ArrowUpRight size={14} /></Button>
                ) : (
                  <>
                    <Button to="/signin" size="sm" className="bg-transparent! border border-white/30 text-white hover:bg-white/10!">Sign in</Button>
                    <Button to="/signup" variant="gold" size="sm">Get started<ArrowUpRight size={14} /></Button>
                  </>
                )}
              </div>
              <button className="lg:hidden size-10 inline-flex items-center justify-center text-white rounded-full bg-white/10 border border-white/15 hover:bg-white/15 active:scale-95" aria-label={open ? 'Close menu' : 'Open menu'} aria-expanded={open} onClick={() => setOpen(!open)}>
                <span className="block transition-transform duration-300" style={{ transform: open ? 'rotate(90deg)' : 'none' }}>{open ? <X size={20} /> : <MenuIcon size={20} />}</span>
              </button>
            </div>
            <div aria-hidden={!open} className={cn('lg:hidden grid transition-[grid-template-rows,opacity] duration-300 ease-out', open ? 'grid-rows-[1fr] opacity-100 visible' : 'grid-rows-[0fr] opacity-0 invisible pointer-events-none')}>
              <div className="overflow-hidden">
                <div className="border-t border-white/10 px-3 pt-3 pb-4 max-h-[calc(100dvh-6rem)] overflow-y-auto no-scrollbar overscroll-contain text-white">
                  <p className="px-3 pt-1 pb-1.5 text-[11px] font-semibold tracking-widest uppercase text-white/50">Guide</p>
                  {mobileQuickLinks.map(([I, t, d, h], i) => (
                    <NavLink key={h} to={h} path={path} style={{ transitionDelay: open ? i * 40 + 'ms' : '0ms' }}
                      className={(a) => cn('flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-white/10 active:bg-white/15 transition-all duration-300', a && 'bg-white/10', open ? 'translate-x-0 opacity-100' : '-translate-x-4 opacity-0')}>
                      <span className="size-9 rounded-full bg-white/10 text-gold-400 flex items-center justify-center shrink-0"><I size={17} /></span>
                      <span className="min-w-0"><span className="block text-[15px] font-semibold">{t}</span><span className="block text-xs text-white/60 truncate">{d}</span></span>
                    </NavLink>
                  ))}
                  <p className="px-3 pt-3 pb-1.5 text-[11px] font-semibold tracking-widest uppercase text-white/50">More</p>
                  {[['/explore', 'Explore iftars'], ['/plans', 'Plans'], ['/trust', 'Trust & privacy'], ['/contact', 'Help']].map(([h, l], i) => (
                    <NavLink key={h} to={h} path={path} style={{ transitionDelay: open ? (i + 3) * 40 + 'ms' : '0ms' }}
                      className={(a) => cn('flex items-center justify-between px-3 py-3 rounded-xl text-[15px] font-semibold hover:bg-white/10 active:bg-white/15 transition-all duration-300', a && 'bg-white/10', open ? 'translate-x-0 opacity-100' : '-translate-x-4 opacity-0')}>{l}<ArrowUpRight size={15} className="text-white/40" /></NavLink>
                  ))}
                  <div className="pt-4 mt-3 border-t border-white/10 space-y-3">
                    {currentUser ? (
                      <Button to="/app" variant="gold" className="w-full">Open workspace <ArrowUpRight size={15} /></Button>
                    ) : (
                      <div className="grid grid-cols-2 gap-2.5">
                        <Button to="/signin" className="w-full bg-transparent! border border-white/30 text-white hover:bg-white/10!">Sign in</Button>
                        <Button to="/signup" variant="gold" className="w-full">Get started</Button>
                      </div>
                    )}
                    <div className="flex items-center justify-between px-1 pt-1 text-xs text-white/70">
                      <span>Follow IftarLink</span>
                      <div className="flex items-center gap-2">
                        <a
                          href={SOCIAL_LINKS.instagram}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label="Follow IftarLink on Instagram"
                          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full bg-white/10 text-white hover:bg-white/20 transition-colors"
                        >
                          <InstagramIcon size={14} />
                          <span>Instagram</span>
                        </a>
                        <a
                          href={SOCIAL_LINKS.x}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label="Follow IftarLink on X"
                          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full bg-white/10 text-white hover:bg-white/20 transition-colors"
                        >
                          <XIcon size={13} />
                          <span>X</span>
                        </a>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </header>
        </div>
      </div>
    </>
  )
}

export function SiteFooter() {
  const col = (title: string, links: [string, string][]) => (
    <div className="space-y-2"><p className="font-bold text-ink">{title}</p>{links.map(([l, to]) => <Link key={l} to={to} className="block hover:text-ink hover:underline">{l}</Link>)}</div>
  )
  return (
    <footer className="px-4 sm:px-10 lg:px-12 py-8 sm:py-10 flex flex-wrap gap-8 justify-between items-start text-[13px] sm:text-sm text-muted border-t border-sand-200">
      <div><Link to="/"><Logo /></Link><p className="mt-3 max-w-xs">Bringing communities together, one meal at a time.</p>
        <p className="mt-4 inline-flex items-center gap-1.5 text-xs"><ShieldCheck size={14} />Free for mosques · Direct to your bank</p>
        <div className="mt-4 flex items-center gap-2.5">
          <a
            href={SOCIAL_LINKS.instagram}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="IftarLink on Instagram"
            title="Follow @iftarlink on Instagram"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-sand-200 bg-ivory-50 text-xs font-semibold text-ink hover:bg-gold-100 hover:border-pine-200 transition-colors"
          >
            <InstagramIcon size={14} className="text-pine-800" />
            <span>Instagram</span>
          </a>
          <a
            href={SOCIAL_LINKS.x}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="IftarLink on X"
            title="Follow @iftarlink on X"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-sand-200 bg-ivory-50 text-xs font-semibold text-ink hover:bg-gold-100 hover:border-pine-200 transition-colors"
          >
            <XIcon size={13} className="text-pine-800" />
            <span>X</span>
          </a>
        </div>
      </div>
      <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-x-8 sm:gap-x-14 gap-y-6 w-full sm:w-auto">
        {col('Product', [['Explore iftars', '/explore'], ['User guide', '/guide'], ['Features', '/features'], ['How it works', '/how-it-works'], ['Plans', '/plans']])}
        {col('Trust', [['Trust & privacy', '/trust'], ['Terms & conditions', '/terms'], ['Help & contact', '/contact']])}
        {col('Account', [['Sign in', '/signin'], ['Register organisation', '/signup'], ['Workspace', '/app']])}
      </div>
    </footer>
  )
}

export function SiteLayout({ path, children }: { path: string; children: ReactNode }) {
  return (
    <div className="bg-ivory-100 min-h-screen p-0 sm:p-5 lg:p-8">
      <SiteNav path={path} />
      <div className="max-w-295 mx-auto sm:rounded-xl overflow-hidden bg-white sm:shadow-pop"><main id="main">{children}</main><SiteFooter /></div>
    </div>
  )
}

export function PageHero({
  eyebrow,
  title,
  desc,
  image,
  children,
}: {
  eyebrow: string
  title: string
  desc: string
  image?: { src: string; alt: string }
  children?: ReactNode
}) {
  return (
    <section className="relative bg-pine-900 text-white overflow-hidden">
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_80%_100%,rgba(63,200,120,.3),transparent_60%)]" aria-hidden />
      <div className="relative px-4 sm:px-10 lg:px-12 pt-22 sm:pt-32 pb-10 sm:pb-16">
        <div className={cn(image ? 'grid lg:grid-cols-[1.15fr_0.85fr] gap-6 lg:gap-10 items-center' : 'max-w-3xl')}>
          <div>
            <p className="anim-rise text-[11px] font-semibold tracking-widest uppercase text-mint">{eyebrow}</p>
            <h1 style={{ animationDelay: '100ms' }} className="anim-rise text-[24px] sm:text-4xl lg:text-5xl font-bold leading-[1.14] tracking-tight text-balance mt-2.5 sm:mt-3 text-ivory-50">{title}</h1>
            <p style={{ animationDelay: '200ms' }} className="anim-rise text-sm sm:text-base text-white/80 mt-3 sm:mt-4 max-w-2xl leading-relaxed">{desc}</p>
            {children && <div style={{ animationDelay: '300ms' }} className="anim-rise mt-5 sm:mt-7 flex gap-2.5 sm:gap-3 flex-wrap">{children}</div>}
          </div>
          {image && (
            <div style={{ animationDelay: '240ms' }} className="anim-rise">
              <div className="rounded-2xl overflow-hidden border border-white/15 bg-pine-950/50 shadow-pop aspect-video">
                <img src={image.src} alt={image.alt} className="w-full h-full object-cover block" />
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  )
}

export function SectionHead({ eyebrow, title, desc, left }: { eyebrow?: string; title: string; desc?: string; left?: boolean }) {
  return (
    <Reveal className={cn(!left && 'text-center max-w-2xl mx-auto')}>
      {eyebrow && <p className="text-[11px] font-semibold tracking-widest uppercase text-muted mb-2">{eyebrow}</p>}
      <h2 className="text-[20px] sm:text-3xl md:text-[38px] font-bold leading-[1.2] tracking-tight text-ink text-balance">{title}</h2>
      {desc && <p className="text-sm sm:text-base text-muted mt-2.5 sm:mt-3 leading-relaxed text-balance">{desc}</p>}
    </Reveal>
  )
}

export function CtaBand({ title = 'Ready for this Ramadan?', desc = 'Set up in a few minutes. Free for mosques and Muslim communities.' }: { title?: string; desc?: string }) {
  return (
    <section className="px-3 sm:px-6 pb-6 pt-4">
      <Reveal><div className="rounded-xl bg-gold-400 p-5 sm:p-8 md:p-12 flex flex-wrap items-center justify-between gap-4 sm:gap-6">
        <div><h2 className="text-xl sm:text-3xl font-bold text-pine-950">{title}</h2><p className="text-sm sm:text-base text-pine-900/80 mt-1.5 sm:mt-2">{desc}</p></div>
        <div className="flex gap-2.5 sm:gap-3 flex-wrap"><Button size="lg" to="/signup">Get started free</Button><Button size="lg" variant="secondary" to="/signin">Sign in</Button></div>
      </div></Reveal>
    </section>
  )
}
