import * as D from './data'
import { supabase } from './supabase'

export type WorkspaceState = {
  org: typeof D.ORG
  programmes: D.Programme[]
  events: D.IftarEvent[]
  requirements: D.Requirement[]
  contributions: D.Contribution[]
  sponsorships: D.Sponsorship[]
  financials: D.Financial[]
  vroles: D.VRole[]
  volunteers: D.Volunteer[]
  signups: D.Signup[]
  tasks: D.Task[]
  activity: D.Activity[]
  members: D.Member[]
  roles: D.Role[]
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
export const isUuid = (v?: string | null) => Boolean(v && UUID_RE.test(v))

export function newUuid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16)
  })
}

export async function getAuthenticatedOrgContext(): Promise<{ userId: string; email: string; name: string; orgId: string | null } | null> {
  if (!supabase) return null
  const { data } = await supabase.auth.getUser()
  const user = data?.user
  if (!user) return null

  const email = user.email || ''
  const name = (user.user_metadata?.full_name as string | undefined) || email.split('@')[0] || 'Organiser'

  // Ensure profile row exists
  await supabase.from('profiles').upsert({ id: user.id, full_name: name, email }, { onConflict: 'id' })

  // Claim any pending committee invite matching this signed-in user's email
  try {
    await supabase.rpc('accept_pending_invitations')
  } catch {
    // RPC optional until schema migration is applied
  }

  const { data: member } = await supabase
    .from('organisation_members')
    .select('organisation_id')
    .eq('user_id', user.id)
    .eq('status', 'active')
    .limit(1)
    .maybeSingle()

  return { userId: user.id, email, name, orgId: (member?.organisation_id as string | undefined) ?? null }
}

export async function bootstrapOrganisation(patch: Partial<typeof D.ORG>): Promise<string | null> {
  if (!supabase) return null
  const ctx = await getAuthenticatedOrgContext()
  if (!ctx) return null
  if (ctx.orgId) {
    await sbUpdateOrg(ctx.orgId, patch)
    return ctx.orgId
  }

  const name = (patch.name || 'My Mosque').trim()
  const slug =
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') +
    '-' +
    Math.random().toString(36).slice(2, 6)

  const orgId = newUuid()
  const { error: orgErr } = await supabase.from('organisations').insert({
    id: orgId,
    name,
    slug,
    address: patch.address || '',
    city: patch.city || 'Lagos',
    country: patch.country || 'Nigeria',
    phone: patch.phone || '',
    email: patch.email || ctx.email,
    timezone: patch.timezone || 'Africa/Lagos',
    currency: patch.currency || 'NGN',
    locale: patch.locale || 'en-NG',
    plan_tier: 'free',
    plan_status: 'active',
    verification_status: 'in_review',
    bank_details: {
      ...(patch.bank || {}),
      ...(patch.logoUrl ? { logoUrl: patch.logoUrl } : {}),
      ...(patch.flyerUrl ? { flyerUrl: patch.flyerUrl } : {}),
      ...(patch.eventFlyers ? { eventFlyers: patch.eventFlyers } : {}),
      ...(patch.eventFunding ? { eventFunding: patch.eventFunding } : {}),
      ...(patch.programmeFunding ? { programmeFunding: patch.programmeFunding } : {}),
      ...(patch.verificationProof ? { verificationProof: patch.verificationProof } : {}),
    },
  })
  if (orgErr) {
    console.warn('[supabase bootstrapOrganisation]', orgErr.message)
    return null
  }

  const allManage = Object.fromEntries(D.MODULES.map((m) => [m, 'manage']))
  const { error: memErr } = await supabase.from('organisation_members').insert({
    organisation_id: orgId,
    user_id: ctx.userId,
    name: ctx.name,
    email: ctx.email,
    role_key: 'owner',
    role_name: 'Administrator',
    permissions: allManage,
    modules: D.MODULES,
    status: 'active',
  })
  if (memErr) {
    console.warn('[supabase bootstrapOrganisation member]', memErr.message)
    return null
  }
  return orgId
}

