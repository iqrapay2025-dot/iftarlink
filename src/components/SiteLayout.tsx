import { useEffect, useState, type ReactNode } from 'react'
import { ArrowUpRight, CalendarRange, ChevronDown, ExternalLink, LayoutDashboard, Menu as MenuIcon, ShieldCheck, Users, X } from 'lucide-react'
import { Button, Logo, Reveal, cn, useExit } from './ui'
import { Link, NavLink } from '../lib/router'

export const IMG = { hero: '/img-hero.jpg', serve: '/img-serve.jpg', kitchen: '/img-kitchen.jpg', delivery: '/img-delivery.jpg', committee: '/img-committee.jpg', dates: '/img-dates.jpg' }

export function Photo({ src, alt, className, pos = 'center' }: { src: string; alt: string; className?: string; pos?: string }) {
  return <img src={src} alt={alt} loading="lazy" className={cn('object-cover w-full h-full transition-transform duration-500', className)} style={{ objectPosition: pos }} />
}

const dd = [
  [LayoutDashboard, 'Features', 'Everything a Ramadan committee needs', '/features'],
  [CalendarRange, 'How it works', 'From setup to the last iftar', '/how-it-works'],
  [ExternalLink, 'Sample public event page', 'What contributors see', '/e/e13'],
  [Users, 'Demo workspace', 'Explore with sample data', '/app'],
] as const

