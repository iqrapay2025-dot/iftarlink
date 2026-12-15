import { mkdirSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { DatabaseSync } from 'node:sqlite'
import { hashPassword, newToken } from './auth.mjs'
import { createSeedData, TODAY } from './seed.mjs'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const DATA_DIR = path.join(__dirname, 'data')
mkdirSync(DATA_DIR, { recursive: true })

const DB_PATH = process.env.IFTARLINK_DB_PATH || path.join(DATA_DIR, 'iftarlink.db')
export const db = new DatabaseSync(DB_PATH)

db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;

  CREATE TABLE IF NOT EXISTS organisations (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    slug TEXT NOT NULL UNIQUE,
    address TEXT DEFAULT '',
    city TEXT NOT NULL DEFAULT 'Lagos',
    country TEXT NOT NULL DEFAULT 'Nigeria',
    phone TEXT DEFAULT '',
    email TEXT NOT NULL,
    timezone TEXT NOT NULL DEFAULT 'Africa/Lagos',
    currency TEXT NOT NULL DEFAULT 'NGN',
    locale TEXT NOT NULL DEFAULT 'en-NG',
    plan_json TEXT NOT NULL,
    verification TEXT NOT NULL DEFAULT 'in_review',
    bank_json TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS profiles (
    id TEXT PRIMARY KEY,
    full_name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    org_id TEXT NOT NULL REFERENCES organisations(id) ON DELETE CASCADE,
    role_id TEXT NOT NULL DEFAULT 'owner',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS sessions (
    token TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    org_id TEXT NOT NULL REFERENCES organisations(id) ON DELETE CASCADE,
    expires_at TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS roles (
    id TEXT PRIMARY KEY,
    org_id TEXT NOT NULL REFERENCES organisations(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    desc TEXT DEFAULT '',
    perms_json TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS organisation_members (
    id TEXT PRIMARY KEY,
    org_id TEXT NOT NULL REFERENCES organisations(id) ON DELETE CASCADE,
    name TEXT DEFAULT '',
    email TEXT NOT NULL,
    role_id TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'invited',
    modules_json TEXT NOT NULL DEFAULT '[]'
  );

  CREATE TABLE IF NOT EXISTS ramadan_programmes (
    id TEXT PRIMARY KEY,
    org_id TEXT NOT NULL REFERENCES organisations(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    season TEXT NOT NULL,
    start_date TEXT NOT NULL,
    end_date TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'active',
    notes TEXT DEFAULT ''
  );

  CREATE TABLE IF NOT EXISTS iftar_events (
    id TEXT PRIMARY KEY,
    org_id TEXT NOT NULL REFERENCES organisations(id) ON DELETE CASCADE,
    programme_id TEXT NOT NULL REFERENCES ramadan_programmes(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    day INTEGER NOT NULL,
    date TEXT NOT NULL,
    time TEXT NOT NULL,
    venue TEXT NOT NULL,
    expected INTEGER NOT NULL,
    status TEXT NOT NULL DEFAULT 'draft',
    deadline TEXT DEFAULT '',
    contact TEXT DEFAULT '',
    notes TEXT DEFAULT '',
    pattern TEXT NOT NULL DEFAULT 'alternate'
  );

  CREATE TABLE IF NOT EXISTS food_requirements (
    id TEXT PRIMARY KEY,
    org_id TEXT NOT NULL REFERENCES organisations(id) ON DELETE CASCADE,
    event_id TEXT NOT NULL REFERENCES iftar_events(id) ON DELETE CASCADE,
    item TEXT NOT NULL,
    category TEXT NOT NULL,
    required REAL NOT NULL,
    unit TEXT NOT NULL,
    notes TEXT DEFAULT ''
  );

  CREATE TABLE IF NOT EXISTS contributions (
    id TEXT PRIMARY KEY,
    org_id TEXT NOT NULL REFERENCES organisations(id) ON DELETE CASCADE,
    req_id TEXT NOT NULL REFERENCES food_requirements(id) ON DELETE CASCADE,
    event_id TEXT NOT NULL REFERENCES iftar_events(id) ON DELETE CASCADE,
    who TEXT NOT NULL,
    phone TEXT DEFAULT '',
    qty REAL NOT NULL,
    received REAL NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'submitted',
    source TEXT NOT NULL DEFAULT 'public',
    created TEXT NOT NULL,
    note TEXT DEFAULT '',
    delivery TEXT DEFAULT 'Drop-off at the centre',
    anonymous INTEGER NOT NULL DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS sponsorships (
    id TEXT PRIMARY KEY,
    org_id TEXT NOT NULL REFERENCES organisations(id) ON DELETE CASCADE,
    sponsor TEXT NOT NULL,
    phone TEXT DEFAULT '',
    email TEXT DEFAULT '',
    item TEXT NOT NULL,
    unit TEXT NOT NULL,
    category TEXT NOT NULL,
    arrangement TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'active',
    changes_json TEXT NOT NULL DEFAULT '[]',
    note TEXT DEFAULT ''
  );

  CREATE TABLE IF NOT EXISTS contribution_deliveries (
    id TEXT PRIMARY KEY,
    org_id TEXT NOT NULL REFERENCES organisations(id) ON DELETE CASCADE,
    sponsorship_id TEXT NOT NULL REFERENCES sponsorships(id) ON DELETE CASCADE,
    event_id TEXT NOT NULL REFERENCES iftar_events(id) ON DELETE CASCADE,
    qty REAL NOT NULL,
    actual REAL,
    status TEXT NOT NULL DEFAULT 'expected',
    batch TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS financial_records (
    id TEXT PRIMARY KEY,
    org_id TEXT NOT NULL REFERENCES organisations(id) ON DELETE CASCADE,
    date TEXT NOT NULL,
    amount REAL NOT NULL,
    method TEXT NOT NULL,
    status TEXT NOT NULL,
    event_id TEXT NOT NULL,
    who TEXT NOT NULL,
    ref TEXT DEFAULT '',
    note TEXT DEFAULT ''
  );

  CREATE TABLE IF NOT EXISTS volunteer_roles (
    id TEXT PRIMARY KEY,
    org_id TEXT NOT NULL REFERENCES organisations(id) ON DELETE CASCADE,
    event_id TEXT NOT NULL REFERENCES iftar_events(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    desc TEXT DEFAULT '',
    shift TEXT NOT NULL,
    needed INTEGER NOT NULL,
    location TEXT DEFAULT ''
  );

  CREATE TABLE IF NOT EXISTS volunteers (
    id TEXT PRIMARY KEY,
    org_id TEXT NOT NULL REFERENCES organisations(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    phone TEXT NOT NULL,
    email TEXT DEFAULT '',
    area TEXT DEFAULT 'Lagos',
    availability_json TEXT NOT NULL DEFAULT '[]',
    prefs_json TEXT NOT NULL DEFAULT '[]',
    joined TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS volunteer_signups (
    id TEXT PRIMARY KEY,
    org_id TEXT NOT NULL REFERENCES organisations(id) ON DELETE CASCADE,
    role_id TEXT NOT NULL REFERENCES volunteer_roles(id) ON DELETE CASCADE,
    volunteer_id TEXT NOT NULL REFERENCES volunteers(id) ON DELETE CASCADE,
    status TEXT NOT NULL DEFAULT 'submitted'
  );

  CREATE TABLE IF NOT EXISTS logistics_tasks (
    id TEXT PRIMARY KEY,
    org_id TEXT NOT NULL REFERENCES organisations(id) ON DELETE CASCADE,
    event_id TEXT NOT NULL REFERENCES iftar_events(id) ON DELETE CASCADE,
    items TEXT NOT NULL,
    from_loc TEXT NOT NULL,
    to_loc TEXT NOT NULL,
    due TEXT DEFAULT '',
    assignee TEXT DEFAULT '',
    status TEXT NOT NULL DEFAULT 'unassigned',
    notes TEXT DEFAULT ''
  );

  CREATE TABLE IF NOT EXISTS notifications (
    id TEXT PRIMARY KEY,
    org_id TEXT NOT NULL REFERENCES organisations(id) ON DELETE CASCADE,
    recipient TEXT NOT NULL,
    channel TEXT NOT NULL,
    event_id TEXT,
    delivery_state TEXT NOT NULL DEFAULT 'queued',
    context_json TEXT NOT NULL DEFAULT '{}',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS activity_logs (
    id TEXT PRIMARY KEY,
    org_id TEXT NOT NULL REFERENCES organisations(id) ON DELETE CASCADE,
    text TEXT NOT NULL,
    time TEXT NOT NULL,
    kind TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS page_reports (
    id TEXT PRIMARY KEY,
    event_id TEXT NOT NULL,
    reason TEXT NOT NULL,
    detail TEXT DEFAULT '',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS push_subscriptions (
    id TEXT PRIMARY KEY,
    audience TEXT NOT NULL DEFAULT 'organiser',
    user_id TEXT,
    org_id TEXT,
    endpoint TEXT NOT NULL UNIQUE,
    p256dh TEXT NOT NULL,
    auth TEXT NOT NULL,
    user_agent TEXT DEFAULT '',
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
`)

// Safe SQLite migration if push_subscriptions was created earlier without audience / nullable user_id
try {
  const cols = db.prepare('PRAGMA table_info(push_subscriptions)').all()
  const hasAudience = cols.some((c) => c.name === 'audience')
  const strictUser = cols.some((c) => c.name === 'user_id' && c.notnull === 1)
  if (!hasAudience || strictUser) {
    db.exec(`
      ALTER TABLE push_subscriptions RENAME TO push_subscriptions_old;
      CREATE TABLE push_subscriptions (
        id TEXT PRIMARY KEY,
        audience TEXT NOT NULL DEFAULT 'organiser',
        user_id TEXT,
        org_id TEXT,
        endpoint TEXT NOT NULL UNIQUE,
        p256dh TEXT NOT NULL,
        auth TEXT NOT NULL,
        user_agent TEXT DEFAULT '',
        created_at TEXT NOT NULL DEFAULT (datetime('now')),
        updated_at TEXT NOT NULL DEFAULT (datetime('now'))
      );
      INSERT INTO push_subscriptions (id, audience, user_id, org_id, endpoint, p256dh, auth, user_agent, created_at, updated_at)
      SELECT id, 'organiser', user_id, org_id, endpoint, p256dh, auth, user_agent, created_at, updated_at FROM push_subscriptions_old;
      DROP TABLE push_subscriptions_old;
    `)
  }
} catch {
  // Ignore migration errors on fresh databases
}

export function withTx(fn) {
  db.exec('BEGIN IMMEDIATE')
  try {
    const res = fn()
    db.exec('COMMIT')
    return res
  } catch (err) {
    try {
      db.exec('ROLLBACK')
    } catch {
      // ignore rollback errors
    }
    throw err
  }
}

export function seedIfEmpty() {
  const row = db.prepare('SELECT COUNT(*) AS count FROM organisations').get()
  if (row.count > 0) return

  const seed = createSeedData()
  const orgId = seed.org.id

  withTx(() => {
    db.prepare(
      `INSERT INTO organisations (id, name, slug, address, city, country, phone, email, timezone, currency, locale, plan_json, verification, bank_json)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      orgId,
      seed.org.name,
      seed.org.slug,
      seed.org.address,
      seed.org.city,
      seed.org.country,
      seed.org.phone,
      seed.org.email,
      seed.org.timezone,
      seed.org.currency,
      seed.org.locale,
      JSON.stringify(seed.org.plan),
      seed.org.verification,
      JSON.stringify(seed.org.bank),
    )

    // Seed demo profile account: fatima@alhuda.org / demo1234
    db.prepare(
      `INSERT INTO profiles (id, full_name, email, password_hash, org_id, role_id) VALUES (?, ?, ?, ?, ?, ?)`,
    ).run('user_demo', 'Hajiya Fatima Bello', 'fatima@alhuda.org', hashPassword('demo1234'), orgId, 'owner')

    const insRole = db.prepare(`INSERT INTO roles (id, org_id, name, desc, perms_json) VALUES (?, ?, ?, ?, ?)`)
    for (const r of seed.roles) insRole.run(r.id, orgId, r.name, r.desc, JSON.stringify(r.perms))

    const insMember = db.prepare(
      `INSERT INTO organisation_members (id, org_id, name, email, role_id, status, modules_json) VALUES (?, ?, ?, ?, ?, ?, ?)`,
    )
    for (const m of seed.members) insMember.run(m.id, orgId, m.name, m.email, m.roleId, m.status, JSON.stringify(m.modules))

    const insProg = db.prepare(
      `INSERT INTO ramadan_programmes (id, org_id, name, season, start_date, end_date, status, notes) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    for (const p of seed.programmes) insProg.run(p.id, orgId, p.name, p.season, p.start, p.end, p.status, p.notes)

    const insEv = db.prepare(
      `INSERT INTO iftar_events (id, org_id, programme_id, name, day, date, time, venue, expected, status, deadline, contact, notes, pattern)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    for (const e of seed.events)
      insEv.run(e.id, orgId, e.programmeId, e.name, e.day, e.date, e.time, e.venue, e.expected, e.status, e.deadline, e.contact, e.notes, e.pattern)

    const insReq = db.prepare(
      `INSERT INTO food_requirements (id, org_id, event_id, item, category, required, unit, notes) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    for (const r of seed.requirements) insReq.run(r.id, orgId, r.eventId, r.item, r.category, r.required, r.unit, r.notes)

    const insSp = db.prepare(
      `INSERT INTO sponsorships (id, org_id, sponsor, phone, email, item, unit, category, arrangement, status, changes_json, note)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    const insDel = db.prepare(
      `INSERT INTO contribution_deliveries (id, org_id, sponsorship_id, event_id, qty, actual, status, batch) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    for (const sp of seed.sponsorships) {
      insSp.run(sp.id, orgId, sp.sponsor, sp.phone, sp.email, sp.item, sp.unit, sp.category, sp.arrangement, sp.status, JSON.stringify(sp.changes), sp.note)
      sp.entries.forEach((en, idx) => {
        insDel.run(`${sp.id}_${en.eventId}_${idx}`, orgId, sp.id, en.eventId, en.qty, en.actual, en.status, en.batch)
      })
    }

    const insContrib = db.prepare(
      `INSERT INTO contributions (id, org_id, req_id, event_id, who, phone, qty, received, status, source, created, note, delivery, anonymous)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    for (const c of seed.contributions)
      insContrib.run(c.id, orgId, c.reqId, c.eventId, c.who, c.phone, c.qty, c.received, c.status, c.source, c.created, c.note, c.delivery, c.anonymous ? 1 : 0)

    const insFin = db.prepare(
      `INSERT INTO financial_records (id, org_id, date, amount, method, status, event_id, who, ref, note) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    for (const f of seed.financials) insFin.run(f.id, orgId, f.date, f.amount, f.method, f.status, f.eventId, f.who, f.ref, f.note)

    const insVRole = db.prepare(
      `INSERT INTO volunteer_roles (id, org_id, event_id, name, desc, shift, needed, location) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    for (const vr of seed.vroles) insVRole.run(vr.id, orgId, vr.eventId, vr.name, vr.desc, vr.shift, vr.needed, vr.location)

    const insVol = db.prepare(
      `INSERT INTO volunteers (id, org_id, name, phone, email, area, availability_json, prefs_json, joined) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    for (const v of seed.volunteers)
      insVol.run(v.id, orgId, v.name, v.phone, v.email, v.area, JSON.stringify(v.availability), JSON.stringify(v.prefs), v.joined)

    const insSig = db.prepare(`INSERT INTO volunteer_signups (id, org_id, role_id, volunteer_id, status) VALUES (?, ?, ?, ?, ?)`)
    for (const sg of seed.signups) insSig.run(sg.id, orgId, sg.roleId, sg.volunteerId, sg.status)

    const insTask = db.prepare(
      `INSERT INTO logistics_tasks (id, org_id, event_id, items, from_loc, to_loc, due, assignee, status, notes) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    for (const t of seed.tasks) insTask.run(t.id, orgId, t.eventId, t.items, t.from, t.to, t.due, t.assignee, t.status, t.notes)

    const insAct = db.prepare(`INSERT INTO activity_logs (id, org_id, text, time, kind) VALUES (?, ?, ?, ?, ?)`)
    for (const a of seed.activity) insAct.run(a.id, orgId, a.text, a.time, a.kind)
  })
}

export function appendActivity(orgId, text, kind) {
  db.prepare(`INSERT INTO activity_logs (id, org_id, text, time, kind) VALUES (?, ?, ?, ?, ?)`).run(
    'a' + newToken(6),
    orgId,
    text,
    'Just now',
    kind,
  )
}

export function getDefaultOrgId() {
  const row = db.prepare('SELECT id FROM organisations ORDER BY created_at ASC LIMIT 1').get()
  return row?.id || 'org_alhuda'
}

export function getWorkspaceState(orgId = getDefaultOrgId()) {
  const orgRow = db.prepare('SELECT * FROM organisations WHERE id = ?').get(orgId)
  if (!orgRow) return null

  const rawBank = JSON.parse(orgRow.bank_json || '{}')
  const eventFlyers = rawBank.eventFlyers && typeof rawBank.eventFlyers === 'object' ? rawBank.eventFlyers : {}
  const eventFunding = rawBank.eventFunding && typeof rawBank.eventFunding === 'object' ? rawBank.eventFunding : {}
  const programmeFunding = rawBank.programmeFunding && typeof rawBank.programmeFunding === 'object' ? rawBank.programmeFunding : {}

  const org = {
    name: orgRow.name,
    slug: orgRow.slug,
    address: orgRow.address,
    city: orgRow.city,
    country: orgRow.country,
    phone: orgRow.phone,
    email: orgRow.email,
    timezone: orgRow.timezone,
    currency: orgRow.currency,
    locale: orgRow.locale,
    logoUrl: rawBank.logoUrl || '',
    flyerUrl: rawBank.flyerUrl || '',
    eventFlyers,
    eventFunding,
    programmeFunding,
    plan: JSON.parse(orgRow.plan_json),
    verification: orgRow.verification,
    bank: { bank: rawBank.bank || '', name: rawBank.name || '', number: rawBank.number || '' },
  }

  const programmes = db
    .prepare('SELECT id, name, season, start_date AS start, end_date AS end, status, notes FROM ramadan_programmes WHERE org_id = ?')
    .all(orgId)

  const events = db
    .prepare(
      'SELECT id, programme_id AS programmeId, name, day, date, time, venue, expected, status, deadline, contact, notes, pattern FROM iftar_events WHERE org_id = ? ORDER BY date ASC',
    )
    .all(orgId)
    .map((ev) => {
      const fund = eventFunding[ev.id]
      return {
        ...ev,
        flyerUrl: eventFlyers[ev.id] || '',
        fundingTarget: fund?.target,
        fundingTracking: fund?.tracking,
        fundingNote: fund?.note,
      }
    })

  const requirements = db
    .prepare('SELECT id, event_id AS eventId, item, category, required, unit, notes FROM food_requirements WHERE org_id = ?')
    .all(orgId)

  const contributions = db
    .prepare(
      'SELECT id, req_id AS reqId, event_id AS eventId, who, phone, qty, received, status, source, created, note, delivery, anonymous FROM contributions WHERE org_id = ?',
    )
    .all(orgId)
    .map((c) => ({ ...c, anonymous: Boolean(c.anonymous) }))

  const deliveryRows = db
    .prepare('SELECT sponsorship_id, event_id AS eventId, qty, actual, status, batch FROM contribution_deliveries WHERE org_id = ?')
    .all(orgId)
  const delMap = new Map()
  for (const d of deliveryRows) {
    if (!delMap.has(d.sponsorship_id)) delMap.set(d.sponsorship_id, [])
    delMap.get(d.sponsorship_id).push({ eventId: d.eventId, qty: d.qty, actual: d.actual, status: d.status, batch: d.batch })
  }

  const sponsorships = db
    .prepare('SELECT id, sponsor, phone, email, item, unit, category, arrangement, status, changes_json, note FROM sponsorships WHERE org_id = ?')
    .all(orgId)
    .map((s) => ({
      id: s.id,
      sponsor: s.sponsor,
      phone: s.phone,
      email: s.email,
      item: s.item,
      unit: s.unit,
      category: s.category,
      arrangement: s.arrangement,
      status: s.status,
      entries: delMap.get(s.id) || [],
      changes: JSON.parse(s.changes_json),
      note: s.note,
    }))

  const financials = db
    .prepare('SELECT id, date, amount, method, status, event_id AS eventId, who, ref, note FROM financial_records WHERE org_id = ?')
    .all(orgId)

  const vroles = db
    .prepare('SELECT id, event_id AS eventId, name, desc, shift, needed, location FROM volunteer_roles WHERE org_id = ?')
    .all(orgId)

  const volunteers = db
    .prepare('SELECT id, name, phone, email, area, availability_json, prefs_json, joined FROM volunteers WHERE org_id = ?')
    .all(orgId)
    .map((v) => ({
      id: v.id,
      name: v.name,
      phone: v.phone,
      email: v.email,
      area: v.area,
      availability: JSON.parse(v.availability_json),
      prefs: JSON.parse(v.prefs_json),
      joined: v.joined,
    }))

  const signups = db.prepare('SELECT id, role_id AS roleId, volunteer_id AS volunteerId, status FROM volunteer_signups WHERE org_id = ?').all(orgId)

  const tasks = db
    .prepare(
      'SELECT id, event_id AS eventId, items, from_loc AS "from", to_loc AS "to", due, assignee, status, notes FROM logistics_tasks WHERE org_id = ?',
    )
    .all(orgId)

  const activity = db
    .prepare('SELECT id, text, time, kind FROM activity_logs WHERE org_id = ? ORDER BY rowid DESC LIMIT 60')
    .all(orgId)

  const roles = db
    .prepare('SELECT id, name, desc, perms_json FROM roles WHERE org_id = ?')
    .all(orgId)
    .map((r) => ({ id: r.id, name: r.name, desc: r.desc, perms: JSON.parse(r.perms_json) }))

  const members = db
    .prepare('SELECT id, name, email, role_id AS roleId, status, modules_json FROM organisation_members WHERE org_id = ?')
    .all(orgId)
    .map((m) => ({ id: m.id, name: m.name, email: m.email, roleId: m.roleId, status: m.status, modules: JSON.parse(m.modules_json) }))

  return { org, programmes, events, requirements, contributions, sponsorships, financials, vroles, volunteers, signups, tasks, activity, roles, members }
}

export { TODAY }
