import { useEffect, useState, type AnchorHTMLAttributes, type MouseEvent, type ReactNode } from 'react'

/* History-API router: clean paths (/features, /app/events/e13), no reloads, back/forward aware. */
const norm = (p: string) => (p.length > 1 ? p.replace(/\/+$/, '') : p) || '/'
export const currentPath = () => norm(window.location.pathname)

// Convert legacy "#/route" URLs to clean paths on first load
if (typeof window !== 'undefined' && window.location.hash.startsWith('#/')) {
  window.history.replaceState({}, '', norm(window.location.hash.slice(1)))
}

export function usePath() {
  const [path, setPath] = useState(currentPath)
  useEffect(() => {
    const on = () => setPath(currentPath())
    window.addEventListener('popstate', on)
    window.addEventListener('routechange', on)
    return () => { window.removeEventListener('popstate', on); window.removeEventListener('routechange', on) }
  }, [])
  return path
}

export function navigate(to: string, opts: { replace?: boolean } = {}) {
  const [pathPart, hash] = to.split('#')
  if (norm(pathPart || currentPath()) === currentPath() && !opts.replace) {
    if (hash) document.getElementById(hash)?.scrollIntoView({ behavior: 'smooth' }); else window.scrollTo({ top: 0, behavior: 'smooth' })
    return
  }
  window.history[opts.replace ? 'replaceState' : 'pushState']({}, '', to)
  window.dispatchEvent(new Event('routechange'))
  if (hash) setTimeout(() => document.getElementById(hash)?.scrollIntoView(), 50); else window.scrollTo(0, 0)
}

export function match(pattern: string, path: string): Record<string, string> | null {
  const a = pattern.split('/').filter(Boolean)
  const b = path.split('/').filter(Boolean)
  if (a.length !== b.length) return null
  const params: Record<string, string> = {}
  for (let i = 0; i < a.length; i++) {
    if (a[i].startsWith(':')) params[a[i].slice(1)] = decodeURIComponent(b[i])
    else if (a[i] !== b[i]) return null
  }
  return params
}

export function Link({ to, onClick, ...rest }: { to: string } & AnchorHTMLAttributes<HTMLAnchorElement>) {
  const handle = (e: MouseEvent<HTMLAnchorElement>) => {
    onClick?.(e)
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || rest.target === '_blank') return
    e.preventDefault()
    navigate(to)
  }
  return <a href={to} onClick={handle} {...rest} />
}

/* Link that knows whether it is the current page (exact or by prefix). */
export function NavLink({ to, path, end, className, children, ...rest }: { to: string; path: string; end?: boolean; className: (active: boolean) => string; children: ReactNode } & Omit<AnchorHTMLAttributes<HTMLAnchorElement>, 'className'>) {
  const active = end ? path === to : path === to || path.startsWith(to + '/')
  return <Link to={to} aria-current={active ? 'page' : undefined} className={className(active)} {...rest}>{children}</Link>
}

export function useTitle(title: string) {
  useEffect(() => { document.title = title }, [title])
}