export async function fetchSupabaseWorkspace(orgId: string): Promise<WorkspaceState | null> {
  if (!supabase || !isUuid(orgId)) return null

  const [orgRes, progRes, evRes, reqRes, contribRes, delivRes, vroleRes, sigRes, taskRes, memRes, actRes] = await Promise.all([
    supabase.from('organisations').select('*').eq('id', orgId).maybeSingle(),
    supabase.from('ramadan_programmes').select('*').eq('organisation_id', orgId).order('start_date', { ascending: false }),
    supabase.from('iftar_events').select('*').eq('organisation_id', orgId).order('event_date', { ascending: true }),
    supabase.from('food_requirements').select('*').eq('organisation_id', orgId),
    supabase.from('contributions').select('*').eq('organisation_id', orgId).order('created_at', { ascending: false }),
    supabase.from('contribution_deliveries').select('*').eq('organisation_id', orgId).order('scheduled_date', { ascending: true }),
    supabase.from('volunteer_roles').select('*').eq('organisation_id', orgId),
    supabase.from('volunteer_signups').select('*').eq('organisation_id', orgId),
    supabase.from('logistics_tasks').select('*').eq('organisation_id', orgId).order('created_at', { ascending: false }),
    supabase.from('organisation_members').select('*').eq('organisation_id', orgId),
    supabase.from('activity_logs').select('*').eq('organisation_id', orgId).order('created_at', { ascending: false }).limit(50),
  ])

  if (!orgRes.data) return null
  const o = orgRes.data

  const bd = o.bank_details && typeof o.bank_details === 'object' ? (o.bank_details as Record<string, unknown>) : {}
  const eventFlyers = (bd.eventFlyers && typeof bd.eventFlyers === 'object' ? bd.eventFlyers : {}) as Record<string, string>
  const eventFunding = (bd.eventFunding && typeof bd.eventFunding === 'object' ? bd.eventFunding : {}) as Record<string, D.EventFunding>
  const programmeFunding = (bd.programmeFunding && typeof bd.programmeFunding === 'object' ? bd.programmeFunding : {}) as Record<string, D.EventFunding>
  const vp = (bd.verificationProof && typeof bd.verificationProof === 'object' ? bd.verificationProof : {}) as Partial<typeof D.ORG.verificationProof>
  const rawNotifs = (bd.notifPrefs && typeof bd.notifPrefs === 'object' ? bd.notifPrefs : {}) as Partial<NonNullable<typeof D.ORG.notifPrefs>>

  const org: typeof D.ORG = {
    name: o.name || '',
    slug: o.slug || '',
    address: o.address || '',
    city: o.city || 'Lagos',
    country: o.country || 'Nigeria',
    phone: o.phone || '',
    email: o.email || '',
    timezone: o.timezone || 'Africa/Lagos',
    currency: o.currency || 'NGN',
    locale: o.locale || 'en-NG',
    logoUrl: (bd.logoUrl as string | undefined) || '',
    flyerUrl: (bd.flyerUrl as string | undefined) || '',
    eventFlyers,
    eventFunding,
    programmeFunding,
    verificationProof: { ...D.ORG.verificationProof, ...vp },
    notifPrefs: { ...D.ORG.notifPrefs!, ...rawNotifs },
    plan: {
      tier: (o.plan_tier || 'free') as 'free' | 'pro' | 'enterprise',
      status: (o.plan_status || 'active') as 'active' | 'trial' | 'sponsored',
      sponsoredBy: o.sponsored_by || null,
    },
    verification: (o.verification_status || 'in_review') as 'unverified' | 'in_review' | 'verified',
    bank: { bank: (bd.bank as string | undefined) || '', name: (bd.name as string | undefined) || '', number: (bd.number as string | undefined) || '' },
  }

  const programmes: D.Programme[] = (progRes.data || []).map((p) => ({
    id: p.id,
    name: p.name,
    season: p.season,
    start: p.start_date,
    end: p.end_date,
    status: p.status,
    notes: p.notes || '',
  }))

  const events: D.IftarEvent[] = (evRes.data || []).map((e) => {
    const fund = eventFunding[e.id]
    return {
      id: e.id,
      programmeId: e.programme_id,
      name: e.name,
      day: e.day_number,
      date: e.event_date,
      time: e.serve_time,
      venue: e.venue,
      expected: e.expected_guests,
      status: e.status,
      deadline: e.deadline || '',
      contact: e.contact || '',
      notes: e.notes || '',
      pattern: e.pattern || 'alternate',
      flyerUrl: eventFlyers[e.id] || '',
      fundingTarget: fund?.target,
      fundingTracking: fund?.tracking,
      fundingNote: fund?.note,
    }
  })

  const requirements: D.Requirement[] = (reqRes.data || []).map((r) => ({
    id: r.id,
    eventId: r.event_id,
    item: r.item,
    category: r.category,
    required: Number(r.required_qty),
    unit: r.unit,
    notes: r.notes || '',
  }))

  const allContribs = contribRes.data || []
  const contributions: D.Contribution[] = allContribs
    .filter((c) => c.kind === 'item')
    .map((c) => ({
      id: c.id,
      reqId: c.requirement_id,
      eventId: c.event_id,
      who: c.contributor_name,
      phone: c.contributor_phone || '',
      qty: Number(c.pledged_qty),
      received: Number(c.received_qty),
      status: c.status,
      source: c.source,
      created: String(c.created_at || D.TODAY).slice(0, 10),
      note: c.notes || '',
      delivery: c.delivery_preference || 'Drop-off at the centre',
      anonymous: Boolean(c.is_anonymous),
    }))

  const financials: D.Financial[] = allContribs
    .filter((c) => c.kind === 'financial')
    .map((c) => ({
      id: c.id,
      date: String(c.created_at || D.TODAY).slice(0, 10),
      amount: Number(c.amount_ngn),
      method: c.payment_method === 'cash' ? 'cash' : 'bank',
      status: (c.status === 'expected' || c.status === 'adjusted' ? c.status : 'received') as D.Financial['status'],
      eventId: c.event_id || 'all',
      who: c.contributor_name,
      ref: c.reference_code || '',
      note: c.notes || '',
      source: c.source === 'public' ? 'public' : 'organiser',
    }))

  const vroles: D.VRole[] = (vroleRes.data || []).map((vr) => ({
    id: vr.id,
    eventId: vr.event_id,
    name: vr.name,
    desc: vr.description || '',
    shift: vr.shift_window,
    needed: vr.required_headcount,
    location: vr.location || '',
  }))

  const volMap = new Map<string, D.Volunteer>()
  const signups: D.Signup[] = (sigRes.data || []).map((sg) => {
    const vKey = sg.volunteer_phone || sg.id
    if (!volMap.has(vKey)) {
      volMap.set(vKey, {
        id: vKey,
        name: sg.volunteer_name,
        phone: sg.volunteer_phone,
        email: sg.volunteer_email || '',
        area: sg.area || 'Lagos',
        availability: Array.isArray(sg.availability) ? sg.availability : ['Any evening'],
        prefs: [],
        joined: String(sg.created_at || D.TODAY).slice(0, 10),
      })
    }
    return {
      id: sg.id,
      roleId: sg.role_id,
      volunteerId: vKey,
      status: sg.status,
    }
  })

  const tasks: D.Task[] = (taskRes.data || []).map((t) => ({
    id: t.id,
    eventId: t.event_id,
    items: t.items_summary,
    from: t.collection_point,
    to: t.destination_point,
    due: t.due_at ? String(t.due_at).slice(0, 16) : '',
    assignee: t.assignee_name || '',
    status: t.status,
    notes: t.notes || '',
  }))

  const members: D.Member[] = (memRes.data || []).map((m) => ({
    id: m.id,
    name: m.name || '',
    email: m.email,
    roleId: m.role_key || 'member',
    status: m.status === 'active' ? 'active' : 'invited',
    modules: Array.isArray(m.modules) ? m.modules : [],
  }))

  const activity: D.Activity[] = (actRes.data || []).map((a) => ({
    id: a.id,
    text: a.action_summary,
    time: String(a.created_at || 'Just now').slice(0, 10),
    kind: a.kind,
  }))

  const allDelivs = delivRes.data || []
  const sponsorships: D.Sponsorship[] = allContribs
    .filter((c) => c.kind === 'recurring_sponsorship')
    .map((c) => {
      let meta: Record<string, unknown> = {}
      try {
        const parsed = typeof c.notes === 'string' && c.notes.trim().startsWith('{') ? JSON.parse(c.notes) : null
        if (parsed && typeof parsed === 'object') meta = parsed as Record<string, unknown>
      } catch {
        meta = {}
      }
      const entries: D.Entry[] = allDelivs
        .filter((d) => d.contribution_id === c.id)
        .map((d) => ({
          eventId: (d.event_id as string) || '',
          qty: Number(d.expected_qty || 0),
          actual: d.actual_qty !== null && d.actual_qty !== undefined ? Number(d.actual_qty) : null,
          status: (d.receipt_status || 'expected') as D.DeliveryStatus,
          batch: String(d.batch_key || d.scheduled_date || ''),
        }))
      const mappedStatus: D.Sponsorship['status'] =
        c.status === 'changed'
          ? 'changed'
          : c.status === 'withdrawn' || c.status === 'cancelled'
            ? 'withdrawn'
            : c.status === 'received'
              ? 'completed'
              : 'active'
      return {
        id: c.id,
        sponsor: c.contributor_name || '',
        phone: c.contributor_phone || '',
        email: c.contributor_email || '',
        item: String(meta.item || 'Supplies'),
        unit: String(meta.unit || 'units'),
        category: String(meta.category || 'Staples'),
        arrangement: (meta.arrangement === 'bulk' || meta.arrangement === 'daily' || meta.arrangement === 'periodic' ? meta.arrangement : 'bulk'),
        status: mappedStatus,
        entries,
        changes: Array.isArray(meta.changes) ? (meta.changes as { date: string; text: string }[]) : [],
        note: typeof meta.note === 'string' ? meta.note : (typeof c.notes === 'string' && !c.notes.trim().startsWith('{') ? c.notes : ''),
      }
    })

  const rawDir = Array.isArray(bd.volunteerDirectory) ? (bd.volunteerDirectory as D.Volunteer[]) : []
  for (const dv of rawDir) {
    const key = dv.phone || dv.id
    if (key && !volMap.has(key)) {
      volMap.set(key, dv)
    }
  }

  const rawCustomRoles = Array.isArray(bd.customRoles) ? (bd.customRoles as D.Role[]) : []
  const rolePerms = bd.rolePerms && typeof bd.rolePerms === 'object' ? (bd.rolePerms as Record<string, D.Role['perms']>) : {}
  const baseRoles = D.roles.map((r) => (rolePerms[r.id] ? { ...r, perms: { ...r.perms, ...rolePerms[r.id] } } : r))
  const extraRoles = rawCustomRoles
    .filter((cr) => cr && cr.id && !baseRoles.some((br) => br.id === cr.id))
    .map((cr) => (rolePerms[cr.id] ? { ...cr, perms: { ...cr.perms, ...rolePerms[cr.id] } } : cr))

  return {
    org,
    programmes,
    events,
    requirements,
    contributions,
    sponsorships,
    financials,
    vroles,
    volunteers: Array.from(volMap.values()),
    signups,
    tasks,
    activity,
    members,
    roles: [...baseRoles, ...extraRoles],
  }
}

