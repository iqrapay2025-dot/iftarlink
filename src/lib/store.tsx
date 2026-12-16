import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import * as D from './data'
import { EMPTY_VERIFICATION_PROOF } from './trust'
import { apiFetch, syncApi } from './api'
import { isSupabaseEnabled, supabase } from './supabase'
import {
  bootstrapOrganisation,
  fetchSupabaseWorkspace,
  getAuthenticatedOrgContext,
  newUuid,
  sbAddContribution,
  sbAddEvent,
  sbAddFinancial,
  sbAddMember,
  sbAddProgramme,
  sbAddRequirement,
  sbAddSponsorship,
  sbAddTask,
  sbAddVRole,
  sbAddVolunteerSignup,
  sbAssignVolunteer,
  sbLogActivity,
  sbRecordSponsorshipDelivery,
  sbRemoveMember,
  sbRemoveRequirement,
  sbSaveRoles,
  sbSaveVolunteerDirectory,
  sbUpdateContribution,
  sbUpdateEvent,
  sbUpdateFinancial,
  sbUpdateMember,
  sbUpdateOrg,
  sbUpdateProgramme,
  sbUpdateRequirement,
  sbUpdateSignupStatus,
  sbUpdateSponsorship,
  sbUpdateTask,
} from './supabaseData'

type State = {
  org: typeof D.ORG; programmes: D.Programme[]; events: D.IftarEvent[]; requirements: D.Requirement[]
  contributions: D.Contribution[]; sponsorships: D.Sponsorship[]; financials: D.Financial[]
  vroles: D.VRole[]; volunteers: D.Volunteer[]; signups: D.Signup[]; tasks: D.Task[]
  activity: D.Activity[]; members: D.Member[]; roles: D.Role[]
}
const initial = (): State => ({
  org: {
    name: '',
    slug: '',
    address: '',
    city: '',
    country: 'Nigeria',
    phone: '',
    email: '',
    timezone: 'Africa/Lagos',
    currency: 'NGN',
    locale: 'en-NG',
    logoUrl: '',
    flyerUrl: '',
    eventFlyers: {},
    eventFunding: {},
    programmeFunding: {},
    verificationProof: { ...EMPTY_VERIFICATION_PROOF },
    notifPrefs: { pledge: true, volunteer: true, late: true, change: true, digest: false },
    plan: { tier: 'free', status: 'active', sponsoredBy: null },
    verification: 'unverified',
    bank: { bank: '', name: '', number: '' },
  },
  programmes: [],
  events: [],
  requirements: [],
  contributions: [],
  sponsorships: [],
  financials: [],
  vroles: [],
  volunteers: [],
  signups: [],
  tasks: [],
  activity: [],
  members: [],
  roles: structuredClone(D.roles),
})

export interface ReqStats { pledged: number; received: number; stillNeeded: number; surplus: number; toReceive: number }
export interface EventFundingSummary {
  target: number
  tracking: D.FundingTrackingMode
  note: string
  received: number
  expected: number
  pledged: number
  stillNeeded: number
  count: number
}
export interface ProgrammeFundingSummary extends EventFundingSummary {
  source: 'programme' | 'events_sum' | 'none'
}

