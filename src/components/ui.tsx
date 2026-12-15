import { createPortal } from 'react-dom'
import {
  Children, createContext, isValidElement, useContext, useEffect, useRef, useState,
  type ButtonHTMLAttributes, type ChangeEvent, type InputHTMLAttributes, type KeyboardEvent as ReactKeyboardEvent, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes,
} from 'react'
import { AlertTriangle, Check, CheckCircle2, ChevronDown, Eye, EyeOff, Info, X, XCircle, Inbox } from 'lucide-react'
import { Link } from '../lib/router'

export function useExit(open: boolean, ms = 200) {
  const [mounted, setMounted] = useState(open)
  useEffect(() => {
    if (open) { setMounted(true); return }
    const t = setTimeout(() => setMounted(false), ms)
    return () => clearTimeout(t)
  }, [open, ms])
  return { mounted: open || mounted, closing: !open }
}

/* scroll-triggered reveal: static outer sensor + inner animated wrapper for smooth slide-in & drop-off */
export function Reveal({ children, dir = 'up', delay = 0, once = false, className }: { children: ReactNode; dir?: 'up' | 'left' | 'right' | 'none'; delay?: number; once?: boolean; className?: string }) {
  const ref = useRef<HTMLDivElement>(null)
  const [on, setOn] = useState(() =>
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
      : false,
  )
  useEffect(() => {
    if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      setOn(true)
      return
    }
    const el = ref.current
    if (!el) return
    let fallback: number | undefined
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          setOn(true)
          if (fallback !== undefined) {
            window.clearTimeout(fallback)
            fallback = undefined
          }
          if (once) io.disconnect()
        } else if (!once && e.boundingClientRect.top > 0) {
          setOn(false)
        }
      },
      { threshold: 0.01, rootMargin: '0px 0px -48px 0px' },
    )
    io.observe(el)
    if (once) {
      fallback = window.setTimeout(() => { setOn(true); io.disconnect() }, 900)
    }
    return () => {
      io.disconnect()
      if (fallback !== undefined) window.clearTimeout(fallback)
    }
  }, [once])
  const hidden =
    dir === 'left'
      ? 'opacity-0 -translate-x-8 sm:-translate-x-14 scale-[0.985]'
      : dir === 'right'
        ? 'opacity-0 translate-x-8 sm:translate-x-14 scale-[0.985]'
        : dir === 'up'
          ? 'opacity-0 translate-y-9 sm:translate-y-11 scale-[0.985]'
          : 'opacity-0'
  return (
    <div ref={ref} className={className}>
      <div
        style={{ transitionDelay: on ? Math.min(delay, 240) + 'ms' : '0ms' }}
        className={cn(
          'h-full transition-[transform,opacity] will-change-transform',
          on
            ? 'duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] opacity-100 translate-x-0 translate-y-0 scale-100'
            : cn('duration-400 ease-in', hidden),
        )}
      >
        {children}
      </div>
    </div>
  )
}

export const cn = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ')
export const fmt = (n: number) => n.toLocaleString('en-NG', { maximumFractionDigits: 1 })
export const formatMoney = (n: number, currency = 'NGN', locale = 'en-NG') => {
  try {
    return new Intl.NumberFormat(locale || 'en-NG', { style: 'currency', currency: currency || 'NGN', maximumFractionDigits: 0 }).format(n)
  } catch {
    const sym = currency === 'GBP' ? '£' : currency === 'GHS' ? 'GHS ' : '₦'
    return `${sym}${n.toLocaleString('en-NG')}`
  }
}
export const naira = (n: number) => formatMoney(n)

/* ---------- Logo ---------- */
export function LogoMark({ size = 32, dark = false }: { size?: number; dark?: boolean }) {
  return (
    <img
      src={dark ? '/logo-dark.png' : '/logo-light.png'}
      alt="IftarLink"
      style={{ height: size, width: 'auto' }}
      className="block select-none"
      draggable={false}
    />
  )
}
export function Logo({ dark = false, className }: { dark?: boolean; className?: string }) {
  return (
    <span className="inline-flex items-center">
      <img
        src={dark ? '/logo-dark.png' : '/logo-light.png'}
        alt="IftarLink"
        className={cn('h-8 sm:h-9 w-auto block select-none', className)}
        draggable={false}
      />
    </span>
  )
}

export const SOCIAL_LINKS = {
  instagram: 'https://www.instagram.com/iftarlink/',
  x: 'https://x.com/iftarlink',
} as const

export function InstagramIcon({ size = 16, className }: { size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={cn('shrink-0', className)}
    >
      <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
      <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
      <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
    </svg>
  )
}

export function XIcon({ size = 16, className }: { size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      className={cn('shrink-0', className)}
    >
      <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
    </svg>
  )
}

