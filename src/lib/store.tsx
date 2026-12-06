import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import * as D from './data'
import { apiFetch, syncApi } from './api'

type State = {
  org: typeof D.ORG; programmes: D.Programme[]; events: D.IftarEvent[]; requirements: D.Requirement[]
  contributions: D.Contribution[]; sponsorships: D.Sponsorship[]; financials: D.Financial[]
  vroles: D.VRole[]; volunteers: D.Volunteer[]; signups: D.Signup[]; tasks: D.Task[]
  activity: D.Activity[]; members: D.Member[]; roles: D.Role[]
}
const initial = (): State => structuredClone({
  org: D.ORG, programmes: D.programmes, events: D.events, requirements: D.requirements, contributions: D.contributions,
  sponsorships: D.sponsorships, financials: D.financials, vroles: D.vroles, volunteers: D.volunteers, signups: D.signups,
  tasks: D.tasks, activity: D.activity, members: D.members, roles: D.roles,
})

export interface ReqStats { pledged: number; received: number; stillNeeded: number; surplus: number; toReceive: number }

function build(s: State, set: (f: (s: State) => State) => void) {
  const log = (text: string, kind: D.Activity['kind']) => (st: State): State => ({ ...st, activity: [{ id: 'a' + Math.random(), text, time: 'Just now', kind }, ...st.activity] })
  const upd = (f: (s: State) => State, text?: string, kind?: D.Activity['kind']) => set((st) => (text ? log(text, kind!)(f(st)) : f(st)))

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
    const role = s.vroles.find((r) => r.id === roleId)!
    const confirmed = sg.filter((x) => x.status === 'confirmed' || x.status === 'attended').length
    const pending = sg.filter((x) => x.status === 'submitted').length
    return { confirmed, pending, needed: role.needed, gap: Math.max(role.needed - confirmed, 0) }
  }
  const eventVolunteers = (eventId: string) => {
    const rs = s.vroles.filter((r) => r.eventId === eventId)
    const fills = rs.map((r) => roleFill(r.id))
    return { needed: fills.reduce((a, f) => a + f.needed, 0), confirmed: fills.reduce((a, f) => a + f.confirmed, 0), pending: fills.reduce((a, f) => a + f.pending, 0) }
  }

  return {
    ...s, statsFor, eventReqs, eventSummary, roleFill, eventVolunteers,
    eventName: (id: string) => s.events.find((e) => e.id === id)?.name ?? 'Whole programme',
    // ----- contributions
    addPledge: (p: { reqId: string; who: string; phone: string; qty: number; source: 'public' | 'organiser'; delivery?: string; anonymous?: boolean; autoConfirm?: boolean; received?: number }) => {
      const req = s.requirements.find((r) => r.id === p.reqId)!
      const newId = 'c' + Math.random().toString(36).slice(2, 8)
      upd((st) => ({ ...st, contributions: [...st.contributions, { id: newId, reqId: p.reqId, eventId: req.eventId, who: p.who, phone: p.phone, qty: p.qty, received: p.received ?? 0, status: p.autoConfirm ? 'confirmed' : 'submitted', source: p.source, created: D.TODAY, note: '', delivery: p.delivery ?? 'Drop-off at the centre', anonymous: !!p.anonymous }] }),
        `New ${p.source === 'public' ? 'public ' : ''}pledge: ${p.qty} ${req.unit} of ${req.item} for ${s.events.find((e) => e.id === req.eventId)?.name}`, 'pledge')
      void syncApi('/api/contributions', 'POST', { id: newId, ...p })
      return newId
    },
    updateContribution: (id: string, patch: Partial<D.Contribution>, text?: string) => {
      upd((st) => ({ ...st, contributions: st.contributions.map((c) => (c.id === id ? { ...c, ...patch } : c)) }), text, 'receipt')
      void syncApi(`/api/contributions/${encodeURIComponent(id)}`, 'PATCH', { ...patch, activityText: text })
    },
    recordReceipt: (id: string, qty: number) => {
      const c = s.contributions.find((x) => x.id === id)!
      const r = s.requirements.find((x) => x.id === c.reqId)!
      upd((st) => ({ ...st, contributions: st.contributions.map((x) => (x.id === id ? { ...x, received: x.received + qty, qty: Math.max(x.qty, x.received + qty), status: x.status === 'submitted' ? 'confirmed' : x.status } : x)) }), `Recorded receipt of ${qty} ${r.unit} of ${r.item} for ${s.events.find((e) => e.id === r.eventId)?.name}`, 'receipt')
      void syncApi(`/api/contributions/${encodeURIComponent(id)}/receipt`, 'POST', { qty })
    },
    addRequirement: (r: Omit<D.Requirement, 'id'>) => {
      const id = 'r' + Math.random().toString(36).slice(2, 8)
      upd((st) => ({ ...st, requirements: [...st.requirements, { ...r, id }] }), `Added requirement: ${r.required} ${r.unit} of ${r.item}`, 'event')
      void syncApi('/api/requirements', 'POST', { id, ...r })
    },
    updateRequirement: (id: string, patch: Partial<D.Requirement>) => {
      const old = s.requirements.find((r) => r.id === id)!
      const flagged = patch.required !== undefined && patch.required !== old.required ? s.contributions.filter((c) => c.reqId === id && c.status !== 'withdrawn').length : 0
      upd((st) => ({ ...st, requirements: st.requirements.map((r) => (r.id === id ? { ...r, ...patch } : r)) }), `${old.item} requirement changed${patch.required !== undefined ? `: ${old.required} → ${patch.required} ${old.unit}` : ''}. ${flagged ? `${flagged} existing pledges kept and flagged for review` : 'Existing pledges kept'}`, 'event')
      void syncApi(`/api/requirements/${encodeURIComponent(id)}`, 'PATCH', patch)
      return flagged
    },
    removeRequirement: (id: string) => {
      upd((st) => ({ ...st, requirements: st.requirements.filter((r) => r.id !== id) }))
      void syncApi(`/api/requirements/${encodeURIComponent(id)}`, 'DELETE')
    },
    addFinancial: (f: Omit<D.Financial, 'id'>) => {
      const id = 'f' + Math.random().toString(36).slice(2, 8)
      upd((st) => ({ ...st, financials: [{ ...f, id }, ...st.financials] }), f.status === 'received' ? `${f.method === 'bank' ? 'Bank transfer' : 'Cash'} of ₦${f.amount.toLocaleString()} recorded as received` : `Expected contribution of ₦${f.amount.toLocaleString()} noted (not yet received)`, 'money')
      void syncApi('/api/financials', 'POST', { id, ...f })
    },
    updateFinancial: (id: string, patch: Partial<D.Financial>) => {
      upd((st) => ({ ...st, financials: st.financials.map((f) => (f.id === id ? { ...f, ...patch } : f)) }), patch.status === 'received' ? 'Expected contribution confirmed as received' : undefined, 'money')
      void syncApi(`/api/financials/${encodeURIComponent(id)}`, 'PATCH', patch)
    },
    // ----- sponsorships
    addSponsorship: (sp: Omit<D.Sponsorship, 'id'>) => {
      const id = 's' + Math.random().toString(36).slice(2, 8)
      upd((st) => ({ ...st, sponsorships: [{ ...sp, id }, ...st.sponsorships] }), `New recurring sponsorship: ${sp.item} from ${sp.sponsor}`, 'pledge')
      void syncApi('/api/sponsorships', 'POST', { id, ...sp })
    },
    recordDelivery: (spId: string, batch: string, actualTotal: number, note?: string) => {
      const sp = s.sponsorships.find((x) => x.id === spId)!
      upd((st) => ({
        ...st,
        sponsorships: st.sponsorships.map((x) => {
          if (x.id !== spId) return x
          const group = x.entries.filter((e) => e.batch === batch && e.status !== 'cancelled')
          const exp = group.reduce((a, e) => a + e.qty, 0)
          return {
            ...x,
            changes: note?.trim() ? [{ date: D.TODAY, text: `Delivery ${D.fmtDate(batch)}: ${note.trim()}` }, ...x.changes] : x.changes,
            entries: x.entries.map((e) => {
              if (e.batch !== batch || e.status === 'cancelled') return e
              const a = Math.round((e.qty * actualTotal) / Math.max(exp, 1))
              return { ...e, actual: a, status: a >= e.qty ? 'received' : a > 0 ? 'partial' : 'missed' }
            }),
          }
        }),
      }), `Recorded delivery from ${sp.sponsor}: ${actualTotal} ${sp.unit} of ${sp.item}`, 'receipt')
      void syncApi(`/api/sponsorships/${encodeURIComponent(spId)}/deliveries`, 'POST', { batch, actualTotal, note })
    },
    updateSponsorship: (id: string, patch: Partial<D.Sponsorship>, change?: string) => upd((st) => ({
      ...st, sponsorships: st.sponsorships.map((x) => (x.id === id ? { ...x, ...patch, changes: change ? [{ date: D.TODAY, text: change }, ...x.changes] : x.changes } : x)),
    }), change, 'pledge'),
    // ----- events
    addEvent: (e: Omit<D.IftarEvent, 'id'>, copyFrom?: string, copyRoles?: boolean, copyReqs = true) => {
      const id = 'e' + Math.random().toString(36).slice(2, 7)
      upd((st) => {
        const copied = copyFrom && copyReqs ? st.requirements.filter((r) => r.eventId === copyFrom).map((r) => ({ ...r, id: 'r' + Math.random(), eventId: id })) : []
        const roles = copyFrom && copyRoles ? st.vroles.filter((r) => r.eventId === copyFrom).map((r) => ({ ...r, id: 'v' + Math.random(), eventId: id })) : []
        return { ...st, events: [...st.events, { ...e, id }].sort((a, b) => a.date.localeCompare(b.date)), requirements: [...st.requirements, ...copied], vroles: [...st.vroles, ...roles] }
      }, `Event created: ${e.name}`, 'event')
      void syncApi('/api/events', 'POST', { event: { ...e, id }, copyFrom, copyRoles, copyReqs })
      return id
    },
    updateEvent: (id: string, patch: Partial<D.IftarEvent>) => {
      const old = s.events.find((e) => e.id === id)!
      const affected = patch.date && patch.date !== old.date ? s.contributions.filter((c) => c.eventId === id && c.status !== 'withdrawn').length : 0
      upd((st) => ({ ...st, events: st.events.map((e) => (e.id === id ? { ...e, ...patch } : e)) }), `${old.name} updated${affected ? `. ${affected} pledges flagged for review` : ''}`, 'event')
      void syncApi(`/api/events/${encodeURIComponent(id)}`, 'PATCH', patch)
      return affected
    },
    addProgramme: (p: Omit<D.Programme, 'id'>) => {
      const id = 'p' + Math.random().toString(36).slice(2, 6)
      upd((st) => ({ ...st, programmes: [{ ...p, id }, ...st.programmes] }), `Programme created: ${p.name}`, 'event')
      void syncApi('/api/programmes', 'POST', { id, ...p })
      return id
    },
    updateProgramme: (id: string, patch: Partial<D.Programme>) => {
      const old = s.programmes.find((p) => p.id === id)
      upd((st) => ({ ...st, programmes: st.programmes.map((p) => (p.id === id ? { ...p, ...patch } : p)) }), `Programme updated: ${patch.name ?? old?.name ?? ''}`, 'event')
      void syncApi(`/api/programmes/${encodeURIComponent(id)}`, 'PATCH', patch)
    },
    // ----- volunteers
    addVolunteerSignup: (p: { name: string; phone: string; email?: string; roleIds: string[]; availability?: string[] }) => {
      upd((st) => {
        let vol = st.volunteers.find((v) => v.phone === p.phone)
        const volunteers = vol ? st.volunteers : [...st.volunteers, (vol = { id: 'u' + Math.random(), name: p.name, phone: p.phone, email: p.email ?? '', area: 'Lagos', availability: p.availability ?? ['Any evening'], prefs: [], joined: D.TODAY })]
        return { ...st, volunteers, signups: [...st.signups, ...p.roleIds.map((roleId) => ({ id: 's' + Math.random(), roleId, volunteerId: vol!.id, status: 'submitted' as const }))] }
      }, `${p.name} registered interest in volunteering`, 'volunteer')
      void syncApi('/api/volunteer-signups', 'POST', p)
    },
    setSignup: (id: string, status: D.Signup['status']) => {
      upd((st) => ({ ...st, signups: st.signups.map((x) => (x.id === id ? { ...x, status } : x)) }))
      void syncApi(`/api/volunteer-signups/${encodeURIComponent(id)}`, 'PATCH', { status })
    },
    assignVolunteer: (volunteerId: string, roleId: string) => {
      upd((st) => ({ ...st, signups: [...st.signups.filter((x) => !(x.roleId === roleId && x.volunteerId === volunteerId)), { id: 's' + Math.random(), roleId, volunteerId, status: 'confirmed' }] }), `${st_name(s, volunteerId)} assigned to a volunteer role`, 'volunteer')
      void syncApi('/api/volunteer-assign', 'POST', { volunteerId, roleId })
    },
    addVRole: (r: Omit<D.VRole, 'id'>) => {
      const id = 'v' + Math.random().toString(36).slice(2, 8)
      upd((st) => ({ ...st, vroles: [...st.vroles, { ...r, id }] }), `Volunteer role published: ${r.name}`, 'volunteer')
      void syncApi('/api/volunteer-roles', 'POST', { id, ...r })
    },
    addVolunteer: (v: Omit<D.Volunteer, 'id' | 'joined'>) => {
      const id = 'u' + Math.random().toString(36).slice(2, 8)
      upd((st) => ({ ...st, volunteers: [{ ...v, id, joined: D.TODAY }, ...st.volunteers] }), `${v.name} added to the volunteer directory`, 'volunteer')
      void syncApi('/api/volunteers', 'POST', { id, ...v })
    },
    // ----- logistics
    addTask: (t: Omit<D.Task, 'id'>) => {
      const id = 't' + Math.random().toString(36).slice(2, 8)
      upd((st) => ({ ...st, tasks: [{ ...t, id }, ...st.tasks] }), `Logistics task created: ${t.items}`, 'logistics')
      void syncApi('/api/logistics', 'POST', { id, ...t })
    },
    updateTask: (id: string, patch: Partial<D.Task>) => {
      const t = s.tasks.find((x) => x.id === id)!
      upd((st) => ({ ...st, tasks: st.tasks.map((x) => (x.id === id ? { ...x, ...patch } : x)) }), patch.status ? `Task “${t.items}” marked ${patch.status === 'collection' ? 'collection pending' : patch.status.replace('transit', 'in transit')}` : undefined, 'logistics')
      void syncApi(`/api/logistics/${encodeURIComponent(id)}`, 'PATCH', patch)
    },
    // ----- team / settings
    addMember: (m: Omit<D.Member, 'id'>) => {
      const id = 'm' + Math.random().toString(36).slice(2, 8)
      upd((st) => ({ ...st, members: [...st.members, { ...m, id }] }), `${m.name || m.email} invited to the workspace`, 'team')
      void syncApi('/api/members', 'POST', { id, ...m })
    },
    updateMember: (id: string, patch: Partial<D.Member>, text?: string) => {
      upd((st) => ({ ...st, members: st.members.map((m) => (m.id === id ? { ...m, ...patch } : m)) }), text, 'team')
      void syncApi(`/api/members/${encodeURIComponent(id)}`, 'PATCH', { ...patch, activityText: text })
    },
    removeMember: (id: string) => {
      const m = s.members.find((x) => x.id === id)!
      upd((st) => ({ ...st, members: st.members.filter((x) => x.id !== id) }), `${m.name || m.email} removed from the workspace`, 'team')
      void syncApi(`/api/members/${encodeURIComponent(id)}`, 'DELETE')
    },
    setPerm: (roleId: string, mod: string, v: 'none' | 'view' | 'manage') => {
      upd((st) => ({ ...st, roles: st.roles.map((r) => (r.id === roleId ? { ...r, perms: { ...r.perms, [mod]: v } } : r)) }))
      void syncApi(`/api/roles/${encodeURIComponent(roleId)}/permissions`, 'PATCH', { module: mod, level: v })
    },
    addRole: (name: string, desc: string) => {
      const id = 'role' + Math.random().toString(36).slice(2, 6)
      upd((st) => ({ ...st, roles: [...st.roles, { id, name, desc, perms: Object.fromEntries(D.MODULES.map((m) => [m, 'none'])) as D.Role['perms'] }] }), `Custom role created: ${name}`, 'team')
      void syncApi('/api/roles', 'POST', { id, name, desc })
    },
    updateOrg: (patch: Partial<typeof D.ORG>) => {
      upd((st) => ({ ...st, org: { ...st.org, ...patch } }), 'Organisation profile updated', 'team')
      void syncApi('/api/org', 'PATCH', patch)
    },
  }
}
const st_name = (s: State, vid: string) => s.volunteers.find((v) => v.id === vid)?.name ?? 'Volunteer'

export type Store = ReturnType<typeof build>
const Ctx = createContext<Store | null>(null)
export function StoreProvider({ children }: { children: ReactNode }) {
  const [s, setS] = useState<State>(initial)
  const set = useCallback((f: (s: State) => State) => setS(f), [])
  useEffect(() => {
    let active = true
    apiFetch<State>('/api/workspace')
      .then((remote) => {
        if (active && remote?.org) setS(remote)
      })
      .catch(() => {
        // Offline / static build fallback keeps seeded demo state active
      })
    return () => {
      active = false
    }
  }, [])
  const store = useMemo(() => build(s, set), [s, set])
  return <Ctx.Provider value={store}>{children}</Ctx.Provider>
}
export const useStore = () => useContext(Ctx)!