function logErr(label: string, error: { message: string } | null) {
  if (error) console.warn(`[supabase ${label}]`, error.message)
}

export async function sbUpdateOrg(orgId: string, patch: Partial<typeof D.ORG>) {
  if (!supabase || !isUuid(orgId)) return
  let nextBankDetails: Record<string, unknown> | undefined
  if (
    patch.bank !== undefined ||
    patch.logoUrl !== undefined ||
    patch.flyerUrl !== undefined ||
    patch.eventFlyers !== undefined ||
    patch.eventFunding !== undefined ||
    patch.programmeFunding !== undefined ||
    patch.verificationProof !== undefined ||
    patch.notifPrefs !== undefined
  ) {
    const { data: existing } = await supabase.from('organisations').select('bank_details').eq('id', orgId).maybeSingle()
    const prev = existing?.bank_details && typeof existing.bank_details === 'object' ? (existing.bank_details as Record<string, unknown>) : {}
    const prevFlyers = prev.eventFlyers && typeof prev.eventFlyers === 'object' ? (prev.eventFlyers as Record<string, string>) : {}
    const prevFunding = prev.eventFunding && typeof prev.eventFunding === 'object' ? (prev.eventFunding as Record<string, D.EventFunding>) : {}
    const prevProgFunding = prev.programmeFunding && typeof prev.programmeFunding === 'object' ? (prev.programmeFunding as Record<string, D.EventFunding>) : {}
    const mergedFunding = patch.eventFunding !== undefined ? { ...prevFunding, ...patch.eventFunding } : undefined
    if (mergedFunding) {
      for (const [k, v] of Object.entries(mergedFunding)) {
        if (!v || !(Number(v.target) > 0)) delete mergedFunding[k]
      }
    }
    const mergedProgFunding = patch.programmeFunding !== undefined ? { ...prevProgFunding, ...patch.programmeFunding } : undefined
    if (mergedProgFunding) {
      for (const [k, v] of Object.entries(mergedProgFunding)) {
        if (!v || !(Number(v.target) > 0)) delete mergedProgFunding[k]
      }
    }
    nextBankDetails = {
      ...prev,
      ...(patch.bank || {}),
      ...(patch.logoUrl !== undefined ? { logoUrl: patch.logoUrl } : {}),
      ...(patch.flyerUrl !== undefined ? { flyerUrl: patch.flyerUrl } : {}),
      ...(patch.eventFlyers !== undefined ? { eventFlyers: { ...prevFlyers, ...patch.eventFlyers } } : {}),
      ...(mergedFunding !== undefined ? { eventFunding: mergedFunding } : {}),
      ...(mergedProgFunding !== undefined ? { programmeFunding: mergedProgFunding } : {}),
      ...(patch.verificationProof !== undefined ? { verificationProof: patch.verificationProof } : {}),
      ...(patch.notifPrefs !== undefined ? { notifPrefs: patch.notifPrefs } : {}),
    }
  }
  const { error } = await supabase
    .from('organisations')
    .update({
      ...(patch.name !== undefined ? { name: patch.name } : {}),
      ...(patch.address !== undefined ? { address: patch.address } : {}),
      ...(patch.city !== undefined ? { city: patch.city } : {}),
      ...(patch.country !== undefined ? { country: patch.country } : {}),
      ...(patch.phone !== undefined ? { phone: patch.phone } : {}),
      ...(patch.email !== undefined ? { email: patch.email } : {}),
      ...(patch.timezone !== undefined ? { timezone: patch.timezone } : {}),
      ...(patch.currency !== undefined ? { currency: patch.currency } : {}),
      ...(patch.locale !== undefined ? { locale: patch.locale } : {}),
      ...(patch.verification === 'in_review' ? { verification_status: 'in_review' } : {}),
      ...(nextBankDetails !== undefined ? { bank_details: nextBankDetails } : {}),
    })
    .eq('id', orgId)
  logErr('updateOrg', error)
}