function build(
  s: State,
  set: (f: (s: State) => State) => void,
  withSbOrg: (fn: (orgId: string) => Promise<void> | void) => void,
  makeId: (prefix: string) => string,
  ensureSbOrg: (patch: Partial<typeof D.ORG>) => boolean,
  refreshWorkspace: () => Promise<void>,
  flushPending: () => Promise<void>,
  orgId: string | null,
  isDemo: boolean,
  authReady: boolean,
  currentUser: { name: string; email: string } | null,
  setCurrentUser: (u: { name: string; email: string } | null) => void,
) {
  const today = () => D.todayIso(s.org.timezone)
  const log = (text: string, kind: D.Activity['kind'], id = makeId('a')) => (st: State): State => ({ ...st, activity: [{ id, text, time: 'Just now', kind }, ...st.activity] })
  const upd = (f: (s: State) => State, text?: string, kind?: D.Activity['kind']) => {
    const actId = text && kind ? makeId('a') : ''
    set((st) => (text && kind ? log(text, kind, actId)(f(st)) : f(st)))
    if (text && kind) withSbOrg((orgId) => sbLogActivity(orgId, text, kind, actId))
  }
  const runSbThenSync = (sbFn: (orgId: string) => Promise<void> | void, emailCall: () => void) => {
    if (isSupabaseEnabled) {
      withSbOrg(async (oid) => {
        await sbFn(oid)
        emailCall()
      })
    } else {
      emailCall()
    }
  }

  const statsFor = (r: D.Requirement): ReqStats => {
    const cs = s.contributions.filter((c) => c.reqId === r.id && c.status !== 'withdrawn' && c.status !== 'cancelled')
    const es = s.sponsorships.flatMap((sp) => (sp.item === r.item ? sp.entries : [])).filter((e) => e.eventId === r.eventId)
    const pledgedRaw = cs.reduce((a, c) => a + c.qty, 0) + es.filter((e) => e.status !== 'cancelled' && e.status !== 'missed').reduce((a, e) => a + e.qty, 0)
    const received = cs.reduce((a, c) => a + c.received, 0) + es.reduce((a, e) => a + (e.actual ?? 0), 0)
    const pledged = Math.max(pledgedRaw, received)
    return { pledged, received, stillNeeded: Math.max(r.required - pledged, 0), surplus: Math.max(pledged - r.required, 0), toReceive: Math.max(pledged - received, 0) }
  }
  const eventReqs = (id: string) => s.requirements.filter((r) => r.eventId === id)
  const eventSummary = (id: string) => {
    const rs = eventReqs(id)
    const items = rs.map((r) => ({ r, st: statsFor(r) }))
    // Percentages count each requirement capped at 100% so a surplus on one item cannot mask a gap on another
    const covered = items.length ? items.reduce((a, i) => a + Math.min(i.st.pledged / i.r.required, 1), 0) / items.length : 0
    const recv = items.length ? items.reduce((a, i) => a + Math.min(i.st.received / i.r.required, 1), 0) / items.length : 0
    const open = items.filter((i) => i.st.stillNeeded > 0).length
    return { items, covered, received: recv, openItems: open }
  }
  const roleFill = (roleId: string) => {
    const sg = s.signups.filter((x) => x.roleId === roleId)
    const role = s.vroles.find((r) => r.id === roleId)
    if (!role) return { confirmed: 0, pending: 0, needed: 0, gap: 0 }
    const confirmed = sg.filter((x) => x.status === 'confirmed' || x.status === 'attended').length
    const pending = sg.filter((x) => x.status === 'submitted').length
    return { confirmed, pending, needed: role.needed, gap: Math.max(role.needed - confirmed, 0) }
  }
  const eventVolunteers = (eventId: string) => {
    const rs = s.vroles.filter((r) => r.eventId === eventId)
    const fills = rs.map((r) => roleFill(r.id))
    return { needed: fills.reduce((a, f) => a + f.needed, 0), confirmed: fills.reduce((a, f) => a + f.confirmed, 0), pending: fills.reduce((a, f) => a + f.pending, 0) }
  }
  const eventFundingSummary = (eventId: string): EventFundingSummary => {
    const ev = s.events.find((x) => x.id === eventId)
    const cfg = s.org.eventFunding?.[eventId]
    const target = Math.max(0, Number(ev?.fundingTarget ?? cfg?.target ?? 0) || 0)
    const tracking: D.FundingTrackingMode = (ev?.fundingTracking ?? cfg?.tracking) === 'received_only' ? 'received_only' : 'pledged_and_received'
    const note = String(ev?.fundingNote ?? cfg?.note ?? '')
    const active = s.financials.filter((f) => f.eventId === eventId && f.status !== 'adjusted')
    const received = active.filter((f) => f.status === 'received').reduce((a, f) => a + Number(f.amount || 0), 0)
    const expected = active.filter((f) => f.status === 'expected').reduce((a, f) => a + Number(f.amount || 0), 0)
    const pledged = received + expected
    const effective = tracking === 'received_only' ? received : pledged
    return { target, tracking, note, received, expected, pledged, stillNeeded: Math.max(target - effective, 0), count: active.length }
  }
  const programmeFundingSummary = (programmeId: string): ProgrammeFundingSummary => {
    const progEvents = s.events.filter((e) => e.programmeId === programmeId)
    const progEventIds = new Set(progEvents.map((e) => e.id))
    const directCfg = s.org.programmeFunding?.[programmeId]
    const sumEventTargets = progEvents.reduce((acc, e) => acc + Math.max(0, Number(e.fundingTarget ?? s.org.eventFunding?.[e.id]?.target ?? 0) || 0), 0)
    const target = directCfg && Number(directCfg.target) > 0 ? Number(directCfg.target) : sumEventTargets
    const source: ProgrammeFundingSummary['source'] = directCfg && Number(directCfg.target) > 0 ? 'programme' : sumEventTargets > 0 ? 'events_sum' : 'none'
    const tracking: D.FundingTrackingMode = directCfg?.tracking === 'received_only' ? 'received_only' : 'pledged_and_received'
    const note = String(directCfg?.note ?? '')
    const active = s.financials.filter((f) => f.status !== 'adjusted' && (f.eventId === 'all' || !f.eventId || progEventIds.has(f.eventId)))
    const received = active.filter((f) => f.status === 'received').reduce((a, f) => a + Number(f.amount || 0), 0)
    const expected = active.filter((f) => f.status === 'expected').reduce((a, f) => a + Number(f.amount || 0), 0)
    const pledged = received + expected
    const effective = tracking === 'received_only' ? received : pledged
    return { target, tracking, note, received, expected, pledged, stillNeeded: Math.max(target - effective, 0), count: active.length, source }
  }

  return {
    ...s, orgId, isDemo, authReady, currentUser, setCurrentUser, refreshWorkspace, flushPending, statsFor, eventReqs, eventSummary, roleFill, eventVolunteers, eventFundingSummary, programmeFundingSummary,
    eventName: (id: string) => s.events.find((e) => e.id === id)?.name ?? 'Whole programme',
    // ----- contributions
    addPledge: (p: { reqId: string; who: string; phone: string; qty: number; source: 'public' | 'organiser'; delivery?: string; anonymous?: boolean; autoConfirm?: boolean; received?: number }) => {
      const req = s.requirements.find((r) => r.id === p.reqId)
      if (!req) return ''
      const newId = makeId('c')
      const evName = s.events.find((e) => e.id === req.eventId)?.name ?? 'Iftar event'
      upd((st) => ({ ...st, contributions: [...st.contributions, { id: newId, reqId: p.reqId, eventId: req.eventId, who: p.who, phone: p.phone, qty: p.qty, received: p.received ?? 0, status: p.autoConfirm ? 'confirmed' : 'submitted', source: p.source, created: today(), note: '', delivery: p.delivery ?? 'Drop-off at the centre', anonymous: !!p.anonymous }] }),
        `New ${p.source === 'public' ? 'public ' : ''}pledge: ${p.qty} ${req.unit} of ${req.item} for ${evName}`, 'pledge')
      runSbThenSync(
        (orgId) => sbAddContribution(orgId, newId, req.eventId, p),
        () => void syncApi('/api/contributions', 'POST', { id: newId, ...p, orgEmail: s.org.email, orgName: s.org.name, eventName: evName, item: req.item, unit: req.unit }),
      )
      return newId
    },
    updateContribution: (id: string, patch: Partial<D.Contribution>, text?: string) => {
      const old = s.contributions.find((c) => c.id === id)
      upd((st) => ({ ...st, contributions: st.contributions.map((c) => (c.id === id ? { ...c, ...patch } : c)) }), text, 'receipt')
      const confirmedNow = patch.status === 'confirmed' && old?.status !== 'confirmed'
      runSbThenSync(
        (orgId) => sbUpdateContribution(orgId, id, patch),
        () => {
          void syncApi(`/api/contributions/${encodeURIComponent(id)}`, 'PATCH', { ...patch, activityText: text })
          if (confirmedNow) {
            void syncApi('/api/donor-notify', 'POST', { recordId: id, kind: 'pledge_confirmed' })
          }
        },
      )
    },
    recordReceipt: (id: string, qty: number) => {
      const c = s.contributions.find((x) => x.id === id)
      if (!c) return
      const r = s.requirements.find((x) => x.id === c.reqId)
      const nextRec = c.received + qty
      const nextQty = Math.max(c.qty, nextRec)
      const nextStatus = c.status === 'submitted' ? 'confirmed' : c.status
      const itemLabel = r ? `${qty} ${r.unit} of ${r.item} for ${s.events.find((e) => e.id === r.eventId)?.name ?? 'event'}` : `${qty} units`
      upd((st) => ({ ...st, contributions: st.contributions.map((x) => (x.id === id ? { ...x, received: nextRec, qty: nextQty, status: nextStatus } : x)) }), `Recorded receipt of ${itemLabel}`, 'receipt')
      runSbThenSync(
        (orgId) => sbUpdateContribution(orgId, id, { received: nextRec, qty: nextQty, status: nextStatus }),
        () => {
          void syncApi(`/api/contributions/${encodeURIComponent(id)}/receipt`, 'POST', { qty })
          void syncApi('/api/donor-notify', 'POST', { recordId: id, kind: 'pledge_received', summary: itemLabel })
        },
      )
    },
    addRequirement: (r: Omit<D.Requirement, 'id'>) => {
      const id = makeId('r')
      upd((st) => ({ ...st, requirements: [...st.requirements, { ...r, id }] }), `Added requirement: ${r.required} ${r.unit} of ${r.item}`, 'event')
      withSbOrg((orgId) => sbAddRequirement(orgId, id, r))
      void syncApi('/api/requirements', 'POST', { id, ...r })
    },
    updateRequirement: (id: string, patch: Partial<D.Requirement>) => {
      const old = s.requirements.find((r) => r.id === id)
      if (!old) return 0
      const flagged = patch.required !== undefined && patch.required !== old.required ? s.contributions.filter((c) => c.reqId === id && c.status !== 'withdrawn').length : 0
      upd((st) => ({ ...st, requirements: st.requirements.map((r) => (r.id === id ? { ...r, ...patch } : r)) }), `${old.item} requirement changed${patch.required !== undefined ? `: ${old.required} → ${patch.required} ${old.unit}` : ''}. ${flagged ? `${flagged} existing pledges kept and flagged for review` : 'Existing pledges kept'}`, 'event')
      withSbOrg((orgId) => sbUpdateRequirement(orgId, id, patch))
      void syncApi(`/api/requirements/${encodeURIComponent(id)}`, 'PATCH', patch)
      return flagged
    },
    removeRequirement: (id: string) => {
      upd((st) => ({ ...st, requirements: st.requirements.filter((r) => r.id !== id) }))
      withSbOrg((orgId) => sbRemoveRequirement(orgId, id))
      void syncApi(`/api/requirements/${encodeURIComponent(id)}`, 'DELETE')
    },
    addFinancial: (f: Omit<D.Financial, 'id'>) => {
      const id = makeId('f')
      upd((st) => ({ ...st, financials: [{ ...f, id }, ...st.financials] }), f.status === 'received' ? `${f.method === 'bank' ? 'Bank transfer' : 'Cash'} of ₦${f.amount.toLocaleString()} recorded as received` : `Expected contribution of ₦${f.amount.toLocaleString()} noted (not yet received)`, 'money')
      runSbThenSync(
        (orgId) => sbAddFinancial(orgId, id, f),
        () => void syncApi('/api/financials', 'POST', { id, ...f, orgEmail: s.org.email, orgName: s.org.name, currency: s.org.currency }),
      )
    },
    updateFinancial: (id: string, patch: Partial<D.Financial>) => {
      const old = s.financials.find((f) => f.id === id)
      upd((st) => ({ ...st, financials: st.financials.map((f) => (f.id === id ? { ...f, ...patch } : f)) }), patch.status === 'received' ? 'Expected contribution confirmed as received' : undefined, 'money')
      const receivedNow = patch.status === 'received' && old?.status !== 'received'
      runSbThenSync(
        (orgId) => sbUpdateFinancial(orgId, id, patch),
        () => {
          void syncApi(`/api/financials/${encodeURIComponent(id)}`, 'PATCH', patch)
          if (receivedNow) {
            void syncApi('/api/donor-notify', 'POST', { recordId: id, kind: 'financial_received' })
          }
        },
      )
    },
    // ----- sponsorships
    addSponsorship: (sp: Omit<D.Sponsorship, 'id'>) => {
      const id = makeId('s')
      upd((st) => ({ ...st, sponsorships: [{ ...sp, id }, ...st.sponsorships] }), `New recurring sponsorship: ${sp.item} from ${sp.sponsor}`, 'pledge')
      withSbOrg((oid) => sbAddSponsorship(oid, id, sp))
      void syncApi('/api/sponsorships', 'POST', { id, ...sp })
    },
    recordDelivery: (spId: string, batch: string, actualTotal: number, note?: string) => {
      const sp = s.sponsorships.find((x) => x.id === spId)
      if (!sp) return
      const group = sp.entries.filter((e) => e.batch === batch && e.status !== 'cancelled')
      const exp = group.reduce((a, e) => a + e.qty, 0)
      const updatedSp: D.Sponsorship = {
        ...sp,
        changes: note?.trim() ? [{ date: today(), text: `Delivery ${D.fmtDate(batch)}: ${note.trim()}` }, ...sp.changes] : sp.changes,
        entries: sp.entries.map((e) => {
          if (e.batch !== batch || e.status === 'cancelled') return e
          const a = Math.round((e.qty * actualTotal) / Math.max(exp, 1))
          return { ...e, actual: a, status: a >= e.qty ? 'received' : a > 0 ? 'partial' : 'missed' }
        }),
      }
      upd((st) => ({
        ...st,
        sponsorships: st.sponsorships.map((x) => (x.id === spId ? updatedSp : x)),
      }), `Recorded delivery from ${sp.sponsor}: ${actualTotal} ${sp.unit} of ${sp.item}`, 'receipt')
      withSbOrg((oid) => sbRecordSponsorshipDelivery(oid, spId, updatedSp, batch))
      void syncApi(`/api/sponsorships/${encodeURIComponent(spId)}/deliveries`, 'POST', { batch, actualTotal, note })
    },
    updateSponsorship: (id: string, patch: Partial<D.Sponsorship>, change?: string) => {
      const sp = s.sponsorships.find((x) => x.id === id)
      if (!sp) return
      const updatedSp: D.Sponsorship = {
        ...sp,
        ...patch,
        changes: change ? [{ date: today(), text: change }, ...sp.changes] : sp.changes,
      }
      upd((st) => ({
        ...st,
        sponsorships: st.sponsorships.map((x) => (x.id === id ? updatedSp : x)),
      }), change, 'pledge')
      withSbOrg((oid) => sbUpdateSponsorship(oid, id, updatedSp))
    },
    // ----- events
    addEvent: (e: Omit<D.IftarEvent, 'id'>, copyFrom?: string, copyRoles?: boolean, copyReqs = true) => {
      const id = makeId('e')
      const copied = copyFrom && copyReqs ? s.requirements.filter((r) => r.eventId === copyFrom).map((r) => ({ ...r, id: makeId('r'), eventId: id })) : []
      const rolesCopied = copyFrom && copyRoles ? s.vroles.filter((r) => r.eventId === copyFrom).map((r) => ({ ...r, id: makeId('v'), eventId: id })) : []
      const nextEventFlyers = e.flyerUrl ? { ...(s.org.eventFlyers || {}), [id]: e.flyerUrl } : s.org.eventFlyers
      const hasFunding = e.fundingTarget !== undefined || e.fundingTracking !== undefined || e.fundingNote !== undefined
      const nextEventFunding = hasFunding ? { ...(s.org.eventFunding || {}) } : undefined
      if (nextEventFunding) {
        if (Number(e.fundingTarget) > 0) {
          nextEventFunding[id] = { target: Number(e.fundingTarget), tracking: e.fundingTracking || 'pledged_and_received', note: e.fundingNote || '' }
        } else {
          delete nextEventFunding[id]
        }
      }
      upd((st) => ({
        ...st,
        org:
          e.flyerUrl || nextEventFunding
            ? {
                ...st.org,
                ...(e.flyerUrl ? { eventFlyers: { ...(st.org.eventFlyers || {}), [id]: e.flyerUrl! } } : {}),
                ...(nextEventFunding ? { eventFunding: nextEventFunding } : {}),
              }
            : st.org,
        events: [...st.events, { ...e, id }].sort((a, b) => a.date.localeCompare(b.date)),
        requirements: [...st.requirements, ...copied],
        vroles: [...st.vroles, ...rolesCopied],
      }), `Event created: ${e.name}`, 'event')
      runSbThenSync(
        async (orgId) => {
          await sbAddEvent(orgId, id, e)
          if (e.flyerUrl || nextEventFunding) {
            await sbUpdateOrg(orgId, {
              ...(e.flyerUrl ? { eventFlyers: nextEventFlyers } : {}),
              ...(nextEventFunding ? { eventFunding: nextEventFunding } : {}),
            })
          }
          for (const r of copied) await sbAddRequirement(orgId, r.id, r)
          for (const vr of rolesCopied) await sbAddVRole(orgId, vr.id, vr)
        },
        () => {
          if (e.status === 'published' && s.org.verification === 'verified') {
            void syncApi('/api/event-published-notify', 'POST', { eventId: id })
          }
        },
      )
      void syncApi('/api/events', 'POST', { event: { ...e, id }, copyFrom, copyRoles, copyReqs })
      if ((e.flyerUrl || nextEventFunding) && import.meta.env.DEV) {
        void syncApi('/api/org', 'PATCH', {
          ...(e.flyerUrl ? { eventFlyers: nextEventFlyers } : {}),
          ...(nextEventFunding ? { eventFunding: nextEventFunding } : {}),
        })
      }
      return id
    },
    updateEvent: (id: string, patch: Partial<D.IftarEvent>) => {
      const old = s.events.find((e) => e.id === id)
      if (!old) return 0
      const affected = patch.date && patch.date !== old.date ? s.contributions.filter((c) => c.eventId === id && c.status !== 'withdrawn').length : 0
      const nextEventFlyers = patch.flyerUrl !== undefined ? { ...(s.org.eventFlyers || {}), [id]: patch.flyerUrl } : undefined
      const hasFundingPatch = patch.fundingTarget !== undefined || patch.fundingTracking !== undefined || patch.fundingNote !== undefined
      const nextEventFunding = hasFundingPatch ? { ...(s.org.eventFunding || {}) } : undefined
      if (nextEventFunding) {
        const nextTarget = Number(patch.fundingTarget ?? old.fundingTarget ?? nextEventFunding[id]?.target ?? 0)
        if (nextTarget > 0) {
          nextEventFunding[id] = {
            target: nextTarget,
            tracking: patch.fundingTracking ?? old.fundingTracking ?? nextEventFunding[id]?.tracking ?? 'pledged_and_received',
            note: patch.fundingNote ?? old.fundingNote ?? nextEventFunding[id]?.note ?? '',
          }
        } else {
          delete nextEventFunding[id]
        }
      }
      upd((st) => ({
        ...st,
        org:
          nextEventFlyers || nextEventFunding
            ? {
                ...st.org,
                ...(nextEventFlyers ? { eventFlyers: { ...(st.org.eventFlyers || {}), [id]: patch.flyerUrl! } } : {}),
                ...(nextEventFunding ? { eventFunding: nextEventFunding } : {}),
              }
            : st.org,
        events: st.events.map((e) => (e.id === id ? { ...e, ...patch } : e)),
      }), `${old.name} updated${affected ? `. ${affected} pledges flagged for review` : ''}`, 'event')
      const publishedNow = old.status !== 'published' && patch.status === 'published' && s.org.verification === 'verified'
      runSbThenSync(
        async (orgId) => {
          await sbUpdateEvent(orgId, id, patch)
          if (nextEventFlyers || nextEventFunding) {
            await sbUpdateOrg(orgId, {
              ...(nextEventFlyers ? { eventFlyers: nextEventFlyers } : {}),
              ...(nextEventFunding ? { eventFunding: nextEventFunding } : {}),
            })
          }
        },
        () => {
          if (publishedNow) {
            void syncApi('/api/event-published-notify', 'POST', { eventId: id })
          }
        },
      )
      void syncApi(`/api/events/${encodeURIComponent(id)}`, 'PATCH', patch)
      if ((nextEventFlyers || nextEventFunding) && import.meta.env.DEV) {
        void syncApi('/api/org', 'PATCH', {
          ...(nextEventFlyers ? { eventFlyers: nextEventFlyers } : {}),
          ...(nextEventFunding ? { eventFunding: nextEventFunding } : {}),
        })
      }
      return affected
    },
    addProgramme: (p: Omit<D.Programme, 'id'>) => {
      const id = makeId('p')
      upd((st) => ({ ...st, programmes: [{ ...p, id }, ...st.programmes] }), `Programme created: ${p.name}`, 'event')
      withSbOrg((orgId) => sbAddProgramme(orgId, id, p))
      void syncApi('/api/programmes', 'POST', { id, ...p })
      return id
    },
    updateProgramme: (id: string, patch: Partial<D.Programme>) => {
      const old = s.programmes.find((p) => p.id === id)
      upd((st) => ({ ...st, programmes: st.programmes.map((p) => (p.id === id ? { ...p, ...patch } : p)) }), `Programme updated: ${patch.name ?? old?.name ?? ''}`, 'event')
      withSbOrg((orgId) => sbUpdateProgramme(orgId, id, patch))
      void syncApi(`/api/programmes/${encodeURIComponent(id)}`, 'PATCH', patch)
    },
    // ----- volunteers
    addVolunteerSignup: (p: { name: string; phone: string; email?: string; roleIds: string[]; availability?: string[] }) => {
      upd((st) => {
        let vol = st.volunteers.find((v) => v.phone === p.phone)
        const volunteers = vol ? st.volunteers : [...st.volunteers, (vol = { id: makeId('u'), name: p.name, phone: p.phone, email: p.email ?? '', area: st.org.city || 'Lagos', availability: p.availability ?? ['Any evening'], prefs: [], joined: today() })]
        return { ...st, volunteers, signups: [...st.signups, ...p.roleIds.map((roleId) => ({ id: makeId('s'), roleId, volunteerId: vol!.id, status: 'submitted' as const }))] }
      }, `${p.name} registered interest in volunteering`, 'volunteer')
      const roleNames = p.roleIds.map((rid) => s.vroles.find((v) => v.id === rid)?.name).filter(Boolean)
      runSbThenSync(
        (orgId) => sbAddVolunteerSignup(orgId, p),
        () => void syncApi('/api/volunteer-signups', 'POST', { ...p, orgEmail: s.org.email, orgName: s.org.name, roleNames }),
      )
    },
    setSignup: (id: string, status: D.Signup['status']) => {
      upd((st) => ({ ...st, signups: st.signups.map((x) => (x.id === id ? { ...x, status } : x)) }))
      withSbOrg((orgId) => sbUpdateSignupStatus(orgId, id, status))
      void syncApi(`/api/volunteer-signups/${encodeURIComponent(id)}`, 'PATCH', { status })
    },
    assignVolunteer: (volunteerId: string, roleId: string) => {
      const sid = makeId('s')
      const vol = s.volunteers.find((v) => v.id === volunteerId)
      upd((st) => ({ ...st, signups: [...st.signups.filter((x) => !(x.roleId === roleId && x.volunteerId === volunteerId)), { id: sid, roleId, volunteerId, status: 'confirmed' }] }), `${st_name(s, volunteerId)} assigned to a volunteer role`, 'volunteer')
      if (vol) withSbOrg((oid) => sbAssignVolunteer(oid, sid, vol, roleId))
      void syncApi('/api/volunteer-assign', 'POST', { volunteerId, roleId })
    },
    addVRole: (r: Omit<D.VRole, 'id'>) => {
      const id = makeId('v')
      upd((st) => ({ ...st, vroles: [...st.vroles, { ...r, id }] }), `Volunteer role published: ${r.name}`, 'volunteer')
      withSbOrg((orgId) => sbAddVRole(orgId, id, r))
      void syncApi('/api/volunteer-roles', 'POST', { id, ...r })
    },
    addVolunteer: (v: Omit<D.Volunteer, 'id' | 'joined'>) => {
      const id = makeId('u')
      const nextVolunteers = [{ ...v, id, joined: today() }, ...s.volunteers]
      upd((st) => ({ ...st, volunteers: [{ ...v, id, joined: today() }, ...st.volunteers] }), `${v.name} added to the volunteer directory`, 'volunteer')
      withSbOrg((oid) => sbSaveVolunteerDirectory(oid, nextVolunteers))
      void syncApi('/api/volunteers', 'POST', { id, ...v })
    },
    // ----- logistics
    addTask: (t: Omit<D.Task, 'id'>) => {
      const id = makeId('t')
      upd((st) => ({ ...st, tasks: [{ ...t, id }, ...st.tasks] }), `Logistics task created: ${t.items}`, 'logistics')
      withSbOrg((orgId) => sbAddTask(orgId, id, t))
      void syncApi('/api/logistics', 'POST', { id, ...t })
    },
    updateTask: (id: string, patch: Partial<D.Task>) => {
      const t = s.tasks.find((x) => x.id === id)
      if (!t) return
      upd((st) => ({ ...st, tasks: st.tasks.map((x) => (x.id === id ? { ...x, ...patch } : x)) }), patch.status ? `Task “${t.items}” marked ${patch.status === 'collection' ? 'collection pending' : patch.status.replace('transit', 'in transit')}` : undefined, 'logistics')
      withSbOrg((orgId) => sbUpdateTask(orgId, id, patch))
      void syncApi(`/api/logistics/${encodeURIComponent(id)}`, 'PATCH', patch)
    },
    // ----- team / settings
    addMember: (m: Omit<D.Member, 'id'>, roleMeta?: { roleName?: string; perms?: D.Role['perms'] }) => {
      const id = makeId('m')
      const roleObj = s.roles.find((r) => r.id === m.roleId)
      const perms = roleMeta?.perms ?? roleObj?.perms
      const roleName = roleMeta?.roleName || roleObj?.name || m.roleId
      const appUrl = typeof window !== 'undefined' ? window.location.origin : ''
      upd((st) => ({ ...st, members: [...st.members, { ...m, id }] }), `${m.name || m.email} invited to the workspace`, 'team')
      runSbThenSync(
        (orgId) => sbAddMember(orgId, id, m, perms),
        () => void syncApi('/api/members', 'POST', { id, ...m, orgName: s.org.name, roleName, inviterName: currentUser?.name || s.org.name, appUrl }),
      )
    },
    updateMember: (id: string, patch: Partial<D.Member>, text?: string) => {
      const rolePerms = patch.roleId ? s.roles.find((r) => r.id === patch.roleId)?.perms : undefined
      upd((st) => ({ ...st, members: st.members.map((m) => (m.id === id ? { ...m, ...patch } : m)) }), text, 'team')
      withSbOrg((orgId) => sbUpdateMember(orgId, id, patch, rolePerms))
      void syncApi(`/api/members/${encodeURIComponent(id)}`, 'PATCH', { ...patch, activityText: text })
    },
    removeMember: (id: string) => {
      const m = s.members.find((x) => x.id === id)
      if (!m) return
      upd((st) => ({ ...st, members: st.members.filter((x) => x.id !== id) }), `${m.name || m.email} removed from the workspace`, 'team')
      withSbOrg((orgId) => sbRemoveMember(orgId, id))
      void syncApi(`/api/members/${encodeURIComponent(id)}`, 'DELETE')
    },
    setPerm: (roleId: string, mod: string, v: 'none' | 'view' | 'manage') => {
      const nextRoles = s.roles.map((r) => (r.id === roleId ? { ...r, perms: { ...r.perms, [mod]: v } } : r))
      upd((st) => ({ ...st, roles: st.roles.map((r) => (r.id === roleId ? { ...r, perms: { ...r.perms, [mod]: v } } : r)) }))
      withSbOrg((oid) => sbSaveRoles(oid, nextRoles))
      void syncApi(`/api/roles/${encodeURIComponent(roleId)}/permissions`, 'PATCH', { module: mod, level: v })
    },
    addRole: (name: string, desc: string, defaultPerms?: D.Role['perms']) => {
      const id = 'role' + Math.random().toString(36).slice(2, 6)
      const perms = defaultPerms
        ? { ...(Object.fromEntries(D.MODULES.map((m) => [m, 'none'])) as D.Role['perms']), ...defaultPerms }
        : (Object.fromEntries(D.MODULES.map((m) => [m, 'none'])) as D.Role['perms'])
      const nextRole: D.Role = { id, name, desc, perms }
      const nextRoles = [...s.roles, nextRole]
      upd((st) => ({ ...st, roles: [...st.roles, nextRole] }), `Custom role created: ${name}`, 'team')
      withSbOrg((oid) => sbSaveRoles(oid, nextRoles))
      void syncApi('/api/roles', 'POST', { id, name, desc })
      return id
    },
    setProgrammeFunding: (programmeId: string, cfg: D.EventFunding | null) => {
      const nextProgrammeFunding = { ...(s.org.programmeFunding || {}) }
      if (cfg && Number(cfg.target) > 0) {
        nextProgrammeFunding[programmeId] = { target: Number(cfg.target), tracking: cfg.tracking, note: cfg.note || '' }
      } else {
        delete nextProgrammeFunding[programmeId]
      }
      upd((st) => ({ ...st, org: { ...st.org, programmeFunding: nextProgrammeFunding } }), 'Updated programme monetary goal', 'money')
      withSbOrg((oid) => sbUpdateOrg(oid, { programmeFunding: nextProgrammeFunding }))
      void syncApi('/api/org', 'PATCH', { programmeFunding: nextProgrammeFunding })
    },
    applyEventsFunding: (eventIds: string[], cfg: D.EventFunding) => {
      if (!eventIds.length || !(Number(cfg.target) > 0)) return
      const nextEventFunding = { ...(s.org.eventFunding || {}) }
      for (const eid of eventIds) {
        nextEventFunding[eid] = { target: Number(cfg.target), tracking: cfg.tracking, note: cfg.note || '' }
      }
      upd((st) => ({
        ...st,
        org: { ...st.org, eventFunding: nextEventFunding },
        events: st.events.map((e) =>
          eventIds.includes(e.id) ? { ...e, fundingTarget: Number(cfg.target), fundingTracking: cfg.tracking, fundingNote: cfg.note || '' } : e,
        ),
      }), `Set monetary goal across ${eventIds.length} upcoming events`, 'money')
      withSbOrg((oid) => sbUpdateOrg(oid, { eventFunding: nextEventFunding }))
      void syncApi('/api/org', 'PATCH', { eventFunding: nextEventFunding })
    },
    updateOrg: (patch: Partial<typeof D.ORG>) => {
      const created = ensureSbOrg(patch)
      upd((st) => ({ ...st, org: { ...st.org, ...patch } }), 'Organisation profile updated', 'team')
      if (!created) {
        withSbOrg((orgId) => sbUpdateOrg(orgId, patch))
      }
      void syncApi('/api/org', 'PATCH', patch)
    },
  }
}
const st_name = (s: State, vid: string) => s.volunteers.find((v) => v.id === vid)?.name ?? 'Volunteer'