export function WhatsAppIcon({ size = 16, className }: { size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      className={cn('shrink-0', className)}
    >
      <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2 22l5.25-1.38c1.45.79 3.08 1.21 4.79 1.21 5.46 0 9.91-4.45 9.91-9.91C21.95 6.45 17.5 2 12.04 2Zm5.75 14.08c-.24.68-1.41 1.3-1.95 1.38-.5.07-1.13.1-1.82-.12-.42-.13-.96-.31-1.65-.61-2.9-1.25-4.79-4.18-4.94-4.38-.14-.2-1.18-1.57-1.18-3 0-1.43.75-2.13 1.02-2.42.27-.29.59-.36.79-.36h.57c.18 0 .43-.07.67.51.24.58.82 2.01.89 2.15.07.15.12.32.02.52-.1.2-.15.32-.29.49-.15.17-.31.38-.44.51-.15.15-.3.31-.13.61.17.29.76 1.25 1.63 2.02 1.12 1 2.06 1.31 2.36 1.46.3.15.47.12.64-.07.18-.2.74-.86.94-1.15.2-.29.39-.24.66-.14.27.1 1.73.81 2.03.96.3.15.49.22.56.34.07.12.07.7-.17 1.38Z" />
    </svg>
  )
}

export function BrandLoader({ fullScreen = true, fading = false }: { fullScreen?: boolean; fading?: boolean }) {
  return (
    <div
      role="status"
      aria-label="Loading IftarLink"
      className={cn(
        'flex flex-col items-center justify-center bg-pine-900 text-ivory-100 select-none transition-opacity duration-300',
        fullScreen ? 'fixed inset-0 z-100' : 'w-full min-h-65 rounded-xl',
        fading ? 'opacity-0 pointer-events-none' : 'opacity-100',
      )}
    >
      <div
        className="absolute inset-0 pointer-events-none bg-[radial-gradient(circle_at_50%_45%,rgba(134,240,180,0.16),transparent_60%)]"
        aria-hidden
      />
      <div className="relative flex flex-col items-center">
        <img
          src="/logo-dark.png"
          alt="IftarLink"
          className="h-16 sm:h-20 w-auto block select-none anim-loader-logo"
          draggable={false}
        />
        <div className="mt-6 w-32 h-1 rounded-full bg-white/15 overflow-hidden">
          <div className="h-full w-1/2 rounded-full bg-gold-400 anim-loader-bar" />
        </div>
      </div>
    </div>
  )
}

export function InitialLoader() {
  const [fading, setFading] = useState(false)
  const [done, setDone] = useState(false)
  useEffect(() => {
    const t1 = window.setTimeout(() => setFading(true), 150)
    const t2 = window.setTimeout(() => setDone(true), 320)
    return () => {
      window.clearTimeout(t1)
      window.clearTimeout(t2)
    }
  }, [])
  if (done) return null
  return <BrandLoader fullScreen fading={fading} />
}

/* ---------- Button ---------- */
type BtnProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger' | 'gold'
  size?: 'sm' | 'md' | 'lg'
  to?: string
  loading?: boolean
}
const btnBase =
  'inline-flex items-center justify-center gap-1.5 sm:gap-2 font-semibold rounded-full leading-snug active:scale-[.97] disabled:opacity-50 disabled:pointer-events-none max-w-full sm:whitespace-nowrap text-center [&>svg]:shrink-0'
const variants = {
  primary: 'bg-pine-900 text-white hover:bg-pine-700 hover:shadow-pop hover:-translate-y-px',
  secondary: 'bg-white text-ink border border-sand-300 hover:bg-ivory-50',
  ghost: 'text-pine-800 hover:bg-pine-50',
  danger: 'bg-clay-600 text-white hover:bg-[#962f20]',
  gold: 'bg-gold-400 text-pine-950 hover:bg-[#c2eb43] hover:shadow-pop hover:-translate-y-px',
}
const sizes = {
  sm: 'min-h-8 sm:min-h-9 py-1.5 px-3 sm:px-3.5 text-xs sm:text-[13px]',
  md: 'min-h-9 sm:min-h-10 py-1.5 sm:py-2 px-3.5 sm:px-4 text-[13px] sm:text-sm',
  lg: 'min-h-10 sm:min-h-12 py-2 sm:py-2.5 px-3.5 sm:px-6 text-[13px] sm:text-[15px]',
}
export function Button({ variant = 'primary', size = 'md', to, loading, className, children, ...p }: BtnProps) {
  const cls = cn(btnBase, variants[variant], sizes[size], className)
  if (to) {
    if (p.disabled || loading) {
      return <span aria-disabled="true" className={cn(cls, 'opacity-50 pointer-events-none')}>{children}</span>
    }
    return <Link to={to} onClick={p.onClick as never} className={cls}>{children}</Link>
  }
  return (
    <button className={cls} {...p} disabled={p.disabled || loading}>
      {loading && <span className="size-4 rounded-full border-2 border-current border-t-transparent animate-spin" />}
      {children}
    </button>
  )
}

