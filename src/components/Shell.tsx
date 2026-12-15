import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { LayoutDashboard, CalendarRange, CalendarDays, HandCoins, Repeat, Users, Truck, Settings, Menu as MenuIcon, X, ChevronsUpDown, LogOut, ExternalLink, Bell, ShieldCheck, Check } from 'lucide-react'
import { Link, match, navigate } from '../lib/router'
import { syncApi } from '../lib/api'
import { disablePushNotifications } from '../lib/push'
import { isSupabaseEnabled, sbSignOut } from '../lib/supabase'
import { Avatar, cn, Logo, Menu, useExit } from './ui'
import { useStore } from '../lib/store'

type NavItem = { to: string; label: string; short?: string; icon: typeof LayoutDashboard; exact?: boolean }

export const NAV: NavItem[] = [
  { to: '/app', label: 'Overview', icon: LayoutDashboard, exact: true },
  { to: '/app/programmes', label: 'Programmes', icon: CalendarRange },
  { to: '/app/events', label: 'Events', icon: CalendarDays },
  { to: '/app/contributions', label: 'Contributions', short: 'Contributions', icon: HandCoins },
  { to: '/app/sponsorships', label: 'Sponsorships', icon: Repeat },
  { to: '/app/volunteers', label: 'Volunteers', icon: Users },
  { to: '/app/logistics', label: 'Logistics', icon: Truck },
  { to: '/app/settings', label: 'Organisation Settings', short: 'Settings', icon: Settings },
]
const active = (path: string, n: NavItem) => (n.exact ? path === n.to : path.startsWith(n.to))

const SEEN_NOTIF_PREFIX = 'iftarlink_seen_notifs_v1:'

function readSeenIds(key: string): Set<string> {
  if (typeof window === 'undefined') return new Set()
  try {
    const raw = window.localStorage.getItem(key)
    if (!raw) return new Set()
    const arr = JSON.parse(raw)
    return Array.isArray(arr) ? new Set(arr.filter((v): v is string => typeof v === 'string')) : new Set()
  } catch {
    return new Set()
  }
}

function writeSeenIds(key: string, ids: Set<string>) {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(key, JSON.stringify([...ids].slice(-120)))
  } catch {
    // Ignore storage quota or private-mode restrictions
  }
}

