import { after, before, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { spawn, spawnSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import {
  emailLayout,
  resolveLogoUrl,
  sendContactFormEmail,
  sendFinancialNotificationEmail,
  sendPledgeNotificationEmail,
  sendVolunteerNotificationEmail,
} from '../server/email.mjs'

const TEST_PORT = 8799
const BASE_URL = `http://127.0.0.1:${TEST_PORT}`
const tmpDir = mkdtempSync(path.join(os.tmpdir(), 'iftarlink-qa-'))
const dbPath = path.join(tmpDir, 'test.db')

let proc
let adminCookie = ''

async function req(pathname, { method = 'GET', body, cookie, headers: extraHeaders } = {}) {
  const headers = { ...(extraHeaders || {}) }
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  if (cookie) headers.Cookie = cookie
  const res = await fetch(`${BASE_URL}${pathname}`, {
    method,
    headers,
    body: body !== undefined ? (typeof body === 'string' ? body : JSON.stringify(body)) : undefined,
  })
  const text = await res.text()
  let json = null
  try {
    json = text ? JSON.parse(text) : null
  } catch {
    json = text
  }
  const setCookie = res.headers.get('set-cookie')
  return { status: res.status, headers: res.headers, json, setCookie }
}

async function waitForServer() {
  const deadline = Date.now() + 8000
  while (Date.now() < deadline) {
    try {
      const r = await req('/api/health')
      if (r.status === 200) return
    } catch {
      // retry until listening
    }
    await new Promise((r) => setTimeout(r, 150))
  }
  throw new Error('Test server failed to start in time')
}

before(async () => {
  proc = spawn(process.execPath, ['server/index.mjs'], {
    env: {
      ...process.env,
      API_PORT: String(TEST_PORT),
      IFTARLINK_DB_PATH: dbPath,
      IFTARLINK_STRICT_AUTH: '1',
      ADMIN_ACCESS_KEY: 'qa-admin-secret',
    },
    stdio: 'pipe',
  })
  await waitForServer()
})

after(() => {
  if (proc && !proc.killed) proc.kill()
  try {
    rmSync(tmpDir, { recursive: true, force: true })
  } catch {
    // ignore cleanup lock
  }
})

describe('IftarLink Pre-Launch API & Security Test Suite', () => {
  it('Vercel API routes do not eagerly initialize the local SQLite database', () => {
    const invalidDbPath = path.join(tmpDir, 'missing-directory', 'serverless.db')
    const script = `
      const { default: handler } = await import('./api/index.mjs')
      const res = {
        status(code) { this.statusCode = code; return this },
        json(body) { this.body = body; return this },
      }
      await handler({
        url: '/api/index?__path=admin/overview',
        method: 'GET',
        headers: {},
      }, res)
      if (res.statusCode !== 403 || res.body?.error !== 'Admin access required') {
        throw new Error('Unexpected admin API response')
      }
    `
    const result = spawnSync(process.execPath, ['--input-type=module', '-e', script], {
      cwd: process.cwd(),
      env: {
        ...process.env,
        IFTARLINK_DB_PATH: invalidDbPath,
        VERCEL: '1',
        ADMIN_ACCESS_KEY: '',
        ADMIN_EMAILS: '',
      },
      encoding: 'utf8',
    })

    assert.equal(result.status, 0, result.stderr || result.stdout)
  })

  it('1. Health endpoint and HTTP security headers are present', async () => {
    const r = await req('/api/health')
    assert.equal(r.status, 200)
    assert.equal(r.json.ok, true)
    assert.equal(r.json.db, 'sqlite')
    assert.equal(r.headers.get('x-content-type-options'), 'nosniff')
    assert.equal(r.headers.get('x-frame-options'), 'DENY')
    assert.equal(r.headers.get('referrer-policy'), 'strict-origin-when-cross-origin')
  })

  it('2. Unauthenticated requests to private workspace endpoints are rejected (401)', async () => {
    for (const [method, url] of [
      ['GET', '/api/workspace'],
      ['GET', '/api/export'],
      ['POST', '/api/programmes'],
      ['POST', '/api/financials'],
      ['PATCH', '/api/contributions/c1'],
    ]) {
      const r = await req(url, { method, body: method === 'GET' ? undefined : {} })
      assert.equal(r.status, 401, `Expected 401 on ${method} ${url}`)
    }
  })

  it('3. Auth registration validation, duplicate rejection, signin & signout lifecycle', async () => {
    const weak = await req('/api/auth/signup', {
      method: 'POST',
      body: { name: 'Amina', email: 'amina@test.org', password: '123' },
    })
    assert.equal(weak.status, 400)

    const badEmail = await req('/api/auth/signup', {
      method: 'POST',
      body: { name: 'Amina', email: 'not-an-email', password: 'StrongPassword1' },
    })
    assert.equal(badEmail.status, 400)

    const okSignup = await req('/api/auth/signup', {
      method: 'POST',
      body: { name: 'Amina Bello', email: 'amina@mosque-qa.org', password: 'StrongPassword1' },
    })
    assert.equal(okSignup.status, 201)
    assert.ok(okSignup.setCookie?.includes('HttpOnly'))
    adminCookie = okSignup.setCookie.split(';')[0]

    const dup = await req('/api/auth/signup', {
      method: 'POST',
      body: { name: 'Amina Bello', email: 'amina@mosque-qa.org', password: 'StrongPassword1' },
    })
    assert.equal(dup.status, 409)

    const me = await req('/api/auth/me', { cookie: adminCookie })
    assert.equal(me.status, 200)
    assert.equal(me.json.authenticated, true)
    assert.equal(me.json.user.email, 'amina@mosque-qa.org')

    const wrongPw = await req('/api/auth/signin', {
      method: 'POST',
      body: { email: 'amina@mosque-qa.org', password: 'wrong-password' },
    })
    assert.equal(wrongPw.status, 401)

    const signout = await req('/api/auth/signout', { method: 'POST', cookie: adminCookie })
    assert.equal(signout.status, 200)

    const meAfter = await req('/api/auth/me', { cookie: adminCookie })
    assert.equal(meAfter.json.authenticated, false)

    // Re-authenticate as admin for subsequent workflow tests
    const login = await req('/api/auth/signin', {
      method: 'POST',
      body: { email: 'amina@mosque-qa.org', password: 'StrongPassword1' },
    })
    assert.equal(login.status, 200)
    adminCookie = login.setCookie.split(';')[0]
  })

  it('4. Public event endpoint enforces privacy-by-default & blocks drafts', async () => {
    const pub = await req('/api/public/events/e13')
    assert.equal(pub.status, 200)
    assert.equal(pub.json.event.id, 'e13')
    assert.ok(Array.isArray(pub.json.requirements))
    assert.ok(Array.isArray(pub.json.volunteerRoles))

    const serialized = JSON.stringify(pub.json)
    // Verify private financial data and seed donor names/phones never appear in public payload
    assert.ok(!serialized.includes('TRF/0212/88213'))
    assert.ok(!serialized.includes('Hajiya Rukayat Sanni'))
    assert.equal(pub.json.contributions, undefined)
    assert.equal(pub.json.financials, undefined)

    const draft = await req('/api/public/events/e25')
    assert.equal(draft.status, 404)
  })

  it('5. Programme, event & requirement creation + negative/invalid input rejection', async () => {
    const badReq = await req('/api/requirements', {
      method: 'POST',
      cookie: adminCookie,
      body: { eventId: 'e13', item: 'Dates', unit: 'packs', required: -10 },
    })
    assert.equal(badReq.status, 400)

    const prog = await req('/api/programmes', {
      method: 'POST',
      cookie: adminCookie,
      body: { name: 'Ramadan 1449 QA', season: '1449 AH', start: '2028-02-07', end: '2028-03-08' },
    })
    assert.equal(prog.status, 201)

    const ev = await req('/api/events', {
      method: 'POST',
      cookie: adminCookie,
      body: {
        event: {
          programmeId: prog.json.id,
          name: 'QA Iftar Night 1',
          day: 1,
          date: '2028-02-07',
          time: '7:05 PM',
          venue: 'Main courtyard',
          expected: 100,
          status: 'published',
        },
      },
    })
    assert.equal(ev.status, 201)

    const itemReq = await req('/api/requirements', {
      method: 'POST',
      cookie: adminCookie,
      body: { eventId: ev.json.id, item: 'Bottled water', category: 'Drinks', required: 100, unit: 'bottles' },
    })
    assert.equal(itemReq.status, 201)

    // Pre-fill 80 bottles leaving 20 remaining for concurrency test
    const initialPledge = await req(`/api/public/events/${ev.json.id}/pledge`, {
      method: 'POST',
      body: { reqId: itemReq.json.id, who: 'Initial Sponsor', phone: '+234 800 000 0001', qty: 80 },
    })
    assert.equal(initialPledge.status, 201)

    // CRITICAL CONCURRENCY TEST: 2 contributors pledge 15 bottles simultaneously when 20 remain
    const [pA, pB] = await Promise.all([
      req(`/api/public/events/${ev.json.id}/pledge`, {
        method: 'POST',
        body: { reqId: itemReq.json.id, who: 'Contributor A', phone: '+234 800 000 0002', qty: 15 },
      }),
      req(`/api/public/events/${ev.json.id}/pledge`, {
        method: 'POST',
        body: { reqId: itemReq.json.id, who: 'Contributor B', phone: '+234 800 000 0003', qty: 15 },
      }),
    ])
    assert.equal(pA.status, 201)
    assert.equal(pB.status, 201)

    const afterConcurrency = await req(`/api/public/events/${ev.json.id}`)
    const waterReq = afterConcurrency.json.requirements.find((r) => r.id === itemReq.json.id)
    assert.equal(waterReq.pledged, 110) // 80 + 15 + 15 atomically persisted (no lost update; 10 surplus)
    assert.equal(waterReq.received, 0) // Pledged must NEVER automatically count as received
    assert.equal(waterReq.stillNeeded, 0)

    // Record actual partial receipt of 25 bottles on Contributor A's pledge (increases qty/received accurately)
    const rcpt = await req(`/api/contributions/${pA.json.id}/receipt`, {
      method: 'POST',
      cookie: adminCookie,
      body: { qty: 15 },
    })
    assert.equal(rcpt.status, 200)

    const afterReceipt = await req(`/api/public/events/${ev.json.id}`)
    const waterAfter = afterReceipt.json.requirements.find((r) => r.id === itemReq.json.id)
    assert.equal(waterAfter.received, 15)
  })

  it('6. Financial validation, recurring sponsorship deliveries, volunteer & logistics workflows', async () => {
    // Reject invalid negative financial amount
    const badFin = await req('/api/financials', {
      method: 'POST',
      cookie: adminCookie,
      body: { amount: -5000, method: 'bank', who: 'Test Donor' },
    })
    assert.equal(badFin.status, 400)

    const goodFin = await req('/api/financials', {
      method: 'POST',
      cookie: adminCookie,
      body: { date: '2027-03-02', amount: 150000, method: 'bank', status: 'expected', eventId: 'e13', who: 'Musa QA' },
    })
    assert.equal(goodFin.status, 201)

    const confirmFin = await req(`/api/financials/${goodFin.json.id}`, {
      method: 'PATCH',
      cookie: adminCookie,
      body: { status: 'received', ref: 'TRF/QA/001' },
    })
    assert.equal(confirmFin.status, 200)

    // Recurring sponsorship partial delivery + bulk catch-up
    const sp = await req('/api/sponsorships', {
      method: 'POST',
      cookie: adminCookie,
      body: {
        sponsor: 'QA Water Co',
        item: 'Bottled water',
        unit: 'cartons',
        category: 'Drinks',
        arrangement: 'daily',
        entries: [
          { eventId: 'e13', qty: 10, actual: null, status: 'expected', batch: '2027-03-02' },
          { eventId: 'e15', qty: 10, actual: null, status: 'expected', batch: '2027-03-04' },
        ],
      },
    })
    assert.equal(sp.status, 201)

    const partialDel = await req(`/api/sponsorships/${sp.json.id}/deliveries`, {
      method: 'POST',
      cookie: adminCookie,
      body: { batch: '2027-03-02', actualTotal: 6, note: 'Delivered 6 of 10' },
    })
    assert.equal(partialDel.status, 200)

    // Volunteer registration & confirmation
    const vRole = await req('/api/volunteer-roles', {
      method: 'POST',
      cookie: adminCookie,
      body: { eventId: 'e13', name: 'QA Hospitality', shift: '6:00 - 8:00 PM', needed: 4 },
    })
    assert.equal(vRole.status, 201)

    const vPub = await req('/api/public/events/e13/volunteer', {
      method: 'POST',
      body: { name: 'Zainab QA', phone: '+234 801 999 8888', roleIds: [vRole.json.id] },
    })
    assert.equal(vPub.status, 201)

    // Logistics lifecycle
    const task = await req('/api/logistics', {
      method: 'POST',
      cookie: adminCookie,
      body: { eventId: 'e13', items: 'QA Dates 5 cartons', from: 'Mile 12', to: 'Centre store', status: 'assigned', assignee: 'Bilal' },
    })
    assert.equal(task.status, 201)
    for (const nextStatus of ['collection', 'transit', 'delivered']) {
      const upd = await req(`/api/logistics/${task.json.id}`, {
        method: 'PATCH',
        cookie: adminCookie,
        body: { status: nextStatus },
      })
      assert.equal(upd.status, 200)
    }

    // Export check (never paywalled for org settings manager)
    const exp = await req('/api/export', { cookie: adminCookie })
    assert.equal(exp.status, 200)
    assert.ok(exp.json.exportedAt)
    assert.ok(exp.json.financials.some((f) => f.id === goodFin.json.id && f.status === 'received'))
  })

  it('7. SQL injection safety & malformed/oversized payload protection', async () => {
    const sqliPledge = await req('/api/public/events/e13/pledge', {
      method: 'POST',
      body: {
        reqId: 'r13-0',
        who: "Mallam'; DROP TABLE contributions; --",
        phone: '+234 800 111 2222',
        qty: 2,
      },
    })
    assert.equal(sqliPledge.status, 201)

    const ws = await req('/api/workspace', { cookie: adminCookie })
    assert.equal(ws.status, 200)
    assert.ok(ws.json.contributions.length > 200)

    const badJson = await req('/api/public/events/e13/report', {
      method: 'POST',
      body: '{bad json',
    })
    assert.equal(badJson.status, 400)
  })

  it('8. Event monetary goal, public live donation progress, privacy & treasurer confirmation flow', async () => {
    // Reject invalid negative donation or draft event
    const badDonate = await req('/api/public/events/e15/donate', {
      method: 'POST',
      body: { amount: 0, method: 'bank' },
    })
    assert.equal(badDonate.status, 400)

    const draftDonate = await req('/api/public/events/e25/donate', {
      method: 'POST',
      body: { amount: 25000, method: 'bank' },
    })
    assert.equal(draftDonate.status, 404)

    // Set event funding goal & tracking mode as organiser
    const patchGoal = await req('/api/org', {
      method: 'PATCH',
      cookie: adminCookie,
      body: {
        eventFunding: {
          e15: { target: 450000, tracking: 'pledged_and_received', note: 'Evening meal & gas' },
        },
      },
    })
    assert.equal(patchGoal.status, 200)

    const beforePub = await req('/api/public/events/e15')
    assert.equal(beforePub.status, 200)
    assert.equal(beforePub.json.funding.target, 450000)
    assert.equal(beforePub.json.funding.tracking, 'pledged_and_received')
    assert.equal(beforePub.json.funding.received, 0)
    assert.equal(beforePub.json.funding.expected, 0)

    // Donor submits monetary contribution from public page -> updates expected/pledged, NOT received
    const pubDonate = await req('/api/public/events/e15/donate', {
      method: 'POST',
      body: {
        amount: 75000,
        method: 'bank',
        transferState: 'sent',
        who: 'Private Financial Donor QA',
        phone: '+234 809 777 6666',
        ref: 'TRF/PUB/991',
      },
    })
    assert.equal(pubDonate.status, 201)
    assert.ok(pubDonate.json.id)
    assert.equal(pubDonate.json.funding.expected, 75000)
    assert.equal(pubDonate.json.funding.pledged, 75000)
    assert.equal(pubDonate.json.funding.received, 0)
    assert.equal(pubDonate.json.funding.stillNeeded, 375000)

    // Verify public payload updates progress cleanly with zero donor PII leaked
    const afterDonate = await req('/api/public/events/e15')
    assert.equal(afterDonate.status, 200)
    assert.equal(afterDonate.json.funding.pledged, 75000)
    const afterSerialized = JSON.stringify(afterDonate.json)
    assert.ok(!afterSerialized.includes('Private Financial Donor QA'))
    assert.ok(!afterSerialized.includes('TRF/PUB/991'))

    // Organiser confirms receipt in Financial records -> moves from expected to received
    const confirmDonate = await req(`/api/financials/${pubDonate.json.id}`, {
      method: 'PATCH',
      cookie: adminCookie,
      body: { status: 'received' },
    })
    assert.equal(confirmDonate.status, 200)

    const afterConfirm = await req('/api/public/events/e15')
    assert.equal(afterConfirm.status, 200)
    assert.equal(afterConfirm.json.funding.received, 75000)
    assert.equal(afterConfirm.json.funding.expected, 0)
    assert.equal(afterConfirm.json.funding.stillNeeded, 375000)
  })

  it('9. Programme funding persistence & /api/public/discover verified-appeals / iftars directory', async () => {
    // Save programmeFunding via PATCH /api/org
    const pfRes = await req('/api/org', {
      method: 'PATCH',
      cookie: adminCookie,
      body: {
        programmeFunding: { p1448: { target: 5000000, tracking: 'pledged_and_received', note: 'Full Ramadan goal' } },
      },
    })
    assert.equal(pfRes.status, 200)

    const ws = await req('/api/workspace', { cookie: adminCookie })
    assert.equal(ws.status, 200)
    assert.equal(ws.json.org.programmeFunding.p1448.target, 5000000)

    // Before verification: unverified/in_review orgs stay completely hidden from /explore (both iftars and appeals)
    const discBefore = await req('/api/public/discover')
    assert.equal(discBefore.status, 200)
    assert.equal(discBefore.json.iftars.length, 0)
    assert.equal(discBefore.json.appeals.length, 0)
    const beforeStr = JSON.stringify(discBefore.json)
    assert.ok(!beforeStr.includes('Private Financial Donor QA'))

    // Admin verifies Al-Huda demo org
    const verifyRes = await req('/api/admin/organisations/org_alhuda/verification', {
      method: 'POST',
      headers: { 'x-admin-key': 'qa-admin-secret' },
      body: { status: 'verified' },
    })
    assert.equal(verifyRes.status, 200)

    // After verification: both iftars and appeals include verified org events with real funding progress & zero PII
    const discAfter = await req('/api/public/discover')
    assert.equal(discAfter.status, 200)
    assert.ok(Array.isArray(discAfter.json.iftars) && discAfter.json.iftars.length > 0)
    const e15Appeal = discAfter.json.appeals.find((a) => a.eventId === 'e15')
    assert.ok(e15Appeal, 'Verified org published event should appear in appeals')
    assert.equal(e15Appeal.verification, 'verified')
    assert.equal(e15Appeal.funding.target, 450000)
    assert.equal(e15Appeal.funding.received, 75000)
    assert.equal(e15Appeal.completed, false)
    const afterStr = JSON.stringify(discAfter.json)
    assert.ok(!afterStr.includes('Private Financial Donor QA'))
  })

  it('10. Email logo URL resolution & HTML templates always render IftarLink logo with dimensions', async () => {
    assert.equal(resolveLogoUrl(), 'https://iftarlink.vercel.app/logo-dark.png')
    assert.equal(resolveLogoUrl('http://localhost:8443'), 'https://iftarlink.vercel.app/logo-dark.png')
    assert.equal(resolveLogoUrl('https://iftarlink.vercel.app/app/settings'), 'https://iftarlink.vercel.app/logo-dark.png')
    assert.equal(resolveLogoUrl('https://custom.iftarlink.org/e/123'), 'https://custom.iftarlink.org/logo-dark.png')

    const rendered = emailLayout({ badge: 'New Pledge', title: 'Test Pledge', bodyHtml: '<p>Hi</p>' })
    assert.ok(rendered.includes('<img src="https://iftarlink.vercel.app/logo-dark.png" alt="IftarLink" width="56" height="36"'))

    const templates = ['confirm-signup.html', 'invite-user.html', 'magic-link.html', 'reset-password.html']
    for (const file of templates) {
      const html = readFileSync(path.join(process.cwd(), 'supabase', 'email-templates', file), 'utf8')
      assert.ok(html.includes('https://iftarlink.vercel.app/logo-dark.png'), `${file} must reference live HTTPS logo`)
      assert.ok(html.includes('width="56" height="36"'), `${file} must specify explicit width and height`)
    }

    const origFetch = global.fetch
    const prevKey = process.env.BREVO_API_KEY
    const prevSender = process.env.BREVO_SENDER_EMAIL
    const prevDisable = process.env.IFTARLINK_DISABLE_EMAIL
    const sentBodies = []

    try {
      process.env.BREVO_API_KEY = 'test-key'
      process.env.BREVO_SENDER_EMAIL = 'noreply@iftarlink.org'
      process.env.IFTARLINK_DISABLE_EMAIL = '0'
      global.fetch = async (_url, init) => {
        sentBodies.push(JSON.parse(init.body))
        return new Response(JSON.stringify({ messageId: 'msg_test' }), {
          status: 201,
          headers: { 'Content-Type': 'application/json' },
        })
      }

      await sendPledgeNotificationEmail({
        orgEmail: 'mosque@example.org',
        orgName: 'Masjid Al-Noor',
        eventName: 'Night 15 Iftar',
        item: 'Basmati Rice',
        qty: 5,
        unit: 'bags',
        donorName: 'Aisha',
        appUrl: 'http://localhost:8443',
      })
      await sendFinancialNotificationEmail({
        orgEmail: 'mosque@example.org',
        orgName: 'Masjid Al-Noor',
        amount: 50000,
        currency: 'NGN',
        method: 'bank',
        status: 'expected',
        donorName: 'Bilal',
      })
      await sendVolunteerNotificationEmail({
        orgEmail: 'mosque@example.org',
        orgName: 'Masjid Al-Noor',
        volunteerName: 'Zayd',
        volunteerPhone: '+2348000000000',
        volunteerEmail: 'zayd@example.org',
        roleNames: ['Serving & Hospitality'],
      })
      await sendContactFormEmail({
        name: 'Coordinator',
        org: 'Ummah Centre',
        email: 'coord@example.org',
        message: 'Testing pilot support message.',
      })

      assert.equal(sentBodies.length, 5)
      for (const payload of sentBodies) {
        assert.ok(
          payload.htmlContent.includes('<img src="https://iftarlink.vercel.app/logo-dark.png" alt="IftarLink" width="56" height="36"'),
          `Email "${payload.subject}" must include crisp HTTPS logo image`,
        )
      }
    } finally {
      global.fetch = origFetch
      if (prevKey === undefined) delete process.env.BREVO_API_KEY
      else process.env.BREVO_API_KEY = prevKey
      if (prevSender === undefined) delete process.env.BREVO_SENDER_EMAIL
      else process.env.BREVO_SENDER_EMAIL = prevSender
      if (prevDisable === undefined) delete process.env.IFTARLINK_DISABLE_EMAIL
      else process.env.IFTARLINK_DISABLE_EMAIL = prevDisable
    }
  })

  it('11. Committee-wide email fanout deduplication & branded donor thank-you / confirmation emails', async () => {
    process.env.IFTARLINK_DB_PATH = dbPath
    const { db, seedIfEmpty } = await import('../server/db.mjs')
    seedIfEmpty()
    const { getOrgNotificationRecipients } = await import('../server/orgRecipients.mjs')
    const { sendDonorConfirmedEmail, sendDonorThankYouEmail, sendPledgeNotificationEmail } = await import('../server/email.mjs')

    const orgRow = db.prepare('SELECT id, email FROM organisations LIMIT 1').get()
    assert.ok(orgRow?.id)

    db.prepare(
      `INSERT OR IGNORE INTO organisation_members (id, org_id, name, email, role_id, status) VALUES (?, ?, ?, ?, ?, ?)`,
    ).run('m_qa_active', orgRow.id, 'Committee Member', 'committee.qa@example.org', 'member', 'active')
    db.prepare(
      `INSERT OR IGNORE INTO organisation_members (id, org_id, name, email, role_id, status) VALUES (?, ?, ?, ?, ?, ?)`,
    ).run('m_qa_invited', orgRow.id, 'Treasurer', 'treasurer.qa@example.org', 'lead', 'invited')
    db.prepare(
      `INSERT OR IGNORE INTO organisation_members (id, org_id, name, email, role_id, status) VALUES (?, ?, ?, ?, ?, ?)`,
    ).run('m_qa_suspended', orgRow.id, 'Suspended User', 'suspended.qa@example.org', 'member', 'suspended')

    const recipients = await getOrgNotificationRecipients(orgRow.id, orgRow.email?.toUpperCase())
    const emails = recipients.map((r) => r.email.toLowerCase())
    assert.ok(emails.includes('committee.qa@example.org'))
    assert.ok(emails.includes('treasurer.qa@example.org'))
    assert.ok(!emails.includes('suspended.qa@example.org'))
    assert.equal(emails.length, new Set(emails).size, 'recipients must be deduplicated case-insensitively')

    const origFetch = global.fetch
    const prevKey = process.env.BREVO_API_KEY
    const prevSender = process.env.BREVO_SENDER_EMAIL
    const prevDisable = process.env.IFTARLINK_DISABLE_EMAIL
    const sentBodies = []
    try {
      process.env.BREVO_API_KEY = 'test-key'
      process.env.BREVO_SENDER_EMAIL = 'noreply@iftarlink.org'
      process.env.IFTARLINK_DISABLE_EMAIL = '0'
      global.fetch = async (_url, init) => {
        sentBodies.push(JSON.parse(init.body))
        return new Response(JSON.stringify({ messageId: 'msg_test' }), {
          status: 201,
          headers: { 'Content-Type': 'application/json' },
        })
      }

      await sendPledgeNotificationEmail({
        orgEmail: recipients,
        orgName: 'Masjid Al-Noor',
        eventName: 'Night 20',
        item: 'Dates',
        qty: 3,
        unit: 'cartons',
        donorName: 'Umar',
      })
      await sendDonorThankYouEmail({
        toEmail: 'donor@example.org',
        donorName: 'Umar',
        orgName: 'Masjid Al-Noor',
        eventName: 'Night 20',
        kind: 'financial',
        summary: '₦25,000 (Bank transfer)',
        appUrl: 'https://iftarlink.vercel.app/e/demo',
      })
      await sendDonorConfirmedEmail({
        toEmail: 'donor@example.org',
        donorName: 'Umar',
        orgName: 'Masjid Al-Noor',
        eventName: 'Night 20',
        kind: 'financial_received',
        summary: '₦25,000',
        appUrl: 'https://iftarlink.vercel.app/e/demo',
      })

      assert.equal(sentBodies.length, 3)
      assert.ok(sentBodies[0].to.some((t) => t.email === 'committee.qa@example.org'))
      assert.ok(sentBodies[0].to.some((t) => t.email === 'treasurer.qa@example.org'))
      assert.ok(!sentBodies[0].to.some((t) => t.email === 'suspended.qa@example.org'))
      assert.ok(sentBodies[1].htmlContent.includes('Jazakumullahu khayran'))
      assert.ok(sentBodies[2].htmlContent.includes('Funds received &amp; confirmed'))
      for (const payload of sentBodies) {
        assert.ok(payload.htmlContent.includes('<img src="https://iftarlink.vercel.app/logo-dark.png"'))
      }
    } finally {
      global.fetch = origFetch
      if (prevKey === undefined) delete process.env.BREVO_API_KEY
      else process.env.BREVO_API_KEY = prevKey
      if (prevSender === undefined) delete process.env.BREVO_SENDER_EMAIL
      else process.env.BREVO_SENDER_EMAIL = prevSender
      if (prevDisable === undefined) delete process.env.IFTARLINK_DISABLE_EMAIL
      else process.env.IFTARLINK_DISABLE_EMAIL = prevDisable
    }
  })

  it('12. Community push cooldown and verified-only gating on event publish notify', async () => {
    const { shouldSendCommunityEventPush } = await import('../server/handlers/event-published-notify.mjs')
    const now = Date.UTC(2026, 11, 16, 12, 0, 0)
    assert.equal(shouldSendCommunityEventPush(null, now), true)
    assert.equal(shouldSendCommunityEventPush(new Date(now - 2 * 60 * 60 * 1000).toISOString(), now), false)
    assert.equal(shouldSendCommunityEventPush(new Date(now - 13 * 60 * 60 * 1000).toISOString(), now), true)

    const unauth = await req('/api/event-published-notify', {
      method: 'POST',
      body: { eventId: 'e13' },
    })
    assert.equal(unauth.status, 401)

    const notifyRes = await req('/api/event-published-notify', {
      method: 'POST',
      cookie: adminCookie,
      body: { eventId: 'e13' },
    })
    assert.equal(notifyRes.status, 200)
    assert.equal(notifyRes.json.ok, true)
  })

  it('13. Verified organisation with active programme and 0 published events appears on /api/public/discover', async () => {
    process.env.IFTARLINK_DB_PATH = dbPath
    const { db } = await import('../server/db.mjs')

    const orgId = 'org_prog_only_qa'
    db.prepare(
      `INSERT OR REPLACE INTO organisations (id, name, slug, address, city, country, phone, email, timezone, currency, locale, plan_json, verification, bank_json)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      orgId,
      'Programme Only Mosque QA',
      'programme-only-mosque-qa',
      '5 Harmony Close',
      'Lagos',
      'Nigeria',
      '+2348000000099',
      'progonly@example.org',
      'Africa/Lagos',
      'NGN',
      'en-NG',
      '{}',
      'verified',
      JSON.stringify({
        bank: 'Jaiz Bank',
        name: 'Programme Only Mosque QA',
        number: '0099887766',
        programmeFunding: {
          prog_only_qa: { target: 250000, tracking: 'pledged_and_received', note: 'Ramadan food packs' },
        },
      }),
    )
    db.prepare(
      `INSERT OR REPLACE INTO ramadan_programmes (id, org_id, name, season, start_date, end_date, status, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run('prog_only_qa', orgId, 'Ramadan Food Bank 2027', '2027', '2027-02-08', '2027-03-09', 'active', '')

    const disc = await req('/api/public/discover')
    assert.equal(disc.status, 200)
    const found = disc.json.appeals.find((a) => a.eventId === `org-${orgId}`)
    assert.ok(found, 'verified org with programme and 0 events must appear in appeals')
    assert.equal(found.appealType, 'programme')
    assert.equal(found.eventName, 'Ramadan Food Bank 2027')
    assert.equal(found.funding.target, 250000)
    assert.equal(found.bank.number, '0099887766')

    db.prepare('DELETE FROM organisations WHERE id = ?').run(orgId)
  })

  it('14. Dynamic /share/o/:orgId generates Open Graph HTML with the verified organisation flyer', async () => {
    process.env.IFTARLINK_DB_PATH = dbPath
    const { db } = await import('../server/db.mjs')

    const orgId = 'org_share_flyer_qa'
    const flyerUrl = 'https://cdn.example.org/qa-mosque-flyer.jpg'
    db.prepare(
      `INSERT OR REPLACE INTO organisations (id, name, slug, address, city, country, phone, email, timezone, currency, locale, plan_json, verification, bank_json)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      orgId,
      'Flyer Preview Mosque',
      'flyer-preview-mosque',
      '10 Crescent St',
      'Abuja',
      'Nigeria',
      '+2348000000077',
      'flyer@example.org',
      'Africa/Lagos',
      'NGN',
      'en-NG',
      '{}',
      'verified',
      JSON.stringify({
        bank: 'Jaiz Bank',
        name: 'Flyer Preview Mosque',
        number: '0011223344',
        flyerUrl,
        programmeFunding: {
          prog_flyer_qa: { target: 500000, tracking: 'pledged_and_received', note: '' },
        },
      }),
    )
    db.prepare(
      `INSERT OR REPLACE INTO ramadan_programmes (id, org_id, name, season, start_date, end_date, status, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run('prog_flyer_qa', orgId, 'Ramadan Share Appeal', '2027', '2027-02-08', '2027-03-09', 'active', '')

    const botRes = await fetch(`${BASE_URL}/share/o/${orgId}`, {
      headers: { 'User-Agent': 'WhatsApp/2.23.20.0' },
    })
    assert.equal(botRes.status, 200)
    assert.ok((botRes.headers.get('content-type') || '').includes('text/html'))
    const botHtml = await botRes.text()
    assert.ok(botHtml.includes(`property="og:image" content="${flyerUrl}"`))
    assert.ok(botHtml.includes('property="og:image:type" content="image/jpeg"'))
    assert.ok(botHtml.includes('property="og:image:width" content="1200"'))
    assert.ok(botHtml.includes('property="og:image:height" content="630"'))
    assert.ok(botHtml.includes('name="twitter:card" content="summary_large_image"'))
    assert.ok(!botHtml.includes('http-equiv="refresh"'), 'crawler HTML must not include meta refresh')
    assert.ok(!botHtml.includes('window.location.replace'), 'crawler HTML must not include redirect script')

    const browserRes = await fetch(`${BASE_URL}/share/o/${orgId}`, {
      headers: { 'User-Agent': 'Mozilla/5.0' },
    })
    assert.equal(browserRes.status, 200)
    const browserHtml = await browserRes.text()
    assert.ok(!browserHtml.includes('http-equiv="refresh"'), 'browser HTML must not include meta refresh')
    assert.ok(browserHtml.includes('window.location.replace'))
    assert.ok(browserHtml.includes(`/explore?org=${orgId}`))

    db.prepare('DELETE FROM organisations WHERE id = ?').run(orgId)
  })
})