/* ---------- Badges ---------- */
const tones = {
  neutral: 'bg-ivory-200 text-muted',
  green: 'bg-pine-100 text-pine-800',
  solid: 'bg-pine-800 text-white',
  gold: 'bg-gold-100 text-gold-700',
  red: 'bg-clay-50 text-clay-600',
  blue: 'bg-sky-50 text-sky-700',
}
export type Tone = keyof typeof tones
export function Badge({ tone = 'neutral', children, dot, className }: { tone?: Tone; children: ReactNode; dot?: boolean; className?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-1.5 rounded-full px-2 sm:px-2.5 py-0.5 text-[11px] sm:text-xs font-semibold leading-snug max-w-full whitespace-nowrap shrink-0', tones[tone], className)}>
      {dot && <span className="size-1.5 rounded-full bg-current shrink-0" />}
      {children}
    </span>
  )
}
const statusMap: Record<string, [Tone, string]> = {
  submitted: ['gold', 'Awaiting confirmation'],
  confirmed: ['blue', 'Confirmed'],
  changed: ['gold', 'Commitment changed'],
  withdrawn: ['neutral', 'Withdrawn'],
  cancelled: ['neutral', 'Cancelled'],
  expected: ['gold', 'Expected'],
  partial: ['gold', 'Partially received'],
  received: ['solid', 'Received'],
  missed: ['red', 'Missed'],
  adjusted: ['neutral', 'Adjusted'],
  waitlisted: ['gold', 'Waitlisted'],
  declined: ['neutral', 'Declined'],
  attended: ['solid', 'Attended'],
  unassigned: ['red', 'Not assigned'],
  assigned: ['gold', 'Assigned'],
  collection: ['gold', 'Collection pending'],
  collected: ['blue', 'Collected'],
  transit: ['blue', 'In transit'],
  delivered: ['solid', 'Delivered'],
  pending: ['gold', 'Pending'],
  completed: ['solid', 'Completed'],
  active: ['green', 'Active'],
  draft: ['neutral', 'Draft'],
  published: ['green', 'Published'],
  private: ['neutral', 'Private'],
  invited: ['gold', 'Invite sent'],
  notreceived: ['neutral', 'Not received'],
}
export function StatusBadge({ status, label }: { status: string; label?: string }) {
  const [tone, text] = statusMap[status] ?? ['neutral', status]
  return <Badge tone={tone} dot>{label ?? text}</Badge>
}

/* ---------- Layout bits ---------- */
export function Card({ children, className, pad = true }: { children: ReactNode; className?: string; pad?: boolean }) {
  return <section className={cn('bg-white border border-sand-200 rounded-[14px] shadow-card transition-[transform,box-shadow,border-color] duration-200', pad && 'p-4 sm:p-5', className)}>{children}</section>
}
export function CardHeader({ title, desc, action }: { title: ReactNode; desc?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
      <div className="flex-1 min-w-0">
        <h3 className="text-base sm:text-[17px] font-semibold text-ink">{title}</h3>
        {desc && <p className="text-[13px] sm:text-sm text-muted mt-0.5">{desc}</p>}
      </div>
      {action && <div className="flex flex-wrap items-center gap-2 shrink-0">{action}</div>}
    </div>
  )
}
export function PageHeader({ title, desc, actions, back }: { title: ReactNode; desc?: ReactNode; actions?: ReactNode; back?: { to: string; label: string } }) {
  return (
    <div className="mb-6">
      {back && <Link to={back.to} className="text-sm font-medium text-pine-700 hover:underline">← {back.label}</Link>}
      <div className="flex flex-wrap items-end justify-between gap-4 mt-1">
        <div className="min-w-0">
          <h1 className="text-[22px] sm:text-[28px] lg:text-[32px] leading-tight font-semibold text-pine-950">{title}</h1>
          {desc && <p className="text-sm sm:text-base text-muted mt-1 max-w-2xl">{desc}</p>}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2.5">{actions}</div>}
      </div>
    </div>
  )
}
export function Stat({ label, value, sub, tone }: { label: string; value: ReactNode; sub?: ReactNode; tone?: 'warn' }) {
  return (
    <Card className="p-4!">
      <p className="text-[13px] font-medium text-muted">{label}</p>
      <p className={cn('font-display text-2xl sm:text-3xl font-semibold mt-1 tabular-nums', tone === 'warn' ? 'text-clay-600' : 'text-pine-900')}>{value}</p>
      {sub && <p className="text-[13px] text-muted mt-1">{sub}</p>}
    </Card>
  )
}
export function Avatar({ name, size = 36 }: { name: string; size?: number }) {
  const ini = name.split(' ').filter((w) => /^[A-Za-z]/.test(w)).slice(0, 2).map((w) => w[0]).join('').toUpperCase()
  return (
    <span style={{ width: size, height: size, fontSize: size * 0.36 }} className="rounded-full bg-pine-100 text-pine-800 font-semibold inline-flex items-center justify-center shrink-0">
      {ini}
    </span>
  )
}

/* ---------- Coverage bar: received / pledged / required ---------- */
export function Coverage({ required, pledged, received, height = 8 }: { required: number; pledged: number; received: number; height?: number }) {
  const [m, setM] = useState(false)
  useEffect(() => { const t = requestAnimationFrame(() => setM(true)); return () => cancelAnimationFrame(t) }, [])
  const max = Math.max(required, pledged + 0, 1)
  const rp = Math.min(100, (received / max) * 100)
  const pp = Math.min(100 - rp, (Math.max(pledged - received, 0) / max) * 100)
  return (
    <div
      role="img"
      aria-label={`${received} received, ${Math.max(pledged - received, 0)} pledged but not received, of ${required} required`}
      className="w-full bg-ivory-200 rounded-full overflow-hidden flex relative"
      style={{ height }}
    >
      <div className="bg-pine-700 transition-[width] duration-1000 ease-out" style={{ width: (m ? rp : 0) + '%' }} />
      <div className="bg-gold-400 stripe transition-[width] duration-1000 delay-200 ease-out" style={{ width: (m ? pp : 0) + '%' }} />
      {pledged > required && <span className="absolute inset-y-0 bg-ink/60 w-px" style={{ left: (required / max) * 100 + '%' }} />}
    </div>
  )
}
export function CoverageLegend() {
  return (
    <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
      <span className="inline-flex items-center gap-1.5"><i className="size-2.5 rounded-sm bg-pine-700" />Received</span>
      <span className="inline-flex items-center gap-1.5"><i className="size-2.5 rounded-sm bg-gold-400 stripe" />Pledged, not yet received</span>
      <span className="inline-flex items-center gap-1.5"><i className="size-2.5 rounded-sm bg-ivory-200 border border-sand-300" />Still needed</span>
    </div>
  )
}