export function AppShell({ path, children }: { path: string; children: ReactNode }) {
  const [drawer, setDrawer] = useState(false)
  const { org, orgId, events, programmes, activity, currentUser, setCurrentUser } = useStore()
  const ex = useExit(drawer, 230)
  const [notif, setNotif] = useState(false)
  const seenKey = `${SEEN_NOTIF_PREFIX}${orgId || org.email || 'workspace'}`
  const [seenIds, setSeenIds] = useState<Set<string>>(() => readSeenIds(seenKey))
  const [justOpenedUnread, setJustOpenedUnread] = useState<Set<string>>(() => new Set())

  useEffect(() => {
    setSeenIds(readSeenIds(seenKey))
  }, [seenKey])

  const unreadItems = useMemo(() => activity.filter((a) => !seenIds.has(a.id)), [activity, seenIds])
  const unreadCount = unreadItems.length

  const markAllSeen = () => {
    if (activity.length === 0) return
    const next = new Set(seenIds)
    for (const a of activity) next.add(a.id)
    setSeenIds(next)
    writeSeenIds(seenKey, next)
  }

  const closeNotif = () => {
    setNotif(false)
    setJustOpenedUnread(new Set())
  }

  useEffect(() => {
    if (!notif) return
    const esc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeNotif()
    }
    document.addEventListener('keydown', esc)
    return () => document.removeEventListener('keydown', esc)
  }, [notif])

  useEffect(() => {
    if (notif) closeNotif()
  }, [path])

  const toggleNotif = () => {
    if (notif) {
      closeNotif()
      return
    }
    setJustOpenedUnread(new Set(unreadItems.map((a) => a.id)))
    markAllSeen()
    setNotif(true)
  }
  useEffect(() => {
    if (!drawer) return
    document.documentElement.style.overflow = 'hidden'
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setDrawer(false)
    document.addEventListener('keydown', esc)
    return () => { document.documentElement.style.overflow = ''; document.removeEventListener('keydown', esc) }
  }, [drawer])
  const crumbs = (() => {
    const out: { label: string; to?: string }[] = []
    const sec = NAV.find((n) => !n.exact && path.startsWith(n.to))
    if (!sec) return [{ label: 'Overview' }]
    const m = match(sec.to + '/:id', path)
    out.push({ label: sec.label, to: m ? sec.to : undefined })
    if (m) out.push({ label: m.id === 'new' ? 'New' : sec.to.endsWith('events') ? events.find((e) => e.id === m.id)?.name ?? m.id : programmes.find((p) => p.id === m.id)?.name ?? m.id })
    return out
  })()
  const eventMatch = match('/app/events/:id', path)
  const matchedPublished = eventMatch?.id && eventMatch.id !== 'new' ? events.find((e) => e.id === eventMatch.id && e.status !== 'draft') : undefined
  const previewEventId = matchedPublished?.id ?? events.find((e) => e.status === 'published')?.id ?? ''
  const previewTo = previewEventId ? `/e/${previewEventId}?preview=1` : '/app/events'
  const current = NAV.find((n) => active(path, n))
  const NavList = ({ onPick }: { onPick?: () => void }) => (
    <nav aria-label="Workspace" className="space-y-0.5">
      {NAV.map((n) => {
        const on = active(path, n)
        return (
          <Link key={n.to} to={n.to} onClick={onPick} aria-current={on ? 'page' : undefined}
            className={cn('group/n flex items-center gap-3 h-9 px-3 rounded-full text-sm font-medium transition-all', on ? 'bg-white/12 text-white shadow-[inset_3px_0_0_#d3f564]' : 'text-pine-100/80 hover:bg-white/8 hover:text-white hover:translate-x-0.5')}>
            <n.icon size={18} className={cn('transition-transform group-hover/n:scale-110', on && 'text-gold-400')} />{n.label}
          </Link>
        )
      })}
    </nav>
  )
  const activeProg = programmes.find((p) => p.status === 'active') ?? programmes[0]
  const OrgBlock = () => (
    <Menu
      align="left"
      fullWidth
      items={[
        ...programmes.map((p) => ({
          label: `${p.name}${p.status === 'active' ? ' (active)' : p.status === 'completed' ? ' (archived)' : ''}`,
          onClick: () => { setDrawer(false); navigate(`/app/programmes/${p.id}`) },
        })),
        'sep',
        { label: 'New programme', onClick: () => { setDrawer(false); navigate('/app/programmes/new') } },
        { label: 'Organisation settings', onClick: () => { setDrawer(false); navigate('/app/settings') } },
      ]}
      trigger={
        <div className="px-3 py-2.5 rounded-md bg-white/8 hover:bg-white/12 transition-colors flex items-center gap-2.5 w-full">
          {org.logoUrl ? (
            <img src={org.logoUrl} alt={org.name || 'Organisation logo'} className="size-8 rounded-md object-cover bg-white shrink-0" />
          ) : (
            <span className="size-8 rounded-md bg-gold-400 text-pine-950 font-extrabold flex items-center justify-center shrink-0">{(org.name || '').trim()[0] || currentUser?.name?.trim()[0] || 'I'}</span>
          )}
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-semibold text-white truncate">{org.name || 'Your organisation'}</span>
            <span className="block text-xs text-pine-200 truncate">{activeProg?.name ?? 'Workspace'}</span>
          </span>
          <ChevronsUpDown size={16} className="text-pine-200 shrink-0" />
        </div>
      }
    />
  )
  const userMenu = (
    <Menu items={[
      { label: 'Organisation settings', onClick: () => navigate('/app/settings') },
      { label: 'User guide', onClick: () => navigate('/guide') },
      { label: 'View public site', onClick: () => navigate('/') },
      'sep',
      { label: 'Sign out', onClick: () => { void (async () => { await disablePushNotifications().catch(() => null); await sbSignOut().catch(() => null); setCurrentUser(null); if (!isSupabaseEnabled) void syncApi('/api/auth/signout', 'POST'); navigate('/signin') })() } },
    ]} trigger={<span className="flex items-center gap-2"><Avatar name={currentUser?.name || org.name || 'Organiser'} size={34} /></span>} />
  )
  const notifMenu = (mobile = false) => (
    <div className="relative">
      <button
        type="button"
        aria-label={unreadCount > 0 ? `Notifications (${unreadCount} unread)` : 'Notifications'}
        aria-expanded={notif}
        onClick={toggleNotif}
        className={cn('relative p-2 rounded-full transition-colors', mobile ? 'text-white/85 hover:text-white hover:bg-white/10' : 'hover:bg-ivory-200 text-muted hover:text-ink')}
      >
        <Bell size={18} />
        {unreadCount > 0 && (
          <span data-testid="notif-beacon" className="absolute top-1.5 right-1.5 flex size-2.5" aria-hidden="true">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-gold-400 opacity-80" />
            <span className={cn('relative inline-flex rounded-full size-2.5 bg-gold-400', !mobile && 'ring-1 ring-pine-900/25')} />
          </span>
        )}
      </button>
      {notif && (<>
        <div className="fixed inset-0 z-20" onClick={closeNotif} />
        <div className={cn('absolute right-0 mt-2 z-30 bg-white text-ink border border-sand-200 rounded-md shadow-pop anim-pop origin-top-right overflow-hidden', mobile ? 'w-[min(calc(100vw-2rem),21rem)]' : 'w-80')}>
          <div className="px-4 py-3 border-b border-sand-200 flex items-center justify-between gap-2">
            <p className="font-bold text-sm">Notifications</p>
            {activity.length > 0 && (
              unreadCount > 0 ? (
                <button
                  type="button"
                  onClick={() => { markAllSeen(); setJustOpenedUnread(new Set()) }}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-pine-700 hover:underline"
                >
                  <Check size={13} />Mark seen
                </button>
              ) : (
                <span className="inline-flex items-center gap-1 rounded-full bg-pine-50 border border-pine-200 px-2 py-0.5 text-[11px] font-semibold text-pine-700">
                  <Check size={11} />All seen
                </span>
              )
            )}
          </div>
          {activity.length === 0 ? (
            <p className="px-4 py-5 text-sm text-muted text-center">No recent activity yet.</p>
          ) : (
            <ul className="max-h-80 overflow-y-auto no-scrollbar divide-y divide-sand-200">
              {activity.slice(0, 8).map((a) => {
                const isNew = justOpenedUnread.has(a.id) || !seenIds.has(a.id)
                return (
                  <li key={a.id} className={cn('px-4 py-2.5 text-sm transition-colors hover:bg-ivory-50', isNew && 'bg-gold-50/55')}>
                    <div className="flex items-start justify-between gap-2">
                      <p className="leading-snug min-w-0">{a.text}</p>
                      {isNew ? (
                        <span className="shrink-0 rounded-full bg-gold-100 text-gold-700 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide">New</span>
                      ) : (
                        <span className="shrink-0 inline-flex items-center gap-0.5 text-[11px] text-faint">
                          <Check size={11} />Seen
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-muted mt-0.5">{a.time}</p>
                  </li>
                )
              })}
            </ul>
          )}
          {activity.length > 0 && (
            <div className="px-4 py-2.5 bg-ivory-50/80 border-t border-sand-200 flex items-center justify-between text-xs">
              <span className="text-muted">{activity.length} total recorded</span>
              <Link to="/app/settings?tab=log" onClick={closeNotif} className="font-semibold text-pine-700 hover:underline">
                View full log
              </Link>
            </div>
          )}
        </div></>)}
    </div>
  )
  return (
    <div className="min-h-screen lg:flex">
      {/* desktop sidebar */}
      <aside className="hidden lg:flex flex-col w-64 shrink-0 bg-pine-900 sticky top-3 h-[calc(100vh-1.5rem)] p-3.5 m-3 mr-0 rounded-xl">
        <Link to="/app" className="px-1 py-1.5 mb-3"><Logo dark /></Link>
        <OrgBlock />
        <div className="mt-4 flex-1 overflow-y-auto no-scrollbar"><NavList /></div>
      </aside>

      {/* mobile top bar */}
      <header className="lg:hidden sticky top-0 z-40 bg-pine-900 text-white h-14 px-3 sm:px-4 flex items-center justify-between gap-3">
        <button aria-label="Open menu" onClick={() => setDrawer(true)} className="size-10 inline-flex items-center justify-center rounded-full hover:bg-white/10 -ml-1 shrink-0"><MenuIcon size={20} /></button>
        <span className="font-display font-semibold text-base sm:text-lg truncate min-w-0 flex-1">{current?.label ?? 'IftarLink'}</span>
        <div className="flex items-center gap-1 shrink-0">
          {notifMenu(true)}
          <span className="text-white">{userMenu}</span>
        </div>
      </header>
      {ex.mounted && (
        <div className="lg:hidden fixed inset-0 z-50">
          <div className={cn('absolute inset-0 bg-pine-950/60 backdrop-blur-[2px]', ex.closing ? 'anim-fade-out' : 'anim-fade')} onClick={() => setDrawer(false)} />
          <div className={cn('absolute left-0 top-0 bottom-0 w-72 bg-pine-900 p-4 flex flex-col rounded-r-xl', ex.closing ? 'anim-drawer-l-out' : 'anim-drawer-l-in')}>
            <div className="flex items-center justify-between mb-4"><Logo dark /><button aria-label="Close menu" onClick={() => setDrawer(false)} className="text-white p-1.5 rounded-full hover:bg-white/10"><X size={20} /></button></div>
            <OrgBlock />
            <div className="mt-4 flex-1 overflow-y-auto no-scrollbar"><NavList onPick={() => setDrawer(false)} /></div>
            <div className="pt-3 mt-3 border-t border-white/10 space-y-3">
              <Link to={previewTo} onClick={() => setDrawer(false)} className="flex items-center gap-2.5 px-3 py-2 rounded-full text-sm font-medium text-gold-400 hover:bg-white/8"><ExternalLink size={16} />Preview public page</Link>
            </div>
          </div>
        </div>
      )}

      <div className="flex-1 min-w-0 flex flex-col">
        {/* desktop top bar */}
        <div className="hidden lg:flex items-center justify-between h-16 px-8 sticky top-0 z-40 bg-ivory-100/85 backdrop-blur">
          <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-sm">
            <span className="text-muted">{org.name || 'Workspace'}</span>
            {crumbs.map((c, i) => (
              <span key={i} className="flex items-center gap-2"><span className="text-faint">/</span>
                {c.to ? <Link to={c.to} className="text-muted hover:text-ink hover:underline">{c.label}</Link> : <span className="font-semibold text-ink">{c.label}</span>}</span>
            ))}
          </nav>
          <div className="flex items-center gap-3">
            <Link to={previewTo} className="inline-flex items-center gap-1.5 text-sm font-medium text-pine-700 hover:underline"><ExternalLink size={15} />Preview public page</Link>
            {notifMenu(false)}
            {userMenu}
          </div>
        </div>
        <main className="flex-1 min-w-0 overflow-x-clip px-4 sm:px-6 lg:px-8 py-6 pb-28 lg:pb-12 max-w-7xl w-full mx-auto">{children}</main>
      </div>

      {/* mobile bottom nav */}
      <nav aria-label="Primary" className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur border-t border-sand-200 grid grid-cols-5 pb-safe-sm shadow-[0_-6px_20px_-10px_rgb(11_43_35/0.1)]">
        {[NAV[0], NAV[2], NAV[3], NAV[5]].map((n) => {
          const on = active(path, n)
          return (
            <Link key={n.to} to={n.to} aria-current={on ? 'page' : undefined}
              className={cn('flex flex-col items-center justify-center gap-0.5 py-2 px-0.5 min-w-0 text-[10px] sm:text-[11px] font-semibold', on ? 'text-pine-800' : 'text-muted')}>
              <span className={cn('px-3 py-0.5 rounded-full transition-colors', on && 'bg-pine-100 text-pine-800')}><n.icon size={18} /></span>
              <span className="truncate max-w-full">{n.short ?? n.label}</span>
            </Link>
          )
        })}
        <button onClick={() => setDrawer(true)} className="flex flex-col items-center justify-center gap-0.5 py-2 px-0.5 min-w-0 text-[10px] sm:text-[11px] font-semibold text-muted">
          <span className="px-3 py-0.5 rounded-full"><MenuIcon size={18} /></span>
          <span className="truncate max-w-full">More</span>
        </button>
      </nav>
    </div>
  )
}

export function VerifiedNote() {
  return <span className="inline-flex items-center gap-1 text-xs text-muted"><ShieldCheck size={14} />Verification in review</span>
}
export { LogOut }
