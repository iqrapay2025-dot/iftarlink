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

function extractCoords(vp) {
  const lat = Number(vp?.lat)
  const lng = Number(vp?.lng)
  if (Number.isFinite(lat) && Number.isFinite(lng) && (lat !== 0 || lng !== 0)) {
    return { lat, lng }
  }
  const s = String(vp?.mapsUrl || '')
  const m = s.match(/(-?\d{1,3}\.\d+)\s*,\s*(-?\d{1,3}\.\d+)/)
  if (m) {
    const pLat = Number(m[1])
    const pLng = Number(m[2])
    if (Number.isFinite(pLat) && Number.isFinite(pLng)) return { lat: pLat, lng: pLng }
  }
  return { lat: null, lng: null }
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

    const [{ data: orgs, error: orgErr }, { data: events, error: evErr }, { data: reqs, error: reqErr }, { data: contribs, error: conErr }, { data: progs, error: progErr }] =
      await Promise.all([
        sb.from('organisations').select('id, name, address, city, country, phone, email, timezone, currency, verification_status, bank_details'),
        sb.from('iftar_events').select('id, organisation_id, programme_id, name, day_number, event_date, serve_time, venue, expected_guests, status').in('status', ['published', 'completed']),
        sb.from('food_requirements').select('id, event_id, item, required_qty, unit'),
        sb.from('contributions').select('organisation_id, event_id, requirement_id, kind, pledged_qty, received_qty, amount_ngn, status'),
        sb.from('ramadan_programmes').select('id, organisation_id, name, start_date, end_date, status'),
      ])

    if (orgErr) return res.status(500).json({ error: orgErr.message })
    if (evErr) return res.status(500).json({ error: evErr.message })
    if (reqErr) return res.status(500).json({ error: reqErr.message })
    if (conErr) return res.status(500).json({ error: conErr.message })
    if (progErr) return res.status(500).json({ error: progErr.message })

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
    const orgsWithEventAppeal = new Set()
    const progsByOrg = new Map()
    for (const p of progs || []) {
      if (!progsByOrg.has(p.organisation_id)) progsByOrg.set(p.organisation_id, [])
      progsByOrg.get(p.organisation_id).push(p)
    }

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
      const state = String(vp.state || '').trim()
      const mapsUrl = safeMapsUrl(vp.mapsUrl)
      const coords = extractCoords(vp)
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

      // Both Explore tabs require Admin verification (unverified / in-review orgs stay hidden from public discovery)
      if (org.verification_status === 'verified') {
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
            mapsUrl,
            state,
            lat: coords.lat,
            lng: coords.lng,
            isToday,
            todayIso: today,
            hasOpenNeeds: topItems.length > 0 || Number(eventFunding[ev.id]?.target || 0) > 0,
          })
        }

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
            (c) =>
              c.kind === 'financial' &&
              c.organisation_id === org.id &&
              (!c.event_id || progEventIds.has(c.event_id)),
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

        orgsWithEventAppeal.add(org.id)
        appeals.push({
          appealType: 'event',
          eventId: ev.id,
          eventName: ev.name,
          day: ev.day_number,
          date: ev.event_date,
          time: ev.serve_time,
          venue: ev.venue,
          orgName: org.name,
          city,
          state,
          country: org.country || 'Nigeria',
          mapsUrl,
          lat: coords.lat,
          lng: coords.lng,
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

    for (const org of orgs || []) {
      if (org.verification_status !== 'verified' || orgsWithEventAppeal.has(org.id)) continue
      const bd = org.bank_details && typeof org.bank_details === 'object' ? org.bank_details : {}
      const programmeFunding = bd.programmeFunding && typeof bd.programmeFunding === 'object' ? bd.programmeFunding : {}
      const vp = bd.verificationProof && typeof bd.verificationProof === 'object' ? bd.verificationProof : {}
      const orgProgs = progsByOrg.get(org.id) || []
      const activeProg = orgProgs.find((p) => p.status === 'active') || orgProgs[0] || null
      const progCfg = activeProg ? programmeFunding[activeProg.id] : Object.values(programmeFunding).find((c) => Number(c?.target) > 0)
      const hasBank = Boolean(bd.bank || bd.number || bd.name)
      const hasProgTarget = Number(progCfg?.target || 0) > 0
      if (!activeProg && !hasBank && !hasProgTarget) continue

      const today = todayIsoInTz(org.timezone || 'Africa/Lagos')
      const city = String(org.city || '').trim()
      const state = String(vp.state || '').trim()
      const mapsUrl = safeMapsUrl(vp.mapsUrl)
      const coords = extractCoords(vp)
      if (city) citySet.add(city)

      const orgFinRows = (contribs || []).filter((c) => c.kind === 'financial' && c.organisation_id === org.id)
      const funding = computeFundingSummary(progCfg, orgFinRows)
      const completed = funding.target > 0 && funding.stillNeeded <= 0

      appeals.push({
        appealType: 'programme',
        eventId: `org-${org.id}`,
        eventName: activeProg?.name || 'Ramadan Iftar Appeal',
        day: 0,
        date: activeProg?.start_date || today,
        endDate: activeProg?.end_date || '',
        time: 'Ramadan programme',
        venue: org.address || city,
        orgName: org.name,
        city,
        state,
        country: org.country || 'Nigeria',
        phone: org.phone || '',
        email: org.email || '',
        mapsUrl,
        lat: coords.lat,
        lng: coords.lng,
        currency: org.currency || 'NGN',
        logoUrl: bd.logoUrl || '',
        flyerUrl: String(bd.flyerUrl || ''),
        verification: 'verified',
        bank: { bank: bd.bank || '', name: bd.name || '', number: bd.number || '' },
        funding,
        topItems: [],
        itemsCoveredPct: 0,
        itemsReceivedPct: 0,
        itemsPledgedOnlyPct: 0,
        itemsNeededPct: 0,
        itemsCount: 0,
        completed,
        isToday: false,
      })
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
