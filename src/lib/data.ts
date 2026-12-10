// All data in this file is DEMONSTRATION data. Al-Huda Islamic Centre and every person listed are fictional.
import { EMPTY_VERIFICATION_PROOF, type VerificationProof } from './trust'

export const TODAY = '2027-03-01'
export const ORG = {
  name: 'Al-Huda Islamic Centre',
  slug: 'al-huda-lagos',
  address: '14 Ojuelegba Road, Surulere, Lagos',
  city: 'Lagos', country: 'Nigeria',
  phone: '+234 802 555 0142', email: 'ramadan@alhuda-demo.example',
  timezone: 'Africa/Lagos', currency: 'NGN', locale: 'en-NG',
  logoUrl: '',
  flyerUrl: '',
  eventFlyers: {} as Record<string, string>,
  eventFunding: {
    e13: { target: 500000, tracking: 'pledged_and_received', note: 'Cooking gas, meat and catering for 300 guests' },
    e15: { target: 450000, tracking: 'pledged_and_received', note: '' },
    e21: { target: 750000, tracking: 'pledged_and_received', note: 'First odd night hot meals and courtyard setup' },
  } as Record<string, EventFunding>,
  programmeFunding: {
    p1448: { target: 5000000, tracking: 'pledged_and_received', note: 'Full 30-night community iftar budget' },
  } as Record<string, EventFunding>,
  verificationProof: { ...EMPTY_VERIFICATION_PROOF } as VerificationProof,
  notifPrefs: { pledge: true, volunteer: true, late: true, change: true, digest: false },
  plan: { tier: 'free' as 'free' | 'pro' | 'enterprise', status: 'active' as 'active' | 'trial' | 'sponsored', sponsoredBy: null as string | null },
  verification: 'in_review' as 'unverified' | 'in_review' | 'verified',
  bank: { bank: 'Demo Bank PLC', name: 'Al-Huda Islamic Centre Ramadan Fund', number: '0123456789' },
}

export type ContribStatus = 'submitted' | 'confirmed' | 'changed' | 'withdrawn' | 'cancelled'
export type DeliveryStatus = 'expected' | 'partial' | 'received' | 'missed' | 'cancelled'
export type FundingTrackingMode = 'pledged_and_received' | 'received_only'
export interface EventFunding { target: number; tracking: FundingTrackingMode; note?: string }

export interface Programme { id: string; name: string; season: string; start: string; end: string; status: 'active' | 'draft' | 'completed'; notes: string }
export interface IftarEvent {
  id: string; programmeId: string; name: string; day: number; date: string; time: string; venue: string
  expected: number; status: 'published' | 'draft' | 'completed'; deadline: string; contact: string; notes: string
  pattern: 'alternate' | 'daily' | 'selected' | 'custom'; flyerUrl?: string
  fundingTarget?: number; fundingTracking?: FundingTrackingMode; fundingNote?: string
}
export interface Requirement { id: string; eventId: string; item: string; category: string; required: number; unit: string; notes: string }
export interface Contribution {
  id: string; reqId: string; eventId: string; who: string; phone: string; qty: number; received: number
  status: ContribStatus; source: 'public' | 'organiser'; created: string; note: string; delivery: string; anonymous: boolean
}
export interface Entry { eventId: string; qty: number; actual: number | null; status: DeliveryStatus; batch: string }
export interface Sponsorship {
  id: string; sponsor: string; phone: string; email: string; item: string; unit: string; category: string
  arrangement: 'bulk' | 'daily' | 'periodic'; status: 'active' | 'changed' | 'withdrawn' | 'completed'
  entries: Entry[]; changes: { date: string; text: string }[]; note: string
}
export interface Financial { id: string; date: string; amount: number; method: 'bank' | 'cash'; status: 'expected' | 'received' | 'adjusted'; eventId: string; who: string; ref: string; note: string; source?: 'public' | 'organiser' }
export interface VRole { id: string; eventId: string; name: string; desc: string; shift: string; needed: number; location: string }
export interface Volunteer { id: string; name: string; phone: string; email: string; area: string; availability: string[]; prefs: string[]; joined: string }
export interface Signup { id: string; roleId: string; volunteerId: string; status: 'submitted' | 'confirmed' | 'waitlisted' | 'declined' | 'cancelled' | 'attended' }
export interface Task {
  id: string; eventId: string; items: string; from: string; to: string; due: string; assignee: string
  status: 'unassigned' | 'assigned' | 'collection' | 'collected' | 'transit' | 'delivered' | 'cancelled'; notes: string
}
export interface Activity { id: string; text: string; time: string; kind: 'pledge' | 'receipt' | 'volunteer' | 'logistics' | 'team' | 'event' | 'money' }
export interface Member { id: string; name: string; email: string; roleId: string; status: 'active' | 'invited'; modules: string[] }
export interface Role { id: string; name: string; desc: string; perms: Record<string, 'none' | 'view' | 'manage'> }