/* ---------- Forms ---------- */
export function Field({ label, hint, error, required, hideOptional, children, className }: { label: string; hint?: string; error?: string; required?: boolean; hideOptional?: boolean; children: ReactNode; className?: string }) {
  return (
    <div className={cn('block', className)}>
      <span
        onClick={(e) => {
          const target = e.currentTarget.parentElement?.querySelector<HTMLElement>('input, textarea, button[role="combobox"]')
          target?.focus()
        }}
        className="inline-block text-sm font-semibold text-ink mb-2 cursor-default"
      >
        {label}
        {required ? <span className="text-clay-600"> *</span> : !hideOptional && <span className="text-faint font-normal"> (optional)</span>}
      </span>
      {children}
      {error ? (
        <span className="flex items-center gap-1 text-[13px] text-clay-600 mt-1.5" role="alert"><XCircle size={14} />{error}</span>
      ) : (
        hint && <span className="block text-[13px] text-muted mt-1.5">{hint}</span>
      )}
    </div>
  )
}
const inputCls = 'w-full h-[42px] rounded-[10px] border border-sand-300 bg-white px-3.5 text-sm text-ink shadow-[0_1px_2px_rgb(11_43_35/0.04)] placeholder:text-faint hover:border-pine-500/60 focus:border-pine-700 focus:outline-none focus:ring-3 focus:ring-pine-600/15 aria-[invalid=true]:border-clay-600'
export function Input({ invalid, className, type, ...p }: InputHTMLAttributes<HTMLInputElement> & { invalid?: boolean }) {
  const [show, setShow] = useState(false)
  if (type === 'password') {
    return (
      <div className="relative">
        <input aria-invalid={invalid} type={show ? 'text' : 'password'} className={cn(inputCls, 'pr-10', className)} {...p} />
        <button
          type="button"
          onClick={(e) => {
            e.preventDefault()
            setShow((v) => !v)
          }}
          aria-label={show ? 'Hide password' : 'Show password'}
          className="absolute right-2 top-1/2 -translate-y-1/2 size-8 inline-flex items-center justify-center rounded-md text-muted hover:text-ink hover:bg-ivory-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-pine-600/30"
        >
          {show ? <EyeOff size={16} /> : <Eye size={16} />}
        </button>
      </div>
    )
  }
  return <input aria-invalid={invalid} type={type} className={cn(inputCls, className)} {...p} />
}

type SelectOpt = { value: string; label: string; disabled?: boolean; group?: string }
function textOf(node: ReactNode): string {
  if (typeof node === 'string' || typeof node === 'number') return String(node)
  if (Array.isArray(node)) return node.map(textOf).join('')
  if (isValidElement<{ children?: ReactNode }>(node)) return textOf(node.props.children)
  return ''
}
function extractOptions(children: ReactNode, group?: string): SelectOpt[] {
  const out: SelectOpt[] = []
  Children.forEach(children, (child) => {
    if (!isValidElement<{ value?: string | number; disabled?: boolean; label?: string; children?: ReactNode }>(child)) return
    if (child.type === 'option') {
      const label = textOf(child.props.children)
      const val = child.props.value !== undefined ? String(child.props.value) : label
      out.push({ value: val, label, disabled: !!child.props.disabled, ...(group ? { group } : {}) })
    } else if (child.type === 'optgroup') {
      const nextGroup = String(child.props.label || '')
      out.push(...extractOptions(child.props.children, nextGroup))
    } else if (child.props.children) {
      out.push(...extractOptions(child.props.children, group))
    }
  })
  return out
}