export function SiteNav({ path }: { path: string }) {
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
  const top = [['/organisations', 'For organisations'], ['/plans', 'Plans'], ['/trust', 'Trust & privacy'], ['/contact', 'Help']]
  const cls = (a: boolean) => cn('px-3 py-2 rounded-full text-sm font-medium whitespace-nowrap shrink-0', a ? 'text-white bg-white/12' : 'text-white/75 hover:text-white hover:bg-white/8')
  const productActive = path === '/features' || path === '/how-it-works'
  return (
    <>
      {ex.mounted && <div className={cn('lg:hidden fixed inset-0 z-40 bg-pine-950/60 backdrop-blur-sm', ex.closing ? 'anim-fade-out' : 'anim-fade')} onClick={() => setOpen(false)} aria-hidden />}
      <div className={cn('fixed inset-x-0 z-50 px-2 sm:px-6 lg:px-10 pointer-events-none transition-[top] duration-300', scrolled || open ? 'top-2 sm:top-3' : 'top-4 sm:top-9 lg:top-[52px]')}>
        <div className="max-w-[1180px] mx-auto px-2 sm:px-5">
          <header className={cn(
            'pointer-events-auto border transition-[background-color,border-color,box-shadow,border-radius] duration-300',
            open
              ? 'rounded-3xl bg-pine-950/98 backdrop-blur-xl border-white/15 shadow-pop'
              : scrolled
                ? 'rounded-full bg-pine-950/95 backdrop-blur-md border-white/10 shadow-pop'
                : 'rounded-full bg-pine-950/45 backdrop-blur-sm border-white/10 lg:bg-transparent lg:backdrop-blur-none lg:border-transparent',
          )}>
            <div className="h-14 sm:h-16 pl-4 pr-2.5 sm:pl-5 sm:pr-3 flex items-center justify-between gap-2">
              <Link to="/" className="shrink-0 whitespace-nowrap"><Logo dark /></Link>
              <nav className="hidden lg:flex items-center gap-1" aria-label="Main">
                <div className="relative group">
                  <button className={cn('inline-flex items-center gap-1', cls(productActive))}>Product<ChevronDown size={14} className="transition-transform group-hover:rotate-180 group-focus-within:rotate-180" /></button>
                  <div className="absolute left-0 top-full pt-2 opacity-0 translate-y-2 pointer-events-none group-hover:opacity-100 group-hover:translate-y-0 group-hover:pointer-events-auto group-focus-within:opacity-100 group-focus-within:translate-y-0 group-focus-within:pointer-events-auto transition-all duration-200">
                    <div className="w-72 rounded-xl bg-white text-ink shadow-pop p-2">
                      {dd.map(([I, t, d, h]) => (
                        <Link key={t} to={h} className="flex gap-3 p-2.5 rounded-lg hover:bg-ivory-100 group/i">
                          <span className="size-9 rounded-full bg-pine-50 text-pine-700 flex items-center justify-center group-hover/i:bg-gold-400 group-hover/i:text-pine-950"><I size={17} /></span>
                          <span><span className="block text-sm font-bold">{t}</span><span className="block text-xs text-muted">{d}</span></span>
                        </Link>
                      ))}
                    </div>
                  </div>
                </div>
                {top.map(([to, l]) => <NavLink key={to} to={to} path={path} className={cls}>{l}</NavLink>)}
              </nav>
              <div className="hidden lg:flex items-center gap-2 shrink-0">
                <Button to="/signin" size="sm" className="!bg-transparent border border-white/30 text-white hover:!bg-white/10">Sign in</Button>
                <Button to="/signup" variant="gold" size="sm">Get started<ArrowUpRight size={14} /></Button>
              </div>
              <button className="lg:hidden size-10 inline-flex items-center justify-center text-white rounded-full bg-white/10 border border-white/15 hover:bg-white/15 active:scale-95" aria-label={open ? 'Close menu' : 'Open menu'} aria-expanded={open} onClick={() => setOpen(!open)}>
                <span className="block transition-transform duration-300" style={{ transform: open ? 'rotate(90deg)' : 'none' }}>{open ? <X size={20} /> : <MenuIcon size={20} />}</span>
              </button>
            </div>
            <div aria-hidden={!open} className={cn('lg:hidden grid transition-[grid-template-rows,opacity] duration-300 ease-out', open ? 'grid-rows-[1fr] opacity-100 visible' : 'grid-rows-[0fr] opacity-0 invisible pointer-events-none')}>
              <div className="overflow-hidden">
                <div className="border-t border-white/10 px-3 pt-3 pb-4 max-h-[calc(100dvh-6rem)] overflow-y-auto no-scrollbar overscroll-contain text-white">
                  <p className="px-3 pt-1 pb-1.5 text-[11px] font-semibold tracking-widest uppercase text-white/50">Product</p>
                  {dd.map(([I, t, d, h], i) => (
                    <NavLink key={h} to={h} path={path} style={{ transitionDelay: open ? i * 40 + 'ms' : '0ms' }}
                      className={(a) => cn('flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-white/10 active:bg-white/15 transition-all duration-300', a && 'bg-white/10', open ? 'translate-x-0 opacity-100' : '-translate-x-4 opacity-0')}>
                      <span className="size-9 rounded-full bg-white/10 text-gold-400 flex items-center justify-center shrink-0"><I size={17} /></span>
                      <span className="min-w-0"><span className="block text-[15px] font-semibold">{t}</span><span className="block text-xs text-white/60 truncate">{d}</span></span>
                    </NavLink>
                  ))}
                  <p className="px-3 pt-3 pb-1.5 text-[11px] font-semibold tracking-widest uppercase text-white/50">Explore</p>
                  {top.map(([h, l], i) => (
                    <NavLink key={h} to={h} path={path} style={{ transitionDelay: open ? (i + 4) * 40 + 'ms' : '0ms' }}
                      className={(a) => cn('flex items-center justify-between px-3 py-3 rounded-xl text-[15px] font-semibold hover:bg-white/10 active:bg-white/15 transition-all duration-300', a && 'bg-white/10', open ? 'translate-x-0 opacity-100' : '-translate-x-4 opacity-0')}>{l}<ArrowUpRight size={15} className="text-white/40" /></NavLink>
                  ))}
                  <div className="grid grid-cols-2 gap-2.5 pt-4 mt-3 border-t border-white/10">
                    <Button to="/signin" className="w-full !bg-transparent border border-white/30 text-white hover:!bg-white/10">Sign in</Button>
                    <Button to="/signup" variant="gold" className="w-full">Get started</Button>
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
    <footer className="px-4 sm:px-10 lg:px-12 py-10 flex flex-wrap gap-8 justify-between items-start text-sm text-muted border-t border-sand-200">
      <div><Link to="/"><Logo /></Link><p className="mt-3 max-w-xs">Bringing communities together, one meal at a time.</p>
        <p className="mt-4 inline-flex items-center gap-1.5 text-xs"><ShieldCheck size={14} />Free core coordination · Nigeria-first</p></div>
      <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-x-8 sm:gap-x-14 gap-y-6 w-full sm:w-auto">
        {col('Product', [['Features', '/features'], ['How it works', '/how-it-works'], ['For organisations', '/organisations'], ['Plans & sustainability', '/plans']])}
        {col('Trust', [['Trust & privacy', '/trust'], ['Terms & conditions', '/terms'], ['Help & contact', '/contact'], ['Sample event page', '/e/e13']])}
        {col('Account', [['Sign in', '/signin'], ['Register organisation', '/signup'], ['Demo workspace', '/app']])}
      </div>
      <p className="w-full text-xs">Al-Huda Islamic Centre and all names, quantities and amounts shown in this prototype are fictional demonstration data.</p>
    </footer>
  )
}