export const MODULES = ['Programmes & events', 'Contributions', 'Financial records', 'Sponsorships', 'Volunteers', 'Logistics', 'Organisation settings']

function rng(seed: number) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
const rand = rng(1448)
const pick = <T,>(a: T[]) => a[Math.floor(rand() * a.length)]
export function todayIso(timeZone?: string): string {
  try {
    if (timeZone) {
      const parts = new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date())
      if (/^\d{4}-\d{2}-\d{2}$/.test(parts)) return parts
    }
  } catch {
    // ignore invalid timezone
  }
  const now = new Date()
  const y = now.getFullYear()
  const m = String(now.getMonth() + 1).padStart(2, '0')
  const d = String(now.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export const addDays = (d: string, n: number) => {
  if (!d) return ''
  const x = new Date(d + 'T12:00:00Z')
  if (Number.isNaN(x.getTime())) return d
  x.setUTCDate(x.getUTCDate() + n)
  return x.toISOString().slice(0, 10)
}
export const dateOfDay = (n: number) => addDays('2027-02-18', n - 1)
export const fmtDate = (d: string, o: Intl.DateTimeFormatOptions = { weekday: 'short', day: 'numeric', month: 'short' }) => {
  if (!d) return '—'
  const dt = new Date(d.length === 10 ? `${d}T12:00:00Z` : d)
  if (Number.isNaN(dt.getTime())) return '—'
  return dt.toLocaleDateString('en-GB', { ...o, timeZone: 'UTC' })
}

export const programmes: Programme[] = [
  { id: 'p1448', name: 'Ramadan 1448 AH', season: '1448 AH / 2027', start: '2027-02-18', end: '2027-03-19', status: 'active', notes: 'Main community iftar programme at the centre. Alternate days in the first twenty days, then odd nights of the last ten.' },
  { id: 'p1447', name: 'Ramadan 1447 AH', season: '1447 AH / 2026', start: '2026-02-28', end: '2026-03-29', status: 'completed', notes: 'Archived from last season.' },
]

const dayList: [number, number, 'published' | 'draft' | 'completed', string][] = [
  [1, 260, 'completed', ''], [3, 240, 'completed', ''], [5, 250, 'completed', ''], [7, 270, 'completed', ''], [9, 280, 'completed', ''], [11, 290, 'completed', ''],
  [13, 300, 'published', ''], [15, 320, 'published', ''], [17, 320, 'published', ''], [19, 350, 'published', ''],
  [21, 450, 'published', 'First odd night of the last ten. Expect a larger turnout.'], [23, 480, 'published', ''],
  [25, 500, 'draft', ''], [27, 600, 'draft', 'Laylat al-Qadr night: coordinate with the night prayer committee.'], [29, 450, 'draft', ''],
]
export const events: IftarEvent[] = dayList.map(([day, expected, status, notes]) => {
  const date = dateOfDay(day)
  const id = 'e' + day
  const fund = ORG.eventFunding[id]
  return {
    id, programmeId: 'p1448', name: `Iftar · Day ${day}`, day, date,
    time: ['7:04 PM', '7:05 PM', '7:05 PM', '7:06 PM'][day % 4], venue: day >= 21 ? 'Main hall and courtyard' : 'Main courtyard',
    expected, status, deadline: addDays(date, -1), contact: 'Hajiya Fatima Bello · +234 802 555 0142', notes,
    pattern: day >= 21 ? 'selected' : 'alternate',
    fundingTarget: fund?.target,
    fundingTracking: fund?.tracking,
    fundingNote: fund?.note,
  }
})

const itemDefs = [
  { item: 'Dates', unit: 'packs', category: 'Fruit & snacks', per: 0.25, note: '500 g packs' },
  { item: 'Bottled water', unit: 'bottles', category: 'Drinks', per: 1, note: '75 cl bottles' },
  { item: 'Rice', unit: 'bags', category: 'Staples', per: 1 / 70, note: '50 kg bags' },
  { item: 'Beans', unit: 'bags', category: 'Staples', per: 1 / 160, note: '50 kg bags' },
  { item: 'Cooking oil', unit: 'litres', category: 'Staples', per: 1 / 12, note: '' },
  { item: 'Chicken', unit: 'portions', category: 'Protein', per: 0.5, note: 'Cooked portions' },
  { item: 'Snacks (puff-puff, samosa)', unit: 'trays', category: 'Fruit & snacks', per: 1 / 25, note: '' },
  { item: 'Takeaway packs', unit: 'packs', category: 'Packaging', per: 1 / 25, note: 'Packs of 50 containers' },
]
export const requirements: Requirement[] = events.flatMap((e) =>
  itemDefs.map((d, i) => ({
    id: `r${e.day}-${i}`, eventId: e.id, item: d.item, category: d.category, unit: d.unit,
    required: Math.max(2, Math.round((e.expected * d.per) / (d.per < 0.1 ? 1 : 5)) * (d.per < 0.1 ? 1 : 5)) || 2, notes: d.note,
  })),
)

/* ---- sponsorships (built first so contributions can account for them) ---- */
const upcoming = events.filter((e) => e.status !== 'completed')
const past = events.filter((e) => e.status === 'completed')
export const sponsorships: Sponsorship[] = [
  {
    id: 's1', sponsor: 'Bello & Sons Ventures', phone: '+234 803 555 0178', email: 'accounts@bello-demo.example', item: 'Bottled water', unit: 'bottles', category: 'Drinks',
    arrangement: 'daily', status: 'active', note: 'Delivers each afternoon around 4 PM to the main gate.',
    entries: events.map((e, i) => ({
      eventId: e.id, qty: 100, batch: e.date,
      actual: e.status === 'completed' ? (e.day === 7 ? 80 : e.day === 5 ? 0 : 100) : null,
      status: e.status === 'completed' ? (e.day === 7 ? 'partial' : e.day === 5 ? 'missed' : 'received') : 'expected',
    })),
    changes: [{ date: '2027-02-24', text: 'Day 7 delivery arrived short (80 of 100). Balance covered by other pledges.' }],
  },
  {
    id: 's2', sponsor: 'Hajiya Maryam Oladipo', phone: '+234 805 555 0111', email: '', item: 'Dates', unit: 'packs', category: 'Fruit & snacks',
    arrangement: 'bulk', status: 'active', note: 'Will deliver all dates in one trip on 2 March, via her driver.',
    entries: upcoming.map((e) => ({ eventId: e.id, qty: 40, actual: null, status: 'expected', batch: '2027-03-02' })), changes: [],
  },
  {
    id: 's3', sponsor: 'Engr. Tunde Salami & family', phone: '+234 809 555 0190', email: 'tsalami@demo.example', item: 'Cooking oil', unit: 'litres', category: 'Staples',
    arrangement: 'periodic', status: 'active', note: 'Delivers every eighth day, three events at a time.',
    entries: upcoming.slice(0, 6).map((e, i) => ({ eventId: e.id, qty: 15, actual: i < 3 ? null : null, status: 'expected', batch: i < 3 ? '2027-03-02' : '2027-03-10' })), changes: [],
  },
  {
    id: 's4', sponsor: 'Zainab Foods Ltd', phone: '+234 701 555 0132', email: 'csr@zainabfoods-demo.example', item: 'Rice', unit: 'bags', category: 'Staples',
    arrangement: 'daily', status: 'changed', note: '',
    entries: upcoming.filter((e) => e.day >= 21).map((e) => ({ eventId: e.id, qty: 2, actual: null, status: 'expected', batch: e.date })),
    changes: [{ date: '2027-02-27', text: 'Sponsor asked to reduce from 3 bags to 2 bags per night. Shortfall flagged on last-ten events.' }],
  },
  {
    id: 's5', sponsor: 'Private sponsor', phone: '+234 806 555 0166', email: '', item: 'Takeaway packs', unit: 'packs', category: 'Packaging',
    arrangement: 'bulk', status: 'withdrawn', note: 'Withdrew on 26 Feb due to a supplier problem. Offered a cash alternative, not yet received.',
    entries: upcoming.slice(0, 4).map((e) => ({ eventId: e.id, qty: 10, actual: null, status: 'cancelled', batch: '2027-03-02' })),
    changes: [{ date: '2027-02-26', text: 'Withdrawn. Proposed alternative: ₦120,000 cash. Will only count once received.' }],
  },
]
function sponsorQty(item: string, eventId: string) {
  return sponsorships.flatMap((s) => (s.item === item ? s.entries : [])).filter((e) => e.eventId === eventId && e.status !== 'cancelled' && e.status !== 'missed').reduce((a, e) => a + e.qty, 0)
}

/* ---- contributions ---- */
const names = ['Alhaji Musa Adeleke', 'Mrs. Aisha Balogun', 'Engr. Kabiru Lawal', 'Hajiya Rukayat Sanni', 'Mr. Yusuf Olawale', 'Dr. Nafisat Ahmed', 'Alhaji Sulaimon Akande', 'Mrs. Zainab Ogunleye', 'Malam Idris Danjuma', 'Mrs. Hauwa Garba', 'Barr. Habeeb Oyewole', 'Mr. Taofeek Adebayo', 'Alh. Raheem Shittu', 'Ms. Khadijah Lawal', 'Mr. Bashir Okonkwo', 'Hajiya Sa’adatu Yakubu']
const phone = () => `+234 80${Math.floor(rand() * 9) + 1} ${String(Math.floor(rand() * 900) + 100)} ${String(Math.floor(rand() * 9000) + 1000)}`
const coverage = [0.35, 0.55, 0.8, 1.0, 0.2, 0.95, 0.65, 0.45]
export const contributions: Contribution[] = []
let cid = 1
requirements.forEach((r, ri) => {
  const ev = events.find((e) => e.id === r.eventId)!
  const done = ev.status === 'completed'
  const evIdx = events.indexOf(ev)
  let f = done ? 1.03 : ev.status === 'draft' ? 0.1 + ((ri * 7) % 4) * 0.08 : coverage[(ri + evIdx) % coverage.length]
  if (!done && ev.day === 13) f = Math.min(1.1, f + 0.25)
  let target = Math.round(f * r.required) - sponsorQty(r.item, r.eventId)
  if (r.item === 'Takeaway packs' && ev.day === 15) target = Math.round(r.required * 1.3)
  if (target <= 0) return
  const parts = Math.min(3, Math.max(1, Math.round(target / Math.max(1, r.required / 2.5))))
  let left = target
  for (let i = 0; i < parts && left > 0; i++) {
    const q = i === parts - 1 ? left : Math.max(1, Math.round(left * (0.4 + rand() * 0.3)))
    left -= q
    const status: ContribStatus = done ? 'confirmed' : rand() < 0.35 ? 'submitted' : 'confirmed'
    const rec = done ? q : ev.day === 13 && status === 'confirmed' && rand() < 0.5 ? q : 0
    contributions.push({
      id: 'c' + cid++, reqId: r.id, eventId: r.eventId, who: rand() < 0.1 ? 'Anonymous contributor' : pick(names), phone: phone(), qty: q, received: rec,
      status, source: rand() < 0.6 ? 'public' : 'organiser', created: (() => { const d = addDays(ev.date, -Math.floor(rand() * 12) - 2); return d > TODAY ? TODAY : d })(),
      note: '', delivery: rand() < 0.75 ? 'Drop-off at the centre' : 'Please arrange collection', anonymous: false,
    })
  }
})
// curated cases for the demo
const w13 = contributions.find((c) => c.eventId === 'e13' && c.status === 'confirmed' && c.received > 0)
if (w13) { w13.received = Math.max(1, Math.floor(w13.qty / 2)); w13.note = 'Delivered half so far; rest promised for Tuesday.' }
const withdrawn = contributions.find((c) => c.eventId === 'e15' && c.status === 'confirmed')
if (withdrawn) { withdrawn.status = 'withdrawn'; withdrawn.note = 'Contributor travelling. Asked to withdraw. Need alternative arrangement.' }

export const financials: Financial[] = [
  { id: 'f1', date: '2027-02-12', amount: 500000, method: 'bank', status: 'received', eventId: 'all', who: 'Alhaji Musa Adeleke', ref: 'TRF/0212/88213', note: 'General Ramadan fund.' },
  { id: 'f2', date: '2027-02-15', amount: 150000, method: 'cash', status: 'received', eventId: 'e1', who: 'Mrs. Aisha Balogun', ref: 'Receipt #0041', note: 'Handed to treasurer after Zuhr.' },
  { id: 'f3', date: '2027-02-17', amount: 250000, method: 'bank', status: 'received', eventId: 'all', who: 'Anonymous contributor', ref: 'TRF/0217/10955', note: '' },
  { id: 'f4', date: '2027-02-20', amount: 75000, method: 'cash', status: 'received', eventId: 'e3', who: 'Mr. Yusuf Olawale', ref: 'Receipt #0044', note: '' },
  { id: 'f5', date: '2027-02-22', amount: 320000, method: 'bank', status: 'received', eventId: 'e7', who: 'Zainab Foods Ltd', ref: 'TRF/0222/44109', note: 'Towards cooking costs.' },
  { id: 'f6', date: '2027-02-24', amount: 100000, method: 'cash', status: 'received', eventId: 'all', who: 'Hajiya Rukayat Sanni', ref: 'Receipt #0049', note: '' },
  { id: 'f7', date: '2027-02-26', amount: 200000, method: 'bank', status: 'received', eventId: 'e11', who: 'Dr. Nafisat Ahmed', ref: 'TRF/0226/70012', note: '' },
  { id: 'f8', date: '2027-02-27', amount: 60000, method: 'cash', status: 'received', eventId: 'e13', who: 'Malam Idris Danjuma', ref: 'Receipt #0053', note: '' },
  { id: 'f9', date: '2027-02-28', amount: 400000, method: 'bank', status: 'received', eventId: 'e21', who: 'Alhaji Sulaimon Akande', ref: 'TRF/0228/31877', note: 'For the first odd night.' },
  { id: 'f10', date: '2027-03-03', amount: 120000, method: 'cash', status: 'expected', eventId: 'e13', who: 'Private sponsor', ref: '', note: 'Proposed alternative to withdrawn takeaway packs. Not received yet.' },
  { id: 'f11', date: '2027-03-05', amount: 300000, method: 'bank', status: 'expected', eventId: 'e17', who: 'Barr. Habeeb Oyewole', ref: '', note: 'Said he will transfer after salary on Friday.' },
  { id: 'f12', date: '2027-02-19', amount: 50000, method: 'bank', status: 'adjusted', eventId: 'e1', who: 'Mr. Taofeek Adebayo', ref: 'TRF/0219/22210', note: 'Duplicate transfer, ₦50,000 returned to contributor.' },
]

/* ---- volunteers ---- */
const roleDefs: [string, string, string, number][] = [
  ['Kitchen assistance', 'Peel, chop, cook and portion under the head cook.', '2:00 – 6:30 PM', 8],
  ['Serving', 'Serve dates, water and meals at the tables.', '6:15 – 8:00 PM', 10],
  ['Crowd & parking', 'Guide guests, manage the gate and parking area.', '5:45 – 8:00 PM', 6],
  ['Set-up & clean-up', 'Lay mats and tables before; clear and wash after.', '5:00 – 9:00 PM', 6],
  ['Registration & general support', 'Welcome guests, answer questions, support organisers.', '6:00 – 8:00 PM', 4],
]
export const vroles: VRole[] = upcoming.flatMap((e) =>
  roleDefs.map((d, i) => ({ id: `v${e.day}-${i}`, eventId: e.id, name: d[0], desc: d[1], shift: d[2], needed: e.day >= 21 ? d[3] + 4 : d[3], location: i === 0 ? 'Kitchen' : 'Main courtyard' })),
)
const vnames = ['Abdullahi Yusuf', 'Fatima Adebisi', 'Ibrahim Salami', 'Maryam Ogundele', 'Suleiman Bakare', 'Hadiza Mohammed', 'Kamaldeen Ajayi', 'Ruqayyah Oni', 'Nurudeen Lawal', 'Habiba Sanusi', 'Abdulqudus Ibrahim', 'Aminat Tijani', 'Lukman Oyetunde', 'Sadiya Danladi', 'Yunus Alabi', 'Bilkisu Hassan', 'Tijani Owolabi', 'Zulaihat Adewale', 'Mustapha Raji', 'Halimat Odunsi', 'Kabir Anifowoshe', 'Safiyyah Ibrahim', 'Rilwan Adigun', 'Nusaiba Yahaya', 'Ahmad Saka', 'Mariam Olaitan']
const areas = ['Surulere', 'Yaba', 'Ikeja', 'Mushin', 'Apapa', 'Lekki', 'Ojuelegba', 'Itire']
const avail = ['Weekdays after 4 PM', 'Weekends', 'Last ten nights', 'Fridays', 'Any evening']
export const volunteers: Volunteer[] = vnames.map((n, i) => ({
  id: 'u' + (i + 1), name: n, phone: phone(), email: i % 3 === 0 ? n.split(' ')[0].toLowerCase() + '@demo.example' : '', area: pick(areas),
  availability: [pick(avail), ...(rand() < 0.5 ? [pick(avail)] : [])].filter((v, j, a) => a.indexOf(v) === j),
  prefs: [roleDefs[Math.floor(rand() * 5)][0]], joined: addDays('2027-02-01', Math.floor(rand() * 25)),
}))
export const signups: Signup[] = []
let sid = 1
vroles.forEach((r, ri) => {
  const ev = events.find((e) => e.id === r.eventId)!
  const fill = ev.day === 13 ? 1 : ev.day <= 19 ? [0.9, 0.6, 0.4, 0.8, 0.7][ri % 5] : [0.3, 0.5, 0.2, 0.4, 0.5][ri % 5]
  const n = Math.round(r.needed * fill)
  for (let i = 0; i < n; i++) {
    const roll = rand()
    signups.push({ id: 's' + sid++, roleId: r.id, volunteerId: volunteers[(ri * 3 + i * 5) % volunteers.length].id, status: roll < 0.65 ? 'confirmed' : roll < 0.9 ? 'submitted' : roll < 0.95 ? 'waitlisted' : 'declined' })
  }
})
// remove duplicate person within same role
const seen = new Set<string>()
for (let i = signups.length - 1; i >= 0; i--) { const k = signups[i].roleId + signups[i].volunteerId; if (seen.has(k)) signups.splice(i, 1); else seen.add(k) }

export const tasks: Task[] = [
  { id: 't1', eventId: 'e13', items: 'Rice (3 bags), beans (2 bags)', from: 'Mile 12 Market, stall 41 (Alh. Sulaimon)', to: 'Centre kitchen store', due: '2027-03-02T10:00', assignee: 'Kamaldeen Ajayi', status: 'collection', notes: 'Bring the hilux; ask for the receipt.' },
  { id: 't2', eventId: 'e13', items: 'Bottled water, 300 bottles', from: 'Bello & Sons warehouse, Apapa', to: 'Centre main gate', due: '2027-03-02T16:00', assignee: 'Ibrahim Salami', status: 'assigned', notes: '' },
  { id: 't3', eventId: 'e13', items: 'Dates (40 packs, bulk delivery)', from: 'Hajiya Maryam’s home, Ikoyi', to: 'Centre kitchen store', due: '2027-03-02T14:00', assignee: '', status: 'unassigned', notes: 'Sponsor’s driver is delivering; just confirm arrival.' },
  { id: 't4', eventId: 'e15', items: 'Cooking oil, 45 litres', from: 'Engr. Salami’s office, Yaba', to: 'Centre kitchen store', due: '2027-03-02T12:00', assignee: 'Lukman Oyetunde', status: 'transit', notes: '' },
  { id: 't5', eventId: 'e13', items: 'Chicken, 150 portions (cooked)', from: 'Mama Put Catering, Surulere', to: 'Centre main courtyard', due: '2027-02-28T17:30', assignee: 'Yunus Alabi', status: 'collection', notes: 'Late. Confirm with caterer.' },
  { id: 't6', eventId: 'e17', items: 'Takeaway packs, 20 packs', from: 'Balogun Market, Lagos Island', to: 'Centre kitchen store', due: '2027-03-04T11:00', assignee: '', status: 'unassigned', notes: 'Needs a volunteer with a car.' },
  { id: 't7', eventId: 'e11', items: 'Snacks, 12 trays', from: 'Sisters’ kitchen group, Itire', to: 'Centre main courtyard', due: '2027-02-28T17:00', assignee: 'Safiyyah Ibrahim', status: 'delivered', notes: 'Delivered at 4:50 PM, 12 trays counted.' },
  { id: 't8', eventId: 'e19', items: 'Rice (5 bags)', from: 'Mile 12 Market', to: 'Centre kitchen store', due: '2027-03-07T10:00', assignee: 'Abdullahi Yusuf', status: 'assigned', notes: '' },
  { id: 't9', eventId: 'e21', items: 'Folding chairs, 80', from: 'Surulere Central Mosque', to: 'Centre main hall', due: '2027-03-10T14:00', assignee: '', status: 'unassigned', notes: 'Borrowed; return after Eid.' },
  { id: 't10', eventId: 'e9', items: 'Leftover rice (2 bags) to orphanage', from: 'Centre kitchen store', to: 'Nurul-Huda Orphanage, Mushin', due: '2027-02-27T10:00', assignee: 'Nurudeen Lawal', status: 'delivered', notes: 'Received by matron.' },
]

export const activity: Activity[] = [
  { id: 'a1', kind: 'pledge', text: 'New public pledge: 60 bottles of bottled water for Day 15', time: '12 min ago' },
  { id: 'a2', kind: 'receipt', text: 'Fatima Bello recorded receipt of 3 bags of rice for Day 13', time: '48 min ago' },
  { id: 'a3', kind: 'volunteer', text: 'Hadiza Mohammed signed up for Serving on Day 13', time: '1 hr ago' },
  { id: 'a4', kind: 'logistics', text: 'Task “Cooking oil, 45 litres” marked in transit', time: '2 hrs ago' },
  { id: 'a5', kind: 'pledge', text: 'A contributor asked to withdraw a pledge for Day 15 (chicken)', time: 'Yesterday' },
  { id: 'a6', kind: 'money', text: 'Bank transfer of ₦400,000 recorded as received', time: 'Yesterday' },
  { id: 'a7', kind: 'team', text: 'Sheikh Yusuf Adeyemi (Amir) was given oversight access', time: '27 Feb' },
  { id: 'a8', kind: 'event', text: 'Day 21 requirements increased: rice 6 → 8 bags. 2 pledges flagged for review', time: '27 Feb' },
]

export const roles: Role[] = [
  { id: 'owner', name: 'Administrator', desc: 'Creates the workspace and manages members and settings.', perms: Object.fromEntries(MODULES.map((m) => [m, 'manage'])) as Role['perms'] },
  { id: 'amir', name: 'Amir / oversight', desc: 'Oversees the programme and may approve plans. Read-only by default.', perms: Object.fromEntries(MODULES.map((m) => [m, m === 'Organisation settings' ? 'none' : 'view'])) as Role['perms'] },
  { id: 'lead', name: 'Ramadan committee lead', desc: 'Coordinates day-to-day operations of the programme.', perms: { 'Programmes & events': 'manage', Contributions: 'manage', 'Financial records': 'view', Sponsorships: 'manage', Volunteers: 'manage', Logistics: 'manage', 'Organisation settings': 'none' } },
  { id: 'member', name: 'Committee member', desc: 'Manages only the areas assigned to them.', perms: { 'Programmes & events': 'view', Contributions: 'none', 'Financial records': 'none', Sponsorships: 'none', Volunteers: 'none', Logistics: 'none', 'Organisation settings': 'none' } },
]
export const members: Member[] = [
  { id: 'm1', name: 'Dr. Ibrahim Abdulkareem', email: 'ibrahim@alhuda-demo.example', roleId: 'owner', status: 'active', modules: MODULES },
  { id: 'm2', name: 'Sheikh Yusuf Adeyemi', email: 'amir@alhuda-demo.example', roleId: 'amir', status: 'active', modules: [] },
  { id: 'm3', name: 'Hajiya Fatima Bello', email: 'fatima@alhuda-demo.example', roleId: 'lead', status: 'active', modules: ['Programmes & events', 'Contributions', 'Sponsorships'] },
  { id: 'm4', name: 'Ustadh Kamal Ojo', email: 'kamal@alhuda-demo.example', roleId: 'member', status: 'active', modules: ['Volunteers', 'Logistics'] },
  { id: 'm5', name: 'Mrs. Khadijah Lawal', email: 'khadijah@alhuda-demo.example', roleId: 'member', status: 'active', modules: ['Contributions', 'Financial records'] },
  { id: 'm6', name: 'Engr. Nasir Abubakar', email: 'nasir@alhuda-demo.example', roleId: 'member', status: 'invited', modules: ['Logistics'] },
]