export function Select({
  className,
  children,
  value,
  defaultValue,
  onChange,
  disabled,
  id,
  name,
  'aria-label': ariaLabel,
}: SelectHTMLAttributes<HTMLSelectElement>) {
  const options = extractOptions(children)
  const controlled = value !== undefined
  const [internal, setInternal] = useState(() => (defaultValue !== undefined ? String(defaultValue) : options[0]?.value ?? ''))
  const current = controlled ? String(value) : internal
  const selected = options.find((o) => o.value === current) ?? options[0]
  const [open, setOpen] = useState(false)
  const [activeIdx, setActiveIdx] = useState(0)
  const [pos, setPos] = useState<{ top?: number; bottom?: number; left: number; minWidth: number; maxWidth: number } | null>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const listRef = useRef<HTMLDivElement>(null)

  const place = () => {
    const r = triggerRef.current?.getBoundingClientRect()
    if (!r) return
    const openUp = window.innerHeight - r.bottom < 220 && r.top > 220
    const maxWidth = Math.min(window.innerWidth - 16, Math.max(r.width, 340))
    const left = Math.max(8, Math.min(r.left, window.innerWidth - r.width - 8))
    setPos({
      ...(openUp ? { bottom: Math.max(8, window.innerHeight - r.top + 6) } : { top: Math.min(window.innerHeight - 48, r.bottom + 6) }),
      left,
      minWidth: r.width,
      maxWidth,
    })
  }

  useEffect(() => {
    if (!open) return
    place()
    const idx = Math.max(0, options.findIndex((o) => o.value === current))
    setActiveIdx(idx)
    const onDown = (e: MouseEvent) => {
      const target = e.target as Node
      if (!triggerRef.current?.contains(target) && !listRef.current?.contains(target)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { setOpen(false); triggerRef.current?.focus() }
    }
    const onScroll = (e: Event) => {
      if (listRef.current?.contains(e.target as Node)) return
      setOpen(false)
    }
    const onResize = () => setOpen(false)
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    window.addEventListener('scroll', onScroll, true)
    window.addEventListener('resize', onResize)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
      window.removeEventListener('scroll', onScroll, true)
      window.removeEventListener('resize', onResize)
    }
  }, [open, current])

  const commit = (opt: SelectOpt) => {
    if (opt.disabled) return
    if (!controlled) setInternal(opt.value)
    onChange?.({ target: { value: opt.value }, currentTarget: { value: opt.value } } as ChangeEvent<HTMLSelectElement>)
    setOpen(false)
    triggerRef.current?.focus()
  }

  const onTriggerKeyDown = (e: ReactKeyboardEvent<HTMLButtonElement>) => {
    if (disabled) return
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      if (!open) { setOpen(true); return }
      const step = e.key === 'ArrowDown' ? 1 : -1
      setActiveIdx((i) => {
        for (let k = 1; k <= options.length; k++) {
          const next = (i + step * k + options.length) % options.length
          if (!options[next]?.disabled) return next
        }
        return i
      })
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      if (!open) setOpen(true)
      else if (options[activeIdx]) commit(options[activeIdx])
    }
  }

  const isPlaceholder = !selected?.value && selected?.label?.toLowerCase().startsWith('choose')

  return (
    <>
      {name && <input type="hidden" name={name} value={current} />}
      <button
        ref={triggerRef}
        id={id}
        type="button"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={ariaLabel}
        disabled={disabled}
        onClick={() => !disabled && setOpen((v) => !v)}
        onKeyDown={onTriggerKeyDown}
        className={cn(
          inputCls,
          'flex items-center justify-between gap-2 text-left cursor-pointer disabled:opacity-60 disabled:bg-ivory-50 disabled:cursor-not-allowed',
          open && 'border-pine-700 ring-3 ring-pine-600/15',
          className,
        )}
      >
        <span className={cn('truncate min-w-0 flex-1 leading-none', isPlaceholder && 'text-faint')}>{selected?.label ?? ''}</span>
        <ChevronDown size={16} className={cn('shrink-0 text-muted transition-transform duration-200', open && 'rotate-180 text-pine-700')} />
      </button>
      {open && pos && createPortal(
        <div
          ref={listRef}
          role="listbox"
          style={{ top: pos.top, bottom: pos.bottom, left: pos.left, minWidth: pos.minWidth, maxWidth: pos.maxWidth }}
          className="fixed z-90 max-h-64 overflow-y-auto no-scrollbar bg-white border border-sand-200 rounded-md shadow-pop p-1.5 anim-pop"
        >
          {options.map((opt, idx) => {
            const isSelected = opt.value === current
            const isHighlighted = idx === activeIdx
            const showGroup = Boolean(opt.group && opt.group !== options[idx - 1]?.group)
            return (
              <div key={`${opt.group || 'ungrouped'}-${opt.value}-${idx}`}>
                {showGroup && (
                  <div
                    role="presentation"
                    className={cn(
                      'px-3 pb-1 text-[11px] font-bold uppercase tracking-wider text-muted select-none',
                      idx > 0 ? 'pt-2.5 mt-1 border-t border-sand-200/80' : 'pt-1',
                    )}
                  >
                    {opt.group}
                  </div>
                )}
                <button
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  disabled={opt.disabled}
                  onMouseDown={(e) => e.stopPropagation()}
                  onMouseEnter={() => setActiveIdx(idx)}
                  onClick={() => commit(opt)}
                  className={cn(
                    'w-full flex items-center justify-between gap-2.5 text-left px-3 py-2 rounded-sm text-sm transition-colors',
                    opt.disabled && 'opacity-50 pointer-events-none',
                    isSelected
                      ? 'bg-pine-50 text-pine-900 font-semibold'
                      : isHighlighted
                        ? 'bg-ivory-100 text-ink'
                        : 'text-ink hover:bg-ivory-100',
                  )}
                >
                  <span className="truncate">{opt.label}</span>
                  {isSelected && <Check size={15} className="text-pine-700 shrink-0" />}
                </button>
              </div>
            )
          })}
        </div>,
        document.body,
      )}
    </>
  )
}
export function Textarea({ className, ...p }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea rows={3} className={cn(inputCls, 'h-auto py-2.5 resize-y', className)} {...p} />
}
export function Toggle({ checked, onChange, label, desc }: { checked: boolean; onChange: (v: boolean) => void; label: string; desc?: string }) {
  return (
    <div className="flex items-start justify-between gap-4">
      <div>
        <p className="text-sm font-semibold">{label}</p>
        {desc && <p className="text-[13px] text-muted mt-0.5">{desc}</p>}
      </div>
      <button type="button" role="switch" aria-checked={checked} aria-label={label} onClick={() => onChange(!checked)}
        className={cn('relative shrink-0 w-11 h-6 rounded-full transition-colors', checked ? 'bg-pine-700' : 'bg-sand-300')}>
        <span className={cn('absolute top-0.5 size-5 rounded-full bg-white shadow transition-all', checked ? 'left-5.5' : 'left-0.5')} />
      </button>
    </div>
  )
}
export function Checkbox({ checked, onChange, label, className }: { checked: boolean; onChange: (v: boolean) => void; label: ReactNode; className?: string }) {
  return (
    <label className={cn('flex items-start gap-2 text-[13px] sm:text-sm leading-snug cursor-pointer', className)}>
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="mt-0.5 size-4 shrink-0 accent-[#135a40]" />
      <span>{label}</span>
    </label>
  )
}
export function Segmented<T extends string>({ value, onChange, options }: { value: T; onChange: (v: T) => void; options: { value: T; label: string }[] }) {
  return (
    <div role="radiogroup" className="inline-flex flex-wrap gap-0.5 p-1 bg-ivory-200 rounded-[10px] max-w-full">
      {options.map((o) => (
        <button key={o.value} type="button" role="radio" aria-checked={value === o.value} onClick={() => onChange(o.value)}
          className={cn('px-3 h-8 rounded-[7px] text-[13px] font-semibold transition', value === o.value ? 'bg-white text-pine-900 shadow-card' : 'text-muted hover:text-ink')}>
          {o.label}
        </button>
      ))}
    </div>
  )
}
export function OptionCards<T extends string>({ value, onChange, options }: { value: T; onChange: (v: T) => void; options: { value: T; title: string; desc: string }[] }) {
  return (
    <div className="grid sm:grid-cols-3 gap-3" role="radiogroup">
      {options.map((o) => (
        <button type="button" key={o.value} role="radio" aria-checked={value === o.value} onClick={() => onChange(o.value)}
          className={cn('text-left rounded-md border p-3.5 transition', value === o.value ? 'border-pine-700 bg-pine-50 ring-1 ring-pine-700' : 'border-sand-300 bg-white hover:border-pine-500')}>
          <span className="block text-sm font-semibold">{o.title}</span>
          <span className="block text-[13px] text-muted mt-0.5">{o.desc}</span>
        </button>
      ))}
    </div>
  )
}

