import { computeFundingSummary } from '../fundingSummary.mjs'
import { getSupabaseAdmin } from '../supabaseAdmin.mjs'

function todayIsoInTz(timeZone = 'Africa/Lagos') {
  try {
    const formatted = new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date())
    if (/^\d{4}-\d{2}-\d{2}$/.test(formatted)) return formatted
  } catch {
    // ignore invalid tz
  }
  return new Date().toISOString().slice(0, 10)
}

function safeMapsUrl(raw) {
  const s = String(raw || '').trim()
  if (!s) return ''
  try {
    const u = new URL(s)
    return u.protocol === 'https:' || u.protocol === 'http:' ? u.toString() : ''
  } catch {
    return ''
  }
}

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' })
  }

  try {
    const sb = getSupabaseAdmin()
    if (!sb) {
      return res.status(503).json({ error: 'Discovery service not configured' })
    }

    const [{ data: orgs, error: orgErr }, { data: events, error: evErr }, { data: reqs, error: reqErr }, { data: contribs, error: conErr }] =
      await Promise.all([
        sb.from('organisations').select('id, name, address, city, country, timezone, currency, verification_status, bank_details'),
        sb.from('iftar_events').select('id, organisation_id, programme_id, name, day_number, event_date, serve_time, venue, expected_guests, status').in('status', ['published', 'completed']),
        sb.from('food_requirements').select('id, event_id, item, required_qty, unit'),
        sb.from('contributions').select('event_id, requirement_id, kind, pledged_qty, received_qty, amount_ngn, status'),
      ])

    if (orgErr) return res.status(500).json({ error: orgErr.message })
    if (evErr) return res.status(500).json({ error: evErr.message })
    if (reqErr) return res.status(500).json({ error: reqErr.message })
    if (conErr) return res.status(500).json({ error: conErr.message })

    const orgMap = new Map((orgs || []).map((o) => [o.id, o]))
    const reqsByEvent = new Map()
    for (const r of reqs || []) {
      if (!reqsByEvent.has(r.event_id)) reqsByEvent.set(r.event_id, [])
      reqsByEvent.get(r.event_id).push(r)
    }

    const itemContribsByReq = new Map()
    const finContribsByEvent = new Map()
    const finContribsByOrg = new Map()

    for (const c of contribs || []) {
      if (c.kind === 'item' && c.requirement_id) {
        if (!itemContribsByReq.has(c.requirement_id)) itemContribsByReq.set(c.requirement_id, [])
        itemContribsByReq.get(c.requirement_id).push(c)
      } else if (c.kind === 'financial') {
        if (c.event_id) {
          if (!finContribsByEvent.has(c.event_id)) finContribsByEvent.set(c.event_id, [])
          finContribsByEvent.get(c.event_id).push(c)
        }
        const oid = orgMap.get(c.event_id)?.id
        void oid
      }
    }

    // Track financial contributions by eventId + org
    const finByEventId = finContribsByEvent
    const allEvsByOrg = new Map()
    for (const ev of events || []) {
      if (!allEvsByOrg.has(ev.organisation_id)) allEvsByOrg.set(ev.organisation_id, [])
      allEvsByOrg.get(ev.organisation_id).push(ev)
    }
    void finContribsByOrg

    const appeals = []
    const iftars = []
    const citySet = new Set()

    for (const ev of events || []) {
      const org = orgMap.get(ev.organisation_id)
      if (!org) continue
      const bd = org.bank_details && typeof org.bank_details === 'object' ? org.bank_details : {}
      const eventFunding = bd.eventFunding && typeof bd.eventFunding === 'object' ? bd.eventFunding : {}
      const programmeFunding = bd.programmeFunding && typeof bd.programmeFunding === 'object' ? bd.programmeFunding : {}
      const vp = bd.verificationProof && typeof bd.verificationProof === 'object' ? bd.verificationProof : {}

      const today = todayIsoInTz(org.timezone || 'Africa/Lagos')
      const isToday = ev.event_date === today
      const city = String(org.city || '').trim()
      if (city) citySet.add(city)

      const evReqs = reqsByEvent.get(ev.id) || []
      const itemSummaries = evReqs.map((r) => {
        const cs = itemContribsByReq.get(r.id) || []
        const pledgedRaw = cs
          .filter((c) => !['withdrawn', 'cancelled'].includes(c.status))
          .reduce((a, c) => a + Number(c.pledged_qty || 0), 0)
        const received = cs.reduce((a, c) => a + Number(c.received_qty || 0), 0)
        const pledged = Math.max(pledgedRaw, received)
        const required = Number(r.required_qty || 0)
        return {
          item: r.item,
          unit: r.unit,
          required,
          pledged,
          received,
          stillNeeded: Math.max(required - pledged, 0),
        }
      })

      const topItems = itemSummaries
        .filter((x) => x.stillNeeded > 0)
        .sort((a, b) => b.stillNeeded / Math.max(b.required, 1) - a.stillNeeded / Math.max(a.required, 1))
        .slice(0, 3)

      const itemsCoveredPct = itemSummaries.length
        ? Math.round((itemSummaries.reduce((a, x) => a + Math.min(x.pledged / Math.max(x.required, 1), 1), 0) / itemSummaries.length) * 100)
        : 0
      const itemsReceivedPct = itemSummaries.length
        ? Math.round((itemSummaries.reduce((a, x) => a + Math.min(x.received / Math.max(x.required, 1), 1), 0) / itemSummaries.length) * 100)
        : 0
      const itemsPledgedOnlyPct = Math.max(itemsCoveredPct - itemsReceivedPct, 0)
      const itemsNeededPct = Math.max(100 - itemsCoveredPct, 0)
      const itemsCount = itemSummaries.length
      const flyerUrl = String(bd.eventFlyers?.[ev.id] || bd.flyerUrl || '')

      // Public Iftars tab: all published events across mosques
      if (ev.status === 'published') {
        iftars.push({
          eventId: ev.id,
          eventName: ev.name,
          day: ev.day_number,
          date: ev.event_date,
          time: ev.serve_time,
          venue: ev.venue,
          address: org.address || '',
          city,
          country: org.country || 'Nigeria',
          expected: ev.expected_guests,
          orgName: org.name,
          logoUrl: bd.logoUrl || '',
          verification: org.verification_status || 'in_review',
          mapsUrl: safeMapsUrl(vp.mapsUrl),
          isToday,
          todayIso: today,
          hasOpenNeeds: topItems.length > 0 || Number(eventFunding[ev.id]?.target || 0) > 0,
        })
      }

      // Seeking Support tab: strictly verified organisations only (protects donors from fake bank accounts)
      if (org.verification_status === 'verified') {
        const evCfg = eventFunding[ev.id]
        const progCfg = programmeFunding[ev.programme_id]
        let cfg = evCfg
        let fundingRows = finByEventId.get(ev.id) || []

        if ((!cfg || !(Number(cfg.target) > 0)) && progCfg && Number(progCfg.target) > 0) {
          cfg = progCfg
          const progEventIds = new Set(
            (allEvsByOrg.get(org.id) || []).filter((pe) => pe.programme_id === ev.programme_id).map((pe) => pe.id),
          )
          fundingRows = (contribs || []).filter(
            (c) => c.kind === 'financial' && (!c.event_id || progEventIds.has(c.event_id)),
          )
        }

        const funding = computeFundingSummary(cfg, fundingRows)
        const hasAppeal = funding.target > 0 || topItems.length > 0 || ev.status === 'published'
        if (!hasAppeal) continue

        const moneyDone = funding.target > 0 ? funding.stillNeeded <= 0 : false
        const itemsDone = itemSummaries.length > 0 ? topItems.length === 0 : false
        const completed =
          ev.status === 'completed' ||
          (funding.target > 0 && moneyDone && (itemSummaries.length === 0 || itemsDone)) ||
          (funding.target === 0 && itemSummaries.length > 0 && itemsDone)

        appeals.push({
          eventId: ev.id,
          eventName: ev.name,
          day: ev.day_number,
          date: ev.event_date,
          time: ev.serve_time,
          venue: ev.venue,
          orgName: org.name,
          city,
          country: org.country || 'Nigeria',
          currency: org.currency || 'NGN',
          logoUrl: bd.logoUrl || '',
          flyerUrl,
          verification: 'verified',
          bank: { bank: bd.bank || '', name: bd.name || '', number: bd.number || '' },
          funding,
          topItems,
          itemsCoveredPct,
          itemsReceivedPct,
          itemsPledgedOnlyPct,
          itemsNeededPct,
          itemsCount,
          completed,
          isToday,
        })
      }
    }

    appeals.sort((a, b) => {
      if (a.completed !== b.completed) return a.completed ? 1 : -1
      if (a.isToday !== b.isToday) return a.isToday ? -1 : 1
      return String(a.date).localeCompare(String(b.date))
    })

    iftars.sort((a, b) => {
      if (a.isToday !== b.isToday) return a.isToday ? -1 : 1
      const aPast = a.date < a.todayIso
      const bPast = b.date < b.todayIso
      if (aPast !== bPast) return aPast ? 1 : -1
      return String(a.date).localeCompare(String(b.date))
    })

    return res.status(200).json({
      appeals,
      iftars,
      cities: Array.from(citySet).sort((a, b) => a.localeCompare(b)),
    })
  } catch (err) {
    console.error('[vercel public discover error]', err)
    return res.status(500).json({ error: 'Internal server error' })
  }
}
