import { useEffect, useMemo, useRef, useState } from 'react'
import { Check, Copy, Download, ImageDown, Share2 } from 'lucide-react'
import { Button, Checkbox, Field, Input, Modal, Segmented, Select, cn, fmt, formatMoney, useToast } from './ui'
import { fmtDate } from '../lib/data'
import { useStore, type Store } from '../lib/store'
import { aggregateItems } from '../pages/Overview'

type FormatKey = 'square' | 'story'
type FoodDisplayMode = 'remaining' | 'progress'

interface FoodRowData {
  key: string
  item: string
  unit: string
  required: number
  pledged: number
  received: number
  stillNeeded: number
}

function drawRoundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  const rad = Math.min(r, w / 2, h / 2)
  ctx.beginPath()
  ctx.moveTo(x + rad, y)
  ctx.arcTo(x + w, y, x + w, y + h, rad)
  ctx.arcTo(x + w, y + h, x, y + h, rad)
  ctx.arcTo(x, y + h, x, y, rad)
  ctx.arcTo(x, y, x + w, y, rad)
  ctx.closePath()
}

function wrapText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean)
  if (!words.length) return []
  const lines: string[] = []
  let current = words[0]
  for (let i = 1; i < words.length; i += 1) {
    const candidate = `${current} ${words[i]}`
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate
    } else {
      lines.push(current)
      current = words[i]
    }
  }
  lines.push(current)
  return lines
}

function truncateText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
  if (ctx.measureText(text).width <= maxWidth) return text
  let trimmed = text
  while (trimmed.length > 1 && ctx.measureText(`${trimmed}…`).width > maxWidth) {
    trimmed = trimmed.slice(0, -1)
  }
  return `${trimmed}…`
}

function buildFoodRows(st: Store, scope: string, progEventsIds: string[]): FoodRowData[] {
  if (scope === 'programme') {
    return aggregateItems(st, progEventsIds)
      .map((row) => ({
        key: `${row.item}|${row.unit}`,
        item: row.item,
        unit: row.unit,
        required: row.required,
        pledged: row.pledged,
        received: row.received,
        stillNeeded: row.still,
      }))
      .sort((a, b) => b.stillNeeded / Math.max(b.required, 1) - a.stillNeeded / Math.max(a.required, 1))
  }
  const evSum = st.eventSummary(scope)
  return evSum.items
    .map(({ r, st: x }) => ({
      key: `${r.item}|${r.unit}`,
      item: r.item,
      unit: r.unit,
      required: r.required,
      pledged: x.pledged,
      received: x.received,
      stillNeeded: x.stillNeeded,
    }))
    .sort((a, b) => b.stillNeeded / Math.max(b.required, 1) - a.stillNeeded / Math.max(a.required, 1))
}

function defaultShareLink(st: Store, scope: string, progEventIds: string[]): string {
  const origin =
    typeof window !== 'undefined' && window.location.protocol === 'https:'
      ? window.location.origin
      : 'https://iftarlink.vercel.app'
  if (scope !== 'programme') return `${origin}/e/${scope}`
  const published = st.events.find((e) => progEventIds.includes(e.id) && e.status === 'published') ?? st.events.find((e) => e.status === 'published')
  return published ? `${origin}/e/${published.id}` : `${origin}/explore`
}