export async function sbAddProgramme(orgId: string, id: string, p: Omit<D.Programme, 'id'>) {
  if (!supabase || !isUuid(orgId) || !isUuid(id)) return
  const { error } = await supabase.from('ramadan_programmes').insert({
    id,
    organisation_id: orgId,
    name: p.name,
    season: p.season,
    start_date: p.start,
    end_date: p.end,
    status: p.status,
    notes: p.notes,
  })
  logErr('addProgramme', error)
}

export async function sbUpdateProgramme(orgId: string, id: string, patch: Partial<D.Programme>) {
  if (!supabase || !isUuid(orgId) || !isUuid(id)) return
  const { error } = await supabase
    .from('ramadan_programmes')
    .update({
      ...(patch.name !== undefined ? { name: patch.name } : {}),
      ...(patch.season !== undefined ? { season: patch.season } : {}),
      ...(patch.start !== undefined ? { start_date: patch.start } : {}),
      ...(patch.end !== undefined ? { end_date: patch.end } : {}),
      ...(patch.status !== undefined ? { status: patch.status } : {}),
      ...(patch.notes !== undefined ? { notes: patch.notes } : {}),
    })
    .eq('id', id)
    .eq('organisation_id', orgId)
  logErr('updateProgramme', error)
}

export async function sbAddEvent(orgId: string, id: string, e: Omit<D.IftarEvent, 'id'>) {
  if (!supabase || !isUuid(orgId) || !isUuid(id) || !isUuid(e.programmeId)) return
  const { error } = await supabase.from('iftar_events').insert({
    id,
    organisation_id: orgId,
    programme_id: e.programmeId,
    slug: `e-${id.slice(0, 8)}`,
    name: e.name,
    day_number: e.day,
    event_date: e.date,
    serve_time: e.time,
    venue: e.venue,
    expected_guests: e.expected,
    status: e.status,
    deadline: e.deadline || null,
    contact: e.contact,
    notes: e.notes,
    pattern: e.pattern,
  })
  logErr('addEvent', error)
}