export function SiteLayout({ path, children }: { path: string; children: ReactNode }) {
  return (
    <div className="bg-ivory-100 min-h-screen p-2 sm:p-6 lg:p-10">
      <SiteNav path={path} />
      <div className="max-w-[1180px] mx-auto rounded-xl overflow-hidden bg-white shadow-pop">{children}<SiteFooter /></div>
    </div>
  )
}

export function PageHero({ eyebrow, title, desc, image, pos, children }: { eyebrow: string; title: string; desc: string; image?: string; pos?: string; children?: ReactNode }) {
  return (
    <section className="relative bg-pine-900 text-white overflow-hidden">
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_80%_100%,rgba(63,200,120,.3),transparent_60%)]" aria-hidden />
      <div className={cn('relative px-4 sm:px-10 lg:px-12 pt-24 sm:pt-32 pb-12 sm:pb-16 grid gap-10 items-center', image && 'md:grid-cols-[1.1fr_0.9fr]')}>
        <div>
          <p className="anim-rise text-[11px] font-semibold tracking-widest uppercase text-mint">{eyebrow}</p>
          <h1 style={{ animationDelay: '100ms' }} className="anim-rise text-[26px] sm:text-5xl font-bold leading-[1.12] tracking-tight text-balance mt-3 text-ivory-50">{title}</h1>
          <p style={{ animationDelay: '200ms' }} className="anim-rise text-sm sm:text-base text-white/80 mt-3.5 sm:mt-4 max-w-xl leading-relaxed">{desc}</p>
          {children && <div style={{ animationDelay: '300ms' }} className="anim-rise mt-7 flex gap-3 flex-wrap">{children}</div>}
        </div>
        {image && <div style={{ animationDelay: '250ms' }} className="anim-rise"><div className="rounded-xl overflow-hidden aspect-[4/3] shadow-[0_0_60px_rgba(134,240,180,.3)] rotate-1 hover:rotate-0 transition-transform duration-500"><Photo src={image} pos={pos} alt="" className="hover:scale-105" /></div></div>}
      </div>
    </section>
  )
}

export function SectionHead({ eyebrow, title, desc, left }: { eyebrow?: string; title: string; desc?: string; left?: boolean }) {
  return (
    <Reveal className={cn(!left && 'text-center max-w-2xl mx-auto')}>
      {eyebrow && <p className="text-[11px] font-semibold tracking-widest uppercase text-muted mb-2">{eyebrow}</p>}
      <h2 className="text-[22px] sm:text-3xl md:text-[40px] font-bold leading-[1.18] tracking-tight text-ink text-balance">{title}</h2>
      {desc && <p className="text-sm sm:text-base text-muted mt-2.5 sm:mt-3 leading-relaxed text-balance">{desc}</p>}
    </Reveal>
  )
}

export function CtaBand({ title = 'Ready for this Ramadan?', desc = 'Set up in a few minutes. Free core coordination for mosques and communities at launch.' }: { title?: string; desc?: string }) {
  return (
    <section className="px-3 sm:px-6 pb-6 pt-4">
      <Reveal><div className="rounded-xl bg-gold-400 p-6 sm:p-8 md:p-12 flex flex-wrap items-center justify-between gap-6">
        <div><h2 className="text-2xl sm:text-3xl font-bold text-pine-950">{title}</h2><p className="text-pine-900/80 mt-2">{desc}</p></div>
        <div className="flex gap-3 flex-wrap"><Button size="lg" to="/signup">Get started free</Button><Button size="lg" variant="secondary" to="/app">View demo</Button></div>
      </div></Reveal>
    </section>
  )
}