/* ---------- Tabs ---------- */
export function Tabs<T extends string>({ value, onChange, tabs }: { value: T; onChange: (v: T) => void; tabs: { value: T; label: string; count?: number }[] }) {
  return (
    <div role="tablist" className="flex sm:inline-flex flex-wrap gap-1 p-1 rounded-md bg-ivory-200/80 border border-sand-200 mb-6 max-w-full">
      {tabs.map((t) => {
        const active = value === t.value
        return (
          <button key={t.value} type="button" role="tab" aria-selected={active} onClick={() => onChange(t.value)}
            className={cn(
              'inline-flex items-center gap-1.5 px-3 sm:px-3.5 py-1.5 sm:py-2 rounded-[9px] text-[13px] sm:text-sm font-semibold whitespace-nowrap transition-all',
              active ? 'bg-white text-pine-950 shadow-card ring-1 ring-sand-200/80' : 'text-muted hover:text-ink hover:bg-white/60',
            )}>
            <span>{t.label}</span>
            {t.count !== undefined && (
              <span className={cn('text-xs rounded-full px-1.5 py-0.5 tabular-nums', active ? 'bg-pine-100 text-pine-800' : 'bg-sand-200/80 text-muted')}>
                {t.count}
              </span>
            )}
          </button>
        )
      })}
    </div>
  )
}