export async function sbUpdateEvent(orgId: string, id: string, patch: Partial<D.IftarEvent>) {
  if (!supabase || !isUuid(orgId) || !isUuid(id)) return
  const { error } = await supabase
    .from('iftar_events')
    .update({
      ...(patch.name !== undefined ? { name: patch.name } : {}),
      ...(patch.date !== undefined ? { event_date: patch.date } : {}),
      ...(patch.time !== undefined ? { serve_time: patch.time } : {}),
      ...(patch.venue !== undefined ? { venue: patch.venue } : {}),
      ...(patch.expected !== undefined ? { expected_guests: patch.expected } : {}),
      ...(patch.status !== undefined ? { status: patch.status } : {}),
      ...(patch.deadline !== undefined ? { deadline: patch.deadline || null } : {}),
      ...(patch.contact !== undefined ? { contact: patch.contact } : {}),
      ...(patch.notes !== undefined ? { notes: patch.notes } : {}),
    })
    .eq('id', id)
    .eq('organisation_id', orgId)
  logErr('updateEvent', error)
}

export async function sbAddRequirement(orgId: string, id: string, r: Omit<D.Requirement, 'id'>) {
  if (!supabase || !isUuid(orgId) || !isUuid(id) || !isUuid(r.eventId)) return
  const { error } = await supabase.from('food_requirements').insert({
    id,
    organisation_id: orgId,
    event_id: r.eventId,
    item: r.item,
    category: r.category,
    required_qty: r.required,
    unit: r.unit,
    notes: r.notes,
  })
  logErr('addRequirement', error)
}

export async function sbUpdateRequirement(orgId: string, id: string, patch: Partial<D.Requirement>) {
  if (!supabase || !isUuid(orgId) || !isUuid(id)) return
  const { error } = await supabase
    .from('food_requirements')
    .update({
      ...(patch.item !== undefined ? { item: patch.item } : {}),
      ...(patch.category !== undefined ? { category: patch.category } : {}),
      ...(patch.required !== undefined ? { required_qty: patch.required } : {}),
      ...(patch.unit !== undefined ? { unit: patch.unit } : {}),
      ...(patch.notes !== undefined ? { notes: patch.notes } : {}),
    })
    .eq('id', id)
    .eq('organisation_id', orgId)
  logErr('updateRequirement', error)
}

export async function sbRemoveRequirement(orgId: string, id: string) {
  if (!supabase || !isUuid(orgId) || !isUuid(id)) return
  const { error } = await supabase.from('food_requirements').delete().eq('id', id).eq('organisation_id', orgId)
  logErr('removeRequirement', error)
}