export function UpdateGraphicModal({
  open,
  onClose,
  initialScope = 'programme',
}: {
  open: boolean
  onClose: () => void
  initialScope?: 'programme' | string
}) {
  const st = useStore()
  const toast = useToast()
  const canvasRef = useRef<HTMLCanvasElement | null>(null)

  const prog = st.programmes.find((p) => p.status === 'active') ?? st.programmes[0]
  const progEvents = useMemo(
    () => (prog ? st.events.filter((e) => e.programmeId === prog.id) : st.events),
    [prog, st.events],
  )
  const progEventIds = useMemo(() => progEvents.map((e) => e.id), [progEvents])

  const [scope, setScope] = useState<string>(initialScope)
  const [format, setFormat] = useState<FormatKey>('square')

  // What to include toggles
  const [showFunding, setShowFunding] = useState(true)
  const [showTarget, setShowTarget] = useState(true)
  const [showReceived, setShowReceived] = useState(true)
  const [showPending, setShowPending] = useState(true)
  const [showRemaining, setShowRemaining] = useState(true)

  const [showFood, setShowFood] = useState(true)
  const [foodMode, setFoodMode] = useState<FoodDisplayMode>('remaining')
  const [deselectedFood, setDeselectedFood] = useState<string[]>([])

  const [showVolunteers, setShowVolunteers] = useState(true)
  const [showBank, setShowBank] = useState(true)
  const [showLink, setShowLink] = useState(true)
  const [linkUrl, setLinkUrl] = useState('')
  const [customNote, setCustomNote] = useState('')
  const [copied, setCopied] = useState(false)
  const [exporting, setExporting] = useState(false)

  useEffect(() => {
    if (!open) return
    const nextScope = initialScope || 'programme'
    setScope(nextScope)
    setDeselectedFood([])
    setLinkUrl(defaultShareLink(st, nextScope, progEventIds))
    setCopied(false)
  }, [open, initialScope])

  const handleScopeChange = (nextScope: string) => {
    setScope(nextScope)
    setDeselectedFood([])
    setLinkUrl(defaultShareLink(st, nextScope, progEventIds))
  }

  const selectedEvent = scope === 'programme' ? undefined : st.events.find((e) => e.id === scope)

  const funding = useMemo(() => {
    if (scope === 'programme') {
      return prog
        ? st.programmeFundingSummary(prog.id)
        : { target: 0, tracking: 'pledged_and_received' as const, note: '', received: 0, expected: 0, pledged: 0, stillNeeded: 0, count: 0 }
    }
    return st.eventFundingSummary(scope)
  }, [scope, prog, st])

  const allFoodRows = useMemo(() => buildFoodRows(st, scope, progEventIds), [st, scope, progEventIds])
  const selectedFoodRows = useMemo(() => {
    const base = allFoodRows.filter((r) => !deselectedFood.includes(r.key))
    if (foodMode === 'remaining') {
      const openOnly = base.filter((r) => r.stillNeeded > 0)
      return openOnly.length > 0 ? openOnly : base
    }
    return base
  }, [allFoodRows, deselectedFood, foodMode])

  const volunteers = useMemo(() => {
    if (scope === 'programme') {
      const list = progEvents.filter((e) => e.status !== 'completed').map((e) => st.eventVolunteers(e.id))
      return {
        needed: list.reduce((a, v) => a + v.needed, 0),
        confirmed: list.reduce((a, v) => a + v.confirmed, 0),
      }
    }
    const v = st.eventVolunteers(scope)
    return { needed: v.needed, confirmed: v.confirmed }
  }, [scope, progEvents, st])

  const hasBank = Boolean(st.org.bank?.bank?.trim() && st.org.bank?.number?.trim())

  const toggleFoodKey = (key: string) => {
    setDeselectedFood((prev) => (prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]))
  }

  // Render crisp HD canvas preview whenever options/data change
  useEffect(() => {
    if (!open) return
    const canvas = canvasRef.current
    if (!canvas) return
    const W = 1080
    const H = format === 'story' ? 1920 : 1080
    canvas.width = W
    canvas.height = H
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const font = "'Plus Jakarta Sans', 'Segoe UI', system-ui, sans-serif"
    const isStory = format === 'story'

    // Background
    ctx.fillStyle = '#f5f8ea'
    ctx.fillRect(0, 0, W, H)

    // Header band
    const headerH = isStory ? 310 : 216
    const hGrad = ctx.createLinearGradient(0, 0, W, headerH)
    hGrad.addColorStop(0, '#071d17')
    hGrad.addColorStop(0.65, '#0b2b23')
    hGrad.addColorStop(1, '#145337')
    ctx.fillStyle = hGrad
    ctx.fillRect(0, 0, W, headerH)

    // Lime top accent line
    ctx.fillStyle = '#d3f564'
    ctx.fillRect(0, 0, W, 8)

    const padX = 56
    const innerW = W - padX * 2

    // Top row: Org monogram + Org Name + Verified pill
    ctx.fillStyle = '#d3f564'
    drawRoundRect(ctx, padX, 34, 54, 54, 14)
    ctx.fill()
    ctx.fillStyle = '#0b2b23'
    ctx.font = `800 28px ${font}`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText((st.org.name || 'I')[0].toUpperCase(), padX + 27, 62)

    ctx.textAlign = 'left'
    ctx.textBaseline = 'alphabetic'
    ctx.fillStyle = '#ffffff'
    ctx.font = `700 26px ${font}`
    const orgLabel = truncateText(ctx, st.org.name || 'IftarLink Organisation', st.org.verification === 'verified' ? innerW - 240 : innerW - 80)
    ctx.fillText(orgLabel, padX + 70, 68)

    if (st.org.verification === 'verified') {
      ctx.fillStyle = 'rgba(134, 240, 180, 0.18)'
      drawRoundRect(ctx, W - padX - 156, 40, 156, 38, 19)
      ctx.fill()
      ctx.strokeStyle = '#86f0b4'
      ctx.lineWidth = 2
      ctx.stroke()
      ctx.fillStyle = '#d3f564'
      ctx.font = `800 18px ${font}`
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText('VERIFIED ✓', W - padX - 78, 60)
      ctx.textAlign = 'left'
      ctx.textBaseline = 'alphabetic'
    }

    // Scope Title + Subtitle
    const headlineText = selectedEvent
      ? selectedEvent.name
      : `${prog?.name || 'Ramadan'} — Programme Update`
    ctx.fillStyle = '#d3f564'
    ctx.font = `800 ${isStory ? 44 : 36}px ${font}`
    const titleLines = wrapText(ctx, headlineText, innerW).slice(0, isStory ? 2 : 1)
    let hy = isStory ? 156 : 138
    titleLines.forEach((line) => {
      ctx.fillText(truncateText(ctx, line, innerW), padX, hy)
      hy += isStory ? 52 : 42
    })

    const subText = selectedEvent
      ? `${fmtDate(selectedEvent.date)} · ${selectedEvent.time} · ${selectedEvent.venue}`
      : `${progEvents.length} scheduled ${progEvents.length === 1 ? 'night' : 'nights'} · ${st.org.city}${st.org.country ? `, ${st.org.country}` : ''}`
    ctx.fillStyle = 'rgba(245, 248, 234, 0.85)'
    ctx.font = `600 ${isStory ? 23 : 20}px ${font}`
    ctx.fillText(truncateText(ctx, subText, innerW), padX, headerH - 28)

    // Reserve footer space if public link enabled
    const footerH = showLink && linkUrl.trim() ? (isStory ? 168 : 112) : 62
    const maxBodyY = H - footerH - 18
    let y = headerH + (isStory ? 34 : 22)
    const gap = isStory ? 24 : 16

    // 1. FUNDING CARD
    const statItems: { label: string; value: string; accent: string }[] = []
    if (showFunding) {
      if (showTarget && funding.target > 0) statItems.push({ label: 'TARGET', value: formatMoney(funding.target, st.org.currency, st.org.locale), accent: '#0b2b23' })
      if (showReceived) statItems.push({ label: 'RECEIVED', value: formatMoney(funding.received, st.org.currency, st.org.locale), accent: '#0f5a3c' })
      if (showPending) statItems.push({ label: 'PENDING PLEDGES', value: formatMoney(funding.expected, st.org.currency, st.org.locale), accent: '#5c7a08' })
      if (showRemaining && funding.target > 0) statItems.push({ label: 'REMAINING', value: formatMoney(funding.stillNeeded, st.org.currency, st.org.locale), accent: '#b43b1e' })
    }

    if (showFunding && (funding.target > 0 || statItems.length > 0)) {
      const hasBar = funding.target > 0
      const statRows = statItems.length > 0 ? 1 : 0
      const cardH = (isStory ? 54 : 44) + (hasBar ? (isStory ? 66 : 52) : 0) + (statRows ? (isStory ? 96 : 74) : 0) + 18
      ctx.fillStyle = '#ffffff'
      drawRoundRect(ctx, padX, y, innerW, cardH, 22)
      ctx.fill()
      ctx.strokeStyle = '#d8dfc2'
      ctx.lineWidth = 2
      ctx.stroke()

      let cy = y + (isStory ? 38 : 32)
      ctx.fillStyle = '#0b2b23'
      ctx.font = `800 ${isStory ? 24 : 20}px ${font}`
      ctx.fillText('Monetary Progress', padX + 26, cy)

      if (hasBar) {
        const eff = funding.tracking === 'received_only' ? funding.received : funding.pledged
        const pct = Math.min(Math.round((eff / funding.target) * 100), 100)
        ctx.fillStyle = '#e6f8a6'
        drawRoundRect(ctx, W - padX - 118, cy - 22, 92, 30, 15)
        ctx.fill()
        ctx.fillStyle = '#0b2b23'
        ctx.font = `800 17px ${font}`
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        ctx.fillText(`${pct}%`, W - padX - 72, cy - 7)
        ctx.textAlign = 'left'
        ctx.textBaseline = 'alphabetic'

        const barY = cy + (isStory ? 22 : 16)
        const barW = innerW - 52
        const barH = isStory ? 22 : 16
        ctx.fillStyle = '#e9eed8'
        drawRoundRect(ctx, padX + 26, barY, barW, barH, barH / 2)
        ctx.fill()

        const pledgeFrac = Math.min(funding.pledged / funding.target, 1)
        const recFrac = Math.min(funding.received / funding.target, 1)
        if (funding.tracking !== 'received_only' && pledgeFrac > 0) {
          ctx.fillStyle = '#d3f564'
          drawRoundRect(ctx, padX + 26, barY, Math.max(barH, barW * pledgeFrac), barH, barH / 2)
          ctx.fill()
        }
        if (recFrac > 0) {
          ctx.fillStyle = '#17714a'
          drawRoundRect(ctx, padX + 26, barY, Math.max(barH, barW * recFrac), barH, barH / 2)
          ctx.fill()
        }
        cy = barY + barH + (isStory ? 34 : 26)
      } else {
        cy += isStory ? 26 : 18
      }

      if (statItems.length > 0) {
        const cols = statItems.length
        const boxGap = 12
        const boxW = (innerW - 52 - boxGap * (cols - 1)) / cols
        const boxH = isStory ? 80 : 64
        statItems.forEach((stItem, idx) => {
          const bx = padX + 26 + idx * (boxW + boxGap)
          ctx.fillStyle = '#fafcf4'
          drawRoundRect(ctx, bx, cy, boxW, boxH, 14)
          ctx.fill()
          ctx.strokeStyle = '#e9eed8'
          ctx.lineWidth = 1.5
          ctx.stroke()

          ctx.fillStyle = '#4b5a52'
          ctx.font = `700 ${isStory ? 14 : 12}px ${font}`
          ctx.fillText(stItem.label, bx + 14, cy + (isStory ? 26 : 22))

          ctx.fillStyle = stItem.accent
          ctx.font = `800 ${isStory ? (cols > 3 ? 23 : 27) : (cols > 3 ? 19 : 22)}px ${font}`
          ctx.fillText(truncateText(ctx, stItem.value, boxW - 24), bx + 14, cy + (isStory ? 60 : 49))
        })
      }

      y += cardH + gap
    }

    // 2. FOOD & SUPPLIES CARD
    const hasVolCard = showVolunteers && volunteers.needed > 0
    const hasBankCard = showBank && hasBank
    const hasNoteCard = Boolean(customNote.trim())
    const reservedAfterFood =
      (hasVolCard ? (isStory ? 96 : 74) : 0) +
      (hasBankCard ? (isStory ? 176 : 122) : 0) +
      (hasNoteCard ? (isStory ? 92 : 66) : 0)

    if (showFood && selectedFoodRows.length > 0 && y + 110 < maxBodyY - reservedAfterFood) {
      const availForFood = maxBodyY - reservedAfterFood - y - (isStory ? 18 : 12)
      const rowH = isStory ? 70 : 50
      const headerPart = isStory ? 62 : 48
      const maxFit = Math.max(1, Math.min(isStory ? 8 : 6, Math.floor((availForFood - headerPart - 24) / rowH)))
      const shownRows = selectedFoodRows.slice(0, maxFit)
      const extraRows = selectedFoodRows.length - shownRows.length
      const cardH = headerPart + shownRows.length * rowH + (extraRows > 0 ? 32 : 14)

      ctx.fillStyle = '#ffffff'
      drawRoundRect(ctx, padX, y, innerW, cardH, 22)
      ctx.fill()
      ctx.strokeStyle = '#d8dfc2'
      ctx.lineWidth = 2
      ctx.stroke()

      ctx.fillStyle = '#0b2b23'
      ctx.font = `800 ${isStory ? 24 : 20}px ${font}`
      ctx.fillText(foodMode === 'remaining' ? 'Food & Supplies Needed' : 'Food & Supplies Progress', padX + 26, y + (isStory ? 40 : 32))

      let ry = y + headerPart
      shownRows.forEach((row) => {
        ctx.fillStyle = '#fafcf4'
        drawRoundRect(ctx, padX + 24, ry, innerW - 48, rowH - 8, 12)
        ctx.fill()

        ctx.fillStyle = '#0d1f19'
        ctx.font = `700 ${isStory ? 21 : 17}px ${font}`
        ctx.fillText(truncateText(ctx, row.item, innerW * 0.45), padX + 40, ry + (isStory ? 39 : 27))

        ctx.textAlign = 'right'
        if (foodMode === 'remaining') {
          ctx.fillStyle = row.stillNeeded > 0 ? '#b43b1e' : '#0f5a3c'
          ctx.font = `800 ${isStory ? 20 : 17}px ${font}`
          const lbl = row.stillNeeded > 0 ? `${fmt(row.stillNeeded)} ${row.unit} left` : `Covered (${fmt(row.required)} ${row.unit}) ✓`
          ctx.fillText(lbl, W - padX - 40, ry + (isStory ? 39 : 27))
        } else {
          ctx.fillStyle = '#0b2b23'
          ctx.font = `700 ${isStory ? 18 : 15}px ${font}`
          const lbl = `${fmt(row.received)} rec · ${fmt(row.pledged)} pledged · ${fmt(row.stillNeeded)} left (${row.unit})`
          ctx.fillText(truncateText(ctx, lbl, innerW * 0.5), W - padX - 40, ry + (isStory ? 39 : 27))
        }
        ctx.textAlign = 'left'
        ry += rowH
      })

      if (extraRows > 0) {
        ctx.fillStyle = '#4b5a52'
        ctx.font = `700 ${isStory ? 17 : 14}px ${font}`
        ctx.fillText(`+ ${extraRows} more ${extraRows === 1 ? 'item' : 'items'} listed on our IftarLink page`, padX + 28, ry + 18)
      }

      y += cardH + gap
    }

    // 3. VOLUNTEERS STRIP
    if (hasVolCard && y + 66 <= maxBodyY) {
      const openSpots = Math.max(volunteers.needed - volunteers.confirmed, 0)
      const vh = isStory ? 74 : 58
      ctx.fillStyle = '#ffffff'
      drawRoundRect(ctx, padX, y, innerW, vh, 18)
      ctx.fill()
      ctx.strokeStyle = '#d8dfc2'
      ctx.lineWidth = 2
      ctx.stroke()

      ctx.fillStyle = '#0b2b23'
      ctx.font = `800 ${isStory ? 21 : 17}px ${font}`
      ctx.fillText('Volunteers Needed', padX + 26, y + (isStory ? 44 : 35))

      ctx.textAlign = 'right'
      ctx.fillStyle = openSpots > 0 ? '#0f5a3c' : '#4b5a52'
      ctx.font = `800 ${isStory ? 20 : 17}px ${font}`
      ctx.fillText(
        openSpots > 0 ? `${openSpots} of ${volunteers.needed} spots still open` : `All ${volunteers.needed} spots filled ✓`,
        W - padX - 26,
        y + (isStory ? 44 : 35),
      )
      ctx.textAlign = 'left'
      y += vh + gap
    }

    // 4. DIRECT BANK DETAILS CARD
    if (hasBankCard && y + 100 <= maxBodyY) {
      const bh = isStory ? 148 : 104
      ctx.fillStyle = '#0b2b23'
      drawRoundRect(ctx, padX, y, innerW, bh, 20)
      ctx.fill()

      ctx.fillStyle = '#86f0b4'
      ctx.font = `800 ${isStory ? 15 : 13}px ${font}`
      ctx.fillText('DIRECT BANK TRANSFER (0% FEE)', padX + 26, y + (isStory ? 36 : 28))

      ctx.fillStyle = '#d3f564'
      ctx.font = `800 ${isStory ? 34 : 26}px ${font}`
      ctx.fillText(`${st.org.bank.bank} · ${st.org.bank.number}`, padX + 26, y + (isStory ? 84 : 62))

      ctx.fillStyle = 'rgba(255, 255, 255, 0.9)'
      ctx.font = `600 ${isStory ? 20 : 16}px ${font}`
      ctx.fillText(truncateText(ctx, st.org.bank.name || st.org.name, innerW - 52), padX + 26, y + (isStory ? 122 : 88))
      y += bh + gap
    }

    // 5. OPTIONAL CUSTOM NOTE
    if (hasNoteCard && y + 54 <= maxBodyY) {
      const nh = isStory ? 72 : 52
      ctx.fillStyle = '#e6f8a6'
      drawRoundRect(ctx, padX, y, innerW, nh, 16)
      ctx.fill()
      ctx.fillStyle = '#0b2b23'
      ctx.font = `700 ${isStory ? 19 : 16}px ${font}`
      ctx.fillText(truncateText(ctx, `Note: ${customNote.trim()}`, innerW - 44), padX + 22, y + (isStory ? 43 : 32))
    }

    // 6. BOTTOM CTA FOOTER
    if (showLink && linkUrl.trim()) {
      const fy = H - footerH
      ctx.fillStyle = '#0b2b23'
      ctx.fillRect(0, fy, W, footerH)

      const displayUrl = linkUrl.trim().replace(/^https?:\/\//i, '')
      if (isStory) {
        ctx.fillStyle = '#f5f8ea'
        ctx.font = `700 21px ${font}`
        ctx.textAlign = 'center'
        ctx.fillText('Donate, pledge food or volunteer via our link:', W / 2, fy + 48)
        ctx.fillStyle = '#d3f564'
        drawRoundRect(ctx, padX, fy + 70, innerW, 66, 33)
        ctx.fill()
        ctx.fillStyle = '#0b2b23'
        ctx.font = `800 25px ${font}`
        ctx.textBaseline = 'middle'
        ctx.fillText(truncateText(ctx, displayUrl, innerW - 48), W / 2, fy + 104)
      } else {
        ctx.fillStyle = '#f5f8ea'
        ctx.font = `700 18px ${font}`
        ctx.fillText('Donate, pledge food or volunteer:', padX, fy + 40)
        ctx.fillStyle = '#d3f564'
        ctx.font = `800 22px ${font}`
        ctx.fillText(truncateText(ctx, displayUrl, innerW - 220), padX, fy + 74)
        ctx.textAlign = 'right'
        ctx.fillStyle = '#86f0b4'
        ctx.font = `800 16px ${font}`
        ctx.fillText('IFTARLINK', W - padX, fy + 62)
      }
      ctx.textAlign = 'left'
      ctx.textBaseline = 'alphabetic'
    } else {
      ctx.fillStyle = '#e9eed8'
      ctx.fillRect(0, H - 56, W, 56)
      ctx.fillStyle = '#4b5a52'
      ctx.font = `700 17px ${font}`
      ctx.textAlign = 'center'
      ctx.fillText('Coordinated transparently with IftarLink · iftarlink.vercel.app', W / 2, H - 22)
      ctx.textAlign = 'left'
    }
  }, [
    open,
    format,
    scope,
    selectedEvent,
    prog,
    progEvents.length,
    st.org,
    funding,
    showFunding,
    showTarget,
    showReceived,
    showPending,
    showRemaining,
    showFood,
    foodMode,
    selectedFoodRows,
    showVolunteers,
    volunteers,
    showBank,
    hasBank,
    showLink,
    linkUrl,
    customNote,
  ])

  const buildCaption = () => {
    const title = selectedEvent ? `${st.org.name} — ${selectedEvent.name}` : `${st.org.name} — ${prog?.name || 'Ramadan'} Update`
    const parts: string[] = [title]
    if (selectedEvent) {
      parts.push(`${fmtDate(selectedEvent.date)} at ${selectedEvent.time} · ${selectedEvent.venue}`)
    }
    if (showFunding && funding.target > 0) {
      const fBits: string[] = []
      if (showReceived) fBits.push(`Received: ${formatMoney(funding.received, st.org.currency, st.org.locale)}`)
      if (showPending && funding.expected > 0) fBits.push(`Pending: ${formatMoney(funding.expected, st.org.currency, st.org.locale)}`)
      if (showRemaining) fBits.push(`Remaining: ${formatMoney(funding.stillNeeded, st.org.currency, st.org.locale)}`)
      if (fBits.length) parts.push(`Funding (${formatMoney(funding.target, st.org.currency, st.org.locale)} target): ${fBits.join(' · ')}`)
    }
    if (showFood && selectedFoodRows.length > 0) {
      const top = selectedFoodRows
        .slice(0, 5)
        .map((r) => (r.stillNeeded > 0 ? `• ${r.item}: ${fmt(r.stillNeeded)} ${r.unit} needed` : `• ${r.item}: Covered`))
      parts.push(`Supplies:\n${top.join('\n')}`)
    }
    if (showBank && hasBank) {
      parts.push(`Direct Bank: ${st.org.bank.bank} · ${st.org.bank.number} (${st.org.bank.name || st.org.name})`)
    }
    if (customNote.trim()) parts.push(customNote.trim())
    if (showLink && linkUrl.trim()) parts.push(`Donate / Pledge / Volunteer: ${linkUrl.trim()}`)
    return parts.join('\n\n')
  }

  const fileName = () => {
    const base = (selectedEvent ? selectedEvent.name : prog?.name || 'ramadan-update').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
    return `iftarlink-${base}-${format === 'story' ? 'status-9x16' : 'square-1x1'}.png`
  }

  const downloadPng = () => {
    const canvas = canvasRef.current
    if (!canvas) return
    setExporting(true)
    canvas.toBlob((blob) => {
      setExporting(false)
      const url = blob ? URL.createObjectURL(blob) : canvas.toDataURL('image/png')
      const a = document.createElement('a')
      a.href = url
      a.download = fileName()
      document.body.appendChild(a)
      a.click()
      a.remove()
      if (blob) window.setTimeout(() => URL.revokeObjectURL(url), 1000)
      toast('Update graphic downloaded')
    }, 'image/png')
  }

  const copyCaption = async () => {
    try {
      await navigator.clipboard?.writeText(buildCaption())
      setCopied(true)
      toast('Caption and link copied for WhatsApp')
      window.setTimeout(() => setCopied(false), 2000)
    } catch {
      toast('Could not copy automatically — copy your link from the box', 'error')
    }
  }

  const shareGraphic = async () => {
    const canvas = canvasRef.current
    if (!canvas) return
    const caption = buildCaption()
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, 'image/png'))
        if (blob) {
          const file = new File([blob], fileName(), { type: 'image/png' })
          const canShareFiles = navigator.canShare?.({ files: [file] }) ?? false
          await navigator.share(
            canShareFiles
              ? { files: [file], title: `${st.org.name} Iftar Update`, text: caption }
              : { title: `${st.org.name} Iftar Update`, text: caption, url: linkUrl.trim() || undefined },
          )
          return
        }
      } catch {
        // Fallback below if user cancels or share fails
      }
    }
    downloadPng()
    void copyCaption()
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      wide
      title="Create update graphic"
      desc="Tick what you want to include, preview your flyer live, then download or share with your link."
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Close</Button>
          <Button variant="secondary" onClick={() => { void copyCaption() }}>
            {copied ? <Check size={15} /> : <Copy size={15} />}
            {copied ? 'Copied' : 'Copy caption + link'}
          </Button>
          <Button variant="secondary" onClick={() => { void shareGraphic() }}>
            <Share2 size={15} />
            Share
          </Button>
          <Button variant="gold" loading={exporting} onClick={downloadPng}>
            <Download size={15} />
            Download PNG
          </Button>
        </>
      }
    >
      <div className="grid grid-cols-1 md:grid-cols-[1.1fr_0.9fr] gap-5 items-start">
        {/* Controls Column */}
        <div className="space-y-4 min-w-0">
          <Field label="What is this update for?">
            <Select value={scope} onChange={(e) => handleScopeChange(e.target.value)}>
              <option value="programme">Overall Ramadan Programme ({prog?.name || 'All nights'})</option>
              {progEvents.map((ev) => (
                <option key={ev.id} value={ev.id}>
                  Day {ev.day} · {ev.name}
                </option>
              ))}
            </Select>
          </Field>

          <Field label="Graphic size">
            <Segmented<FormatKey>
              value={format}
              onChange={setFormat}
              options={[
                { value: 'square', label: 'Square (1:1)' },
                { value: 'story', label: 'Status / Story (9:16)' },
              ]}
            />
          </Field>

          {/* Funding checkboxes */}
          <div className="rounded-lg border border-sand-200 bg-ivory-50 p-3 space-y-2.5">
            <Checkbox checked={showFunding} onChange={setShowFunding} label="Monetary summary & progress bar" />
            {showFunding && (
              <div className="pl-6 grid grid-cols-2 gap-1.5 text-xs">
                <Checkbox checked={showTarget} onChange={setShowTarget} label="Target amount" />
                <Checkbox checked={showReceived} onChange={setShowReceived} label="Amount received" />
                <Checkbox checked={showPending} onChange={setShowPending} label="Pending pledges" />
                <Checkbox checked={showRemaining} onChange={setShowRemaining} label="Remaining needed" />
              </div>
            )}
          </div>

          {/* Food checkboxes */}
          <div className="rounded-lg border border-sand-200 bg-ivory-50 p-3 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <Checkbox checked={showFood} onChange={setShowFood} label={`Food & supplies (${allFoodRows.length})`} />
              {showFood && allFoodRows.length > 0 && (
                <button
                  type="button"
                  onClick={() => setDeselectedFood(deselectedFood.length ? [] : allFoodRows.map((r) => r.key))}
                  className="text-xs font-semibold text-pine-700 hover:underline shrink-0"
                >
                  {deselectedFood.length ? 'Select all' : 'Clear all'}
                </button>
              )}
            </div>
            {showFood && (
              <div className="pl-6 space-y-2">
                <Select value={foodMode} onChange={(e) => setFoodMode(e.target.value as FoodDisplayMode)}>
                  <option value="remaining">Show remaining items needed</option>
                  <option value="progress">Show full progress (received / pledged / left)</option>
                </Select>
                {allFoodRows.length === 0 ? (
                  <p className="text-xs text-muted">No food items added for this selection yet.</p>
                ) : (
                  <div className="max-h-36 overflow-y-auto pr-1 space-y-1.5">
                    {allFoodRows.map((row) => (
                      <Checkbox
                        key={row.key}
                        checked={!deselectedFood.includes(row.key)}
                        onChange={() => toggleFoodKey(row.key)}
                        label={`${row.item} (${row.stillNeeded > 0 ? `${fmt(row.stillNeeded)} ${row.unit} left` : 'Covered'})`}
                      />
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Other toggles */}
          <div className="rounded-lg border border-sand-200 bg-ivory-50 p-3 space-y-2">
            <Checkbox checked={showVolunteers} onChange={setShowVolunteers} label={`Open volunteer spots (${Math.max(volunteers.needed - volunteers.confirmed, 0)} open)`} />
            <Checkbox checked={showBank} onChange={setShowBank} label={hasBank ? `Direct bank details (${st.org.bank.bank})` : 'Direct bank details (not set yet)'} />
            <Checkbox checked={showLink} onChange={setShowLink} label="Include our public link on the graphic" />
            {showLink && (
              <Input
                value={linkUrl}
                onChange={(e) => setLinkUrl(e.target.value)}
                placeholder="https://iftarlink.vercel.app/e/..."
                aria-label="Public link on graphic"
              />
            )}
          </div>

          <Field label="Optional short note on flyer">
            <Input
              value={customNote}
              maxLength={90}
              onChange={(e) => setCustomNote(e.target.value)}
              placeholder="e.g. Drop-off closes at 4:30 PM. JazakAllahu khayran!"
            />
          </Field>
        </div>

        {/* Live Preview Column */}
        <div className="space-y-2.5 md:sticky md:top-0">
          <div className="flex items-center justify-between text-xs font-semibold text-muted">
            <span className="inline-flex items-center gap-1.5">
              <ImageDown size={14} className="text-pine-700" />
              Live {format === 'story' ? '1080×1920' : '1080×1080'} PNG preview
            </span>
          </div>
          <div className="rounded-xl bg-ivory-100 border border-sand-200 p-3 flex items-center justify-center">
            <canvas
              ref={canvasRef}
              aria-label="Live update graphic preview"
              className={cn(
                'w-full h-auto rounded-lg shadow-card border border-sand-200 bg-white',
                format === 'story' ? 'max-w-[230px]' : 'max-w-[320px]',
              )}
            />
          </div>
        </div>
      </div>
    </Modal>
  )
}