export type Store = ReturnType<typeof build>
const gStore = globalThis as { __IFTARLINK_STORE_CTX__?: ReturnType<typeof createContext<Store | null>> }
const Ctx = (gStore.__IFTARLINK_STORE_CTX__ ??= createContext<Store | null>(null))
export function StoreProvider({ children }: { children: ReactNode }) {
  const [s, setS] = useState<State>(initial)
  const [isDemo, setIsDemo] = useState<boolean>(false)
  const [authReady, setAuthReady] = useState<boolean>(!isSupabaseEnabled)
  const [currentUser, setCurrentUser] = useState<{ name: string; email: string } | null>(null)
  const [orgId, setOrgId] = useState<string | null>(null)
  const sbOrgIdRef = useRef<string | null>(null)
  const sbUserRef = useRef<boolean>(false)
  const orgPromiseRef = useRef<Promise<string | null> | null>(null)
  const sbQueueRef = useRef<Promise<void>>(Promise.resolve())
  const set = useCallback((f: (s: State) => State) => setS(f), [])

  const withSbOrg = useCallback((fn: (orgId: string) => Promise<void> | void) => {
    if (!isSupabaseEnabled) return
    sbQueueRef.current = sbQueueRef.current
      .then(async () => {
        let oid = sbOrgIdRef.current
        if (!oid && orgPromiseRef.current) oid = await orgPromiseRef.current
        if (!oid && sbUserRef.current) {
          orgPromiseRef.current = bootstrapOrganisation({ name: 'My Organisation' }).then((id) => {
            if (id) {
              sbOrgIdRef.current = id
              setOrgId(id)
            }
            return id
          })
          oid = await orgPromiseRef.current
        }
        if (oid) await fn(oid)
      })
      .catch((err) => {
        console.warn('[withSbOrg]', err)
      })
  }, [])

  const makeId = useCallback((prefix: string) => {
    if (sbOrgIdRef.current || sbUserRef.current || orgPromiseRef.current) return newUuid()
    return prefix + Math.random().toString(36).slice(2, 8)
  }, [])

  const ensureSbOrg = useCallback((patch: Partial<typeof D.ORG>) => {
    if (!isSupabaseEnabled || !sbUserRef.current || sbOrgIdRef.current || orgPromiseRef.current) return false
    orgPromiseRef.current = bootstrapOrganisation(patch).then((id) => {
      if (id) {
        sbOrgIdRef.current = id
        setOrgId(id)
      }
      return id
    })
    return true
  }, [])

  const flushPending = useCallback(async () => {
    if (orgPromiseRef.current) await orgPromiseRef.current.catch(() => null)
    await sbQueueRef.current.catch(() => null)
  }, [])

  const refreshWorkspace = useCallback(async () => {
    if (!isSupabaseEnabled) return
    await sbQueueRef.current.catch(() => null)
    if (orgPromiseRef.current) await orgPromiseRef.current.catch(() => null)
    let oid = sbOrgIdRef.current
    let ctxUser: { name: string; email: string } | null = null
    if (!oid) {
      const ctx = await getAuthenticatedOrgContext().catch(() => null)
      if (ctx) {
        sbUserRef.current = true
        ctxUser = { name: ctx.name, email: ctx.email }
        if (ctx.orgId) {
          oid = ctx.orgId
          sbOrgIdRef.current = oid
          setOrgId(oid)
        }
      }
    }
    if (oid) {
      const remote = await fetchSupabaseWorkspace(oid).catch(() => null)
      if (remote) setS(remote)
    }
    if (ctxUser) setCurrentUser(ctxUser)
  }, [])

  useEffect(() => {
    if (!isSupabaseEnabled || !orgId) return
    let lastSync = 0
    const syncNow = () => {
      if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return
      const now = Date.now()
      if (now - lastSync < 15_000) return
      lastSync = now
      void refreshWorkspace()
    }
    const onVis = () => {
      if (document.visibilityState === 'visible') syncNow()
    }
    const onFocus = () => syncNow()
    document.addEventListener('visibilitychange', onVis)
    window.addEventListener('focus', onFocus)
    const timer = window.setInterval(syncNow, 45_000)
    return () => {
      document.removeEventListener('visibilitychange', onVis)
      window.removeEventListener('focus', onFocus)
      window.clearInterval(timer)
    }
  }, [orgId, refreshWorkspace])

  useEffect(() => {
    let active = true
    const hydrate = async () => {
      try {
        if (isSupabaseEnabled && supabase) {
          if (orgPromiseRef.current) await orgPromiseRef.current.catch(() => null)
          await sbQueueRef.current.catch(() => null)
          const ctx = await getAuthenticatedOrgContext().catch(() => null)
          if (!active) return
          if (ctx) {
            sbUserRef.current = true
            setIsDemo(false)
            if (ctx.orgId) {
              sbOrgIdRef.current = ctx.orgId
              setOrgId(ctx.orgId)
              const remote = await fetchSupabaseWorkspace(ctx.orgId)
              if (active && remote) setS(remote)
            } else if (!orgPromiseRef.current) {
              sbOrgIdRef.current = null
              setOrgId(null)
              setS(initial())
            }
            if (active) setCurrentUser({ name: ctx.name, email: ctx.email })
          } else {
            sbUserRef.current = false
            sbOrgIdRef.current = null
            setOrgId(null)
            setIsDemo(false)
          }
        }
      } finally {
        if (active) setAuthReady(true)
      }
    }

    void hydrate()
    const sub = supabase?.auth.onAuthStateChange((_event, session) => {
      sbUserRef.current = Boolean(session?.user)
      if (!session?.user) {
        sbOrgIdRef.current = null
        setOrgId(null)
        setCurrentUser(null)
        setS(initial())
      }
      window.setTimeout(() => {
        if (active) void hydrate()
      }, 0)
    })
    return () => {
      active = false
      sub?.data.subscription.unsubscribe()
    }
  }, [])

  const wrappedEnsureSbOrg = useCallback((patch: Partial<typeof D.ORG>) => {
    if (patch.name && patch.name.trim()) setIsDemo(false)
    return ensureSbOrg(patch)
  }, [ensureSbOrg])

  const store = useMemo(
    () => build(s, set, withSbOrg, makeId, wrappedEnsureSbOrg, refreshWorkspace, flushPending, orgId, isDemo, authReady, currentUser, setCurrentUser),
    [s, set, withSbOrg, makeId, wrappedEnsureSbOrg, refreshWorkspace, flushPending, orgId, isDemo, authReady, currentUser],
  )
  return <Ctx.Provider value={store}>{children}</Ctx.Provider>
}
export const useOptionalStore = () => useContext(Ctx)
export const useStore = () => useContext(Ctx)!