export async function sbAddContribution(
  orgId: string,
  id: string,
  eventId: string,
  p: { reqId: string; who: string; phone: string; qty: number; source: 'public' | 'organiser'; delivery?: string; anonymous?: boolean; autoConfirm?: boolean; received?: number },
) {
  if (!supabase || !isUuid(orgId) || !isUuid(id) || !isUuid(p.reqId) || !isUuid(eventId)) return
  const { error } = await supabase.from('contributions').insert({
    id,
    organisation_id: orgId,
    requirement_id: p.reqId,
    event_id: eventId,
    kind: 'item',
    contributor_name: p.who,
    contributor_phone: p.phone,
    pledged_qty: p.qty,
    received_qty: p.received ?? 0,
    status: p.autoConfirm ? 'confirmed' : 'submitted',
    source: p.source,
    delivery_preference: p.delivery || 'Drop-off at the centre',
    is_anonymous: Boolean(p.anonymous),
  })
  logErr('addContribution', error)
}

export async function sbUpdateContribution(orgId: string, id: string, patch: Partial<D.Contribution>) {
  if (!supabase || !isUuid(orgId) || !isUuid(id)) return
  const { error } = await supabase
    .from('contributions')
    .update({
      ...(patch.qty !== undefined ? { pledged_qty: patch.qty } : {}),
      ...(patch.received !== undefined ? { received_qty: patch.received } : {}),
      ...(patch.status !== undefined ? { status: patch.status } : {}),
      ...(patch.note !== undefined ? { notes: patch.note } : {}),
    })
    .eq('id', id)
    .eq('organisation_id', orgId)
  logErr('updateContribution', error)
}

export async function sbAddFinancial(orgId: string, id: string, f: Omit<D.Financial, 'id'>) {
  if (!supabase || !isUuid(orgId) || !isUuid(id)) return
  const { error } = await supabase.from('contributions').insert({
    id,
    organisation_id: orgId,
    event_id: isUuid(f.eventId) ? f.eventId : null,
    kind: 'financial',
    contributor_name: f.who,
    amount_ngn: f.amount,
    payment_method: f.method,
    reference_code: f.ref,
    status: f.status,
    source: 'organiser',
    notes: f.note,
  })
  logErr('addFinancial', error)
}

export async function sbUpdateFinancial(orgId: string, id: string, patch: Partial<D.Financial>) {
  if (!supabase || !isUuid(orgId) || !isUuid(id)) return
  const { error } = await supabase
    .from('contributions')
    .update({
      ...(patch.status !== undefined ? { status: patch.status } : {}),
      ...(patch.ref !== undefined ? { reference_code: patch.ref } : {}),
      ...(patch.note !== undefined ? { notes: patch.note } : {}),
    })
    .eq('id', id)
    .eq('organisation_id', orgId)
  logErr('updateFinancial', error)
}

export async function sbAddVRole(orgId: string, id: string, r: Omit<D.VRole, 'id'>) {
  if (!supabase || !isUuid(orgId) || !isUuid(id) || !isUuid(r.eventId)) return
  const { error } = await supabase.from('volunteer_roles').insert({
    id,
    organisation_id: orgId,
    event_id: r.eventId,
    name: r.name,
    description: r.desc,
    shift_window: r.shift,
    required_headcount: r.needed,
    location: r.location,
  })
  logErr('addVRole', error)
}

export async function sbAddVolunteerSignup(orgId: string, p: { name: string; phone: string; email?: string; roleIds: string[]; availability?: string[] }) {
  if (!supabase || !isUuid(orgId)) return
  const rows = p.roleIds.filter(isUuid).map((roleId) => ({
    organisation_id: orgId,
    role_id: roleId,
    volunteer_name: p.name,
    volunteer_phone: p.phone,
    volunteer_email: p.email || '',
    availability: p.availability || ['Any evening'],
    status: 'submitted',
  }))
  if (!rows.length) return
  const { error } = await supabase.from('volunteer_signups').insert(rows)
  logErr('addVolunteerSignup', error)
}

export async function sbUpdateSignupStatus(orgId: string, id: string, status: D.Signup['status']) {
  if (!supabase || !isUuid(orgId) || !isUuid(id)) return
  const { error } = await supabase.from('volunteer_signups').update({ status }).eq('id', id).eq('organisation_id', orgId)
  logErr('updateSignupStatus', error)
}

export async function sbAddTask(orgId: string, id: string, t: Omit<D.Task, 'id'>) {
  if (!supabase || !isUuid(orgId) || !isUuid(id) || !isUuid(t.eventId)) return
  const { error } = await supabase.from('logistics_tasks').insert({
    id,
    organisation_id: orgId,
    event_id: t.eventId,
    items_summary: t.items,
    collection_point: t.from,
    destination_point: t.to,
    assignee_name: t.assignee,
    due_at: t.due ? new Date(t.due).toISOString() : null,
    status: t.status,
    notes: t.notes,
  })
  logErr('addTask', error)
}