/* ---------- Menu ---------- */
export function Menu({ trigger, items, align = 'right', fullWidth }: { trigger: ReactNode; items: ({ label: string; onClick: () => void; danger?: boolean } | 'sep')[]; align?: 'left' | 'right'; fullWidth?: boolean }) {
  const [open, setOpen] = useState(false)
  const [pos, setPos] = useState<{ top?: number; bottom?: number; left?: number; right?: number } | null>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)

  const place = () => {
    const r = triggerRef.current?.getBoundingClientRect()
    if (!r) return
    const openUp = window.innerHeight - r.bottom < 200 && r.top > 200
    setPos({
      ...(openUp ? { bottom: Math.max(8, window.innerHeight - r.top + 6) } : { top: Math.min(window.innerHeight - 40, r.bottom + 6) }),
      ...(align === 'right' ? { right: Math.max(8, window.innerWidth - r.right) } : { left: Math.max(8, r.left) }),
    })
  }

  useEffect(() => {
    if (!open) return
    place()
    const h = (e: MouseEvent) => {
      const target = e.target as Node
      if (!triggerRef.current?.contains(target) && !menuRef.current?.contains(target)) setOpen(false)
    }
    const k = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    const close = (e: Event) => {
      if (e.type === 'scroll' && menuRef.current?.contains(e.target as Node)) return
      setOpen(false)
    }
    document.addEventListener('mousedown', h)
    document.addEventListener('keydown', k)
    window.addEventListener('scroll', close, true)
    window.addEventListener('resize', close)
    return () => {
      document.removeEventListener('mousedown', h)
      document.removeEventListener('keydown', k)
      window.removeEventListener('scroll', close, true)
      window.removeEventListener('resize', close)
    }
  }, [open, align])

  return (
    <div className={cn('relative', fullWidth ? 'block w-full' : 'inline-block')}>
      <button ref={triggerRef} type="button" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((v) => !v)} className={cn('rounded-md', fullWidth && 'w-full text-left')}>
        {trigger}
      </button>
      {open && pos && createPortal(
        <div ref={menuRef} role="menu" style={pos}
          className="fixed z-80 min-w-48 bg-white border border-sand-200 rounded-md shadow-pop p-1.5 anim-pop origin-top">
          {items.map((it, i) =>
            it === 'sep' ? <hr key={i} className="my-1 border-sand-200" /> : (
              <button key={i} type="button" role="menuitem" onClick={() => { setOpen(false); it.onClick() }}
                className={cn('w-full text-left px-3 py-2 rounded-sm text-sm hover:bg-ivory-100', it.danger ? 'text-clay-600' : 'text-ink')}>
                {it.label}
              </button>
            ),
          )}
        </div>,
        document.body,
      )}
    </div>
  )
}

/* ---------- Modal ---------- */
let lockCount = 0
function useScrollLock(active: boolean) {
  useEffect(() => {
    if (!active) return
    lockCount++
    document.documentElement.style.overflow = 'hidden'
    return () => { lockCount--; if (lockCount <= 0) { lockCount = 0; document.documentElement.style.overflow = '' } }
  }, [active])
}

export function Modal({ open, onClose, title, desc, children, footer, wide, side }: { open: boolean; onClose: () => void; title: string; desc?: string; children: ReactNode; footer?: ReactNode; wide?: boolean; side?: boolean }) {
  const { mounted, closing: parentClosing } = useExit(open)
  const [leaving, setLeaving] = useState(false)
  const closing = parentClosing || leaving
  useEffect(() => { if (!open) setLeaving(false) }, [open])
  const requestClose = () => { if (leaving) return; setLeaving(true); setTimeout(onClose, 190) }
  useScrollLock(mounted)
  useEffect(() => {
    if (!open) return
    const k = (e: KeyboardEvent) => e.key === 'Escape' && requestClose()
    document.addEventListener('keydown', k)
    return () => document.removeEventListener('keydown', k)
  }, [open, leaving])
  if (!mounted) return null
  return createPortal(
    <div className={cn('fixed inset-0 z-70 flex', side ? 'justify-end' : 'items-end sm:items-center justify-center sm:p-4')}>
      <div className={cn('absolute inset-0 bg-pine-950/50 backdrop-blur-[2px]', closing ? 'anim-fade-out' : 'anim-fade')} onClick={requestClose} />
      <div role="dialog" aria-modal="true" aria-label={title}
        className={cn('relative bg-white w-full flex flex-col shadow-pop',
          side ? cn('h-full sm:max-w-xl', closing ? 'anim-drawer-out' : 'anim-drawer-in') : cn('max-h-[92dvh] rounded-t-[20px] sm:rounded-[20px]', wide ? 'sm:max-w-2xl' : 'sm:max-w-lg', closing ? 'anim-sheet-out' : 'anim-sheet-in'))}>
        <div className={cn('flex items-start justify-between gap-4 px-4 sm:px-6 py-3.5 sm:py-4 border-b border-sand-200/80 bg-ivory-50/70', !side && 'rounded-t-[20px]')}>
          <div>
            <h2 className="text-lg sm:text-xl font-bold text-pine-950">{title}</h2>
            {desc && <p className="text-sm text-muted mt-1">{desc}</p>}
          </div>
          <button type="button" onClick={requestClose} aria-label="Close" className="size-9 inline-flex items-center justify-center -mr-1.5 mt-0.5 rounded-full text-muted hover:bg-ivory-200 hover:rotate-90 shrink-0"><X size={20} /></button>
        </div>
        <div className="px-4 sm:px-6 py-4 sm:py-5 overflow-y-auto no-scrollbar space-y-5 flex-1">{children}</div>
        {footer && <div className={cn('px-4 sm:px-6 pt-4 pb-safe border-t border-sand-200/80 bg-ivory-50/50 flex flex-wrap items-center justify-end gap-3', !side && 'sm:rounded-b-[20px]')}>{footer}</div>}
      </div>
    </div>,
    document.body,
  )
}
export function ConfirmDialog({ open, onClose, onConfirm, title, children, confirmLabel, danger = true }: { open: boolean; onClose: () => void; onConfirm: () => void; title: string; children: ReactNode; confirmLabel: string; danger?: boolean }) {
  return (
    <Modal open={open} onClose={onClose} title={title}
      footer={<><Button variant="secondary" onClick={onClose}>Keep as is</Button><Button variant={danger ? 'danger' : 'primary'} onClick={() => { onConfirm(); onClose() }}>{confirmLabel}</Button></>}>
      <div className="flex gap-3 text-sm text-muted leading-relaxed">
        <AlertTriangle className={cn('shrink-0', danger ? 'text-clay-600' : 'text-gold-500')} size={20} />
        <div>{children}</div>
      </div>
    </Modal>
  )
}