export async function sbUpdateTask(orgId: string, id: string, patch: Partial<D.Task>) {
  if (!supabase || !isUuid(orgId) || !isUuid(id)) return
  const { error } = await supabase
    .from('logistics_tasks')
    .update({
      ...(patch.eventId !== undefined && isUuid(patch.eventId) ? { event_id: patch.eventId } : {}),
      ...(patch.items !== undefined ? { items_summary: patch.items } : {}),
      ...(patch.from !== undefined ? { collection_point: patch.from } : {}),
      ...(patch.to !== undefined ? { destination_point: patch.to } : {}),
      ...(patch.due !== undefined ? { due_at: patch.due ? new Date(patch.due).toISOString() : null } : {}),
      ...(patch.assignee !== undefined ? { assignee_name: patch.assignee } : {}),
      ...(patch.status !== undefined ? { status: patch.status } : {}),
      ...(patch.notes !== undefined ? { notes: patch.notes } : {}),
    })
    .eq('id', id)
    .eq('organisation_id', orgId)
  logErr('updateTask', error)
}

export async function sbAddMember(orgId: string, id: string, m: Omit<D.Member, 'id'>, rolePermissions?: Record<string, string>) {
  if (!supabase || !isUuid(orgId) || !isUuid(id)) return
  const { error } = await supabase.from('organisation_members').insert({
    id,
    organisation_id: orgId,
    name: m.name,
    email: m.email.trim().toLowerCase(),
    role_key: m.roleId,
    permissions: rolePermissions || {},
    modules: m.modules,
    status: m.status,
  })
  logErr('addMember', error)
}

export async function sbUpdateMember(orgId: string, id: string, patch: Partial<D.Member>, rolePermissions?: Record<string, string>) {
  if (!supabase || !isUuid(orgId) || !isUuid(id)) return
  const { error } = await supabase
    .from('organisation_members')
    .update({
      ...(patch.roleId !== undefined ? { role_key: patch.roleId } : {}),
      ...(rolePermissions !== undefined ? { permissions: rolePermissions } : {}),
      ...(patch.status !== undefined ? { status: patch.status } : {}),
      ...(patch.modules !== undefined ? { modules: patch.modules } : {}),
    })
    .eq('id', id)
    .eq('organisation_id', orgId)
  logErr('updateMember', error)
}

export async function sbRemoveMember(orgId: string, id: string) {
  if (!supabase || !isUuid(orgId) || !isUuid(id)) return
  const { error } = await supabase.from('organisation_members').delete().eq('id', id).eq('organisation_id', orgId)
  logErr('removeMember', error)
}

export async function sbAddSponsorship(orgId: string, id: string, sp: Omit<D.Sponsorship, 'id'>) {
  if (!supabase || !isUuid(orgId) || !isUuid(id)) return
  const pledgedTotal = sp.entries.filter((e) => e.status !== 'cancelled').reduce((a, e) => a + e.qty, 0)
  const dbStatus = sp.status === 'active' ? 'confirmed' : sp.status === 'completed' ? 'received' : sp.status
  const meta = JSON.stringify({
    __sp: 1,
    item: sp.item,
    unit: sp.unit,
    category: sp.category,
    arrangement: sp.arrangement,
    note: sp.note || '',
    changes: sp.changes || [],
  })
  const { error } = await supabase.from('contributions').insert({
    id,
    organisation_id: orgId,
    kind: 'recurring_sponsorship',
    contributor_name: sp.sponsor,
    contributor_phone: sp.phone || '',
    contributor_email: sp.email || '',
    pledged_qty: pledgedTotal,
    received_qty: 0,
    status: dbStatus,
    source: 'organiser',
    notes: meta,
  })
  logErr('addSponsorship', error)
  if (!error && sp.entries.length) {
    const todayFallback = D.todayIso()
    const rows = sp.entries.map((e) => ({
      organisation_id: orgId,
      contribution_id: id,
      event_id: isUuid(e.eventId) ? e.eventId : null,
      scheduled_date: /^\d{4}-\d{2}-\d{2}$/.test(e.batch) ? e.batch : todayFallback,
      expected_qty: e.qty,
      actual_qty: e.actual,
      batch_key: e.batch,
      receipt_status: e.status,
    }))
    const { error: delErr } = await supabase.from('contribution_deliveries').insert(rows)
    logErr('addSponsorshipDeliveries', delErr)
  }
}

export async function sbRecordSponsorshipDelivery(orgId: string, spId: string, updatedSp: D.Sponsorship, batch: string) {
  if (!supabase || !isUuid(orgId) || !isUuid(spId)) return
  const todayStr = D.todayIso()
  const batchEntries = updatedSp.entries.filter((e) => e.batch === batch && e.status !== 'cancelled')
  for (const e of batchEntries) {
    let q = supabase
      .from('contribution_deliveries')
      .update({
        actual_qty: e.actual,
        actual_date: todayStr,
        receipt_status: e.status,
      })
      .eq('organisation_id', orgId)
      .eq('contribution_id', spId)
      .eq('batch_key', batch)
    if (isUuid(e.eventId)) q = q.eq('event_id', e.eventId)
    const { error } = await q
    logErr('recordDeliveryEntry', error)
  }
  const receivedTotal = updatedSp.entries.reduce((a, e) => a + (e.actual ?? 0), 0)
  const meta = JSON.stringify({
    __sp: 1,
    item: updatedSp.item,
    unit: updatedSp.unit,
    category: updatedSp.category,
    arrangement: updatedSp.arrangement,
    note: updatedSp.note || '',
    changes: updatedSp.changes || [],
  })
  const { error: pErr } = await supabase
    .from('contributions')
    .update({ received_qty: receivedTotal, notes: meta })
    .eq('id', spId)
    .eq('organisation_id', orgId)
  logErr('recordDeliveryParent', pErr)
}

export async function sbUpdateSponsorship(orgId: string, spId: string, updatedSp: D.Sponsorship) {
  if (!supabase || !isUuid(orgId) || !isUuid(spId)) return
  const dbStatus = updatedSp.status === 'active' ? 'confirmed' : updatedSp.status === 'completed' ? 'received' : updatedSp.status
  const pledgedTotal = updatedSp.entries.filter((e) => e.status !== 'cancelled').reduce((a, e) => a + e.qty, 0)
  const receivedTotal = updatedSp.entries.reduce((a, e) => a + (e.actual ?? 0), 0)
  const meta = JSON.stringify({
    __sp: 1,
    item: updatedSp.item,
    unit: updatedSp.unit,
    category: updatedSp.category,
    arrangement: updatedSp.arrangement,
    note: updatedSp.note || '',
    changes: updatedSp.changes || [],
  })
  const { error } = await supabase
    .from('contributions')
    .update({
      status: dbStatus,
      pledged_qty: pledgedTotal,
      received_qty: receivedTotal,
      notes: meta,
    })
    .eq('id', spId)
    .eq('organisation_id', orgId)
  logErr('updateSponsorship', error)
  for (const e of updatedSp.entries) {
    let q = supabase
      .from('contribution_deliveries')
      .update({ expected_qty: e.qty, receipt_status: e.status })
      .eq('organisation_id', orgId)
      .eq('contribution_id', spId)
      .eq('batch_key', e.batch)
    if (isUuid(e.eventId)) q = q.eq('event_id', e.eventId)
    const { error: eErr } = await q
    logErr('updateSponsorshipEntry', eErr)
  }
}

export async function sbAssignVolunteer(orgId: string, signupId: string, volunteer: D.Volunteer, roleId: string) {
  if (!supabase || !isUuid(orgId) || !isUuid(roleId)) return
  if (volunteer.phone) {
    await supabase
      .from('volunteer_signups')
      .delete()
      .eq('organisation_id', orgId)
      .eq('role_id', roleId)
      .eq('volunteer_phone', volunteer.phone)
  }
  const { error } = await supabase.from('volunteer_signups').insert({
    ...(isUuid(signupId) ? { id: signupId } : {}),
    organisation_id: orgId,
    role_id: roleId,
    volunteer_name: volunteer.name,
    volunteer_phone: volunteer.phone || '',
    volunteer_email: volunteer.email || '',
    area: volunteer.area || '',
    availability: volunteer.availability || ['Any evening'],
    status: 'confirmed',
  })
  logErr('assignVolunteer', error)
}

export async function sbSaveVolunteerDirectory(orgId: string, volunteers: D.Volunteer[]) {
  if (!supabase || !isUuid(orgId)) return
  const { data: existing } = await supabase.from('organisations').select('bank_details').eq('id', orgId).maybeSingle()
  const prev = existing?.bank_details && typeof existing.bank_details === 'object' ? (existing.bank_details as Record<string, unknown>) : {}
  const { error } = await supabase
    .from('organisations')
    .update({ bank_details: { ...prev, volunteerDirectory: volunteers } })
    .eq('id', orgId)
  logErr('saveVolunteerDirectory', error)
}

export async function sbSaveRoles(orgId: string, roles: D.Role[]) {
  if (!supabase || !isUuid(orgId)) return
  const builtInIds = new Set(D.roles.map((r) => r.id))
  const customRoles = roles.filter((r) => !builtInIds.has(r.id))
  const rolePerms = Object.fromEntries(roles.map((r) => [r.id, r.perms]))
  const { data: existing } = await supabase.from('organisations').select('bank_details').eq('id', orgId).maybeSingle()
  const prev = existing?.bank_details && typeof existing.bank_details === 'object' ? (existing.bank_details as Record<string, unknown>) : {}
  const { error } = await supabase
    .from('organisations')
    .update({ bank_details: { ...prev, customRoles, rolePerms } })
    .eq('id', orgId)
  logErr('saveRoles', error)
}

export async function sbLogActivity(orgId: string, text: string, kind: D.Activity['kind'], id?: string) {
  if (!supabase || !isUuid(orgId)) return
  const { error } = await supabase.from('activity_logs').insert({
    ...(id && isUuid(id) ? { id } : {}),
    organisation_id: orgId,
    kind,
    action_summary: text,
  })
  logErr('logActivity', error)
}