/* ---------- Alerts, empty, skeleton ---------- */
export function Alert({ tone = 'info', title, children, action }: { tone?: 'info' | 'warn' | 'error' | 'success'; title?: string; children?: ReactNode; action?: ReactNode }) {
  const m = {
    info: ['bg-sky-50 text-sky-700 border-sky-700/20', Info],
    warn: ['bg-gold-50 text-gold-700 border-gold-400/40', AlertTriangle],
    error: ['bg-clay-50 text-clay-600 border-clay-600/20', XCircle],
    success: ['bg-pine-50 text-pine-800 border-pine-600/20', CheckCircle2],
  }[tone] as [string, typeof Info]
  const Ic = m[1]
  return (
    <div
      className={cn('flex flex-col md:flex-row md:items-center gap-3 rounded-md border p-3.5 sm:p-4 text-sm', m[0])}
      role={tone === 'error' ? 'alert' : undefined}
    >
      <div className="flex items-start gap-2.5 flex-1 min-w-0">
        <Ic size={18} className="shrink-0 mt-0.5" />
        <div className="flex-1 min-w-0">
          {title && <p className="font-semibold leading-snug">{title}</p>}
          {children && <div className={cn(title && 'mt-1', 'opacity-90 leading-relaxed')}>{children}</div>}
        </div>
      </div>
      {action && <div className="flex flex-wrap items-center gap-2 shrink-0 pl-7 md:pl-0">{action}</div>}
    </div>
  )
}
export function EmptyState({ title, desc, action, icon }: { title: string; desc: string; action?: ReactNode; icon?: ReactNode }) {
  return (
    <div className="text-center py-12 px-6">
      <div className="mx-auto size-12 rounded-full bg-pine-50 text-pine-700 flex items-center justify-center mb-4">{icon ?? <Inbox size={22} />}</div>
      <h3 className="text-lg font-semibold">{title}</h3>
      <p className="text-sm text-muted mt-1 max-w-sm mx-auto">{desc}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  )
}
export function Skeleton({ className }: { className?: string }) {
  return <div className={cn('skeleton h-4', className)} />
}
export function useLoading(ms = 500) {
  const [l, setL] = useState(true)
  useEffect(() => { const t = setTimeout(() => setL(false), ms); return () => clearTimeout(t) }, [ms])
  return l
}

/* ---------- Toast ---------- */
const gToast = globalThis as { __IFTARLINK_TOAST_CTX__?: ReturnType<typeof createContext<(m: string, tone?: 'success' | 'error') => void>> }
const ToastCtx = (gToast.__IFTARLINK_TOAST_CTX__ ??= createContext<(m: string, tone?: 'success' | 'error') => void>(() => {}))
export const useToast = () => useContext(ToastCtx)
export function ToastProvider({ children }: { children: ReactNode }) {
  const [t, setT] = useState<{ id: number; m: string; tone: string }[]>([])
  const push = (m: string, tone: 'success' | 'error' = 'success') => {
    const id = Date.now() + Math.random()
    setT((x) => [...x, { id, m, tone }])
    setTimeout(() => setT((x) => x.filter((i) => i.id !== id)), 4000)
  }
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="fixed z-80 bottom-24 lg:bottom-6 left-1/2 -translate-x-1/2 flex flex-col gap-2 w-[min(92vw,420px)]" aria-live="polite">
        {t.map((i) => (
          <div key={i.id} className={cn('anim-toast flex items-center gap-2.5 rounded-lg px-4 py-3 text-sm font-medium shadow-pop text-white', i.tone === 'error' ? 'bg-clay-600' : 'bg-pine-900')}>
            {i.tone === 'error' ? <XCircle size={18} /> : <CheckCircle2 size={18} className="text-gold-400" />}
            {i.m}
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  )
}

/* ---------- Table wrapper ---------- */
export function Table({ head, children, className }: { head: string[]; children: ReactNode; className?: string }) {
  return (
    <div className={cn('overflow-x-auto no-scrollbar max-w-full', className)}>
      <table className="w-full text-sm">
        <thead>
          <tr className="text-left text-xs uppercase tracking-wide text-muted border-b border-sand-200">
            {head.map((h, i) => <th key={i} className="font-semibold px-3 py-2.5 whitespace-nowrap first:pl-5 last:pr-5">{h}</th>)}
          </tr>
        </thead>
        <tbody className="divide-y divide-sand-200 [&_tr]:transition-colors [&_tr:hover]:bg-ivory-50 [&_td]:px-3 [&_td]:py-3 [&_td:first-child]:pl-5 [&_td:last-child]:pr-5 [&_td]:align-middle">{children}</tbody>
      </table>
    </div>
  )
}
export function SearchInput({ value, onChange, placeholder, className }: { value: string; onChange: (v: string) => void; placeholder: string; className?: string }) {
  return <Input type="search" value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} aria-label={placeholder} className={cn('w-full sm:w-64', className)} />
}
