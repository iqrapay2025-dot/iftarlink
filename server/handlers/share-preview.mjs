import { getOrigin } from './_auth.mjs'
import { computeFundingSummary } from '../fundingSummary.mjs'
import { getSupabaseAdmin } from '../supabaseAdmin.mjs'

function escHtml(v) {
  return String(v ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

function sendHtml(res, statusCode, html) {
  res.statusCode = statusCode
  res.setHeader('Content-Type', 'text/html; charset=utf-8')
  res.setHeader('Cache-Control', 'public, max-age=300')
  res.setHeader('Vary', 'User-Agent')
  res.end(html)
}

function isLinkPreviewBot(req) {
  const ua = String(req?.headers?.['user-agent'] || '')
  return /whatsapp|facebookexternalhit|facebot|twitterbot|telegrambot|slackbot|discordbot|linkedinbot|applebot|imessage|googlebot|bingbot|embedly|pinterest|vkshare|preview|crawler|spider|bot/i.test(ua)
}

function inferImageMime(url, fallback = 'image/jpeg') {
  try {
    const pathname = new URL(String(url || '').trim()).pathname.toLowerCase()
    if (pathname.endsWith('.png')) return 'image/png'
    if (pathname.endsWith('.webp')) return 'image/webp'
    if (pathname.endsWith('.gif')) return 'image/gif'
    if (pathname.endsWith('.jpg') || pathname.endsWith('.jpeg')) return 'image/jpeg'
  } catch {
    // fall back below
  }
  return fallback
}

function sendRedirect(res, location) {
  res.statusCode = 302
  res.setHeader('Location', location)
  res.setHeader('Cache-Control', 'public, max-age=300')
  res.end()
}

function formatMoneySimple(amount, currency = 'NGN') {
  const raw = String(currency || 'NGN').trim().toUpperCase()
  const sym = raw === 'NGN' || raw === '₦' ? '₦' : raw === 'GBP' || raw === '£' ? '£' : raw === 'GHS' ? 'GHS ' : `${raw} `
  return `${sym}${Number(amount || 0).toLocaleString('en-NG')}`
}

function isSafeHttpsOrHttp(url) {
  try {
    const u = new URL(String(url || '').trim())
    return u.protocol === 'https:' || u.protocol === 'http:'
  } catch {
    return false
  }
}

function parseDataImageUri(raw) {
  const m = String(raw || '').trim().match(/^data:(image\/(?:png|jpeg|jpg|webp|gif));base64,([A-Za-z0-9+/=]+)$/i)
  if (!m) return null
  const mime = m[1].toLowerCase() === 'image/jpg' ? 'image/jpeg' : m[1].toLowerCase()
  return { mime, buffer: Buffer.from(m[2], 'base64') }
}

async function resolveShareData(kind, id) {
  const sb = getSupabaseAdmin()
  if (sb) {
    if (kind === 'o') {
      const [{ data: org }, { data: progs }, { data: contribs }] = await Promise.all([
        sb
          .from('organisations')
          .select('id, name, city, country, currency, verification_status, bank_details')
          .eq('id', id)
          .maybeSingle(),
        sb
          .from('ramadan_programmes')
          .select('id, name, status')
          .eq('organisation_id', id),
        sb
          .from('contributions')
          .select('amount_ngn, status')
          .eq('organisation_id', id)
          .eq('kind', 'financial'),
      ])
      if (!org || org.verification_status !== 'verified') return null
      const bd = org.bank_details && typeof org.bank_details === 'object' ? org.bank_details : {}
      const progFund = bd.programmeFunding && typeof bd.programmeFunding === 'object' ? bd.programmeFunding : {}
      const activeProg = (progs || []).find((p) => p.status === 'active') || (progs || [])[0] || null
      const progCfg = activeProg ? progFund[activeProg.id] : Object.values(progFund).find((c) => Number(c?.target) > 0)
      const funding = computeFundingSummary(progCfg, contribs || [])
      const flyerUrl = String(bd.flyerUrl || bd.logoUrl || '')
      return {
        kind: 'o',
        id: org.id,
        title: `${org.name} — ${activeProg?.name || 'Ramadan Iftar Appeal'}`,
        orgName: org.name,
        city: String(org.city || '').trim(),
        currency: org.currency || 'NGN',
        funding,
        bank: { bank: bd.bank || '', number: bd.number || '', name: bd.name || '' },
        flyerUrl,
        redirectPath: `/explore?org=${encodeURIComponent(org.id)}`,
      }
    }

    const { data: ev } = await sb
      .from('iftar_events')
      .select('id, organisation_id, programme_id, name, event_date, serve_time, venue, status')
      .eq('id', id)
      .maybeSingle()
    if (!ev || !['published', 'completed'].includes(ev.status)) return null
    const [{ data: org }, { data: contribs }] = await Promise.all([
      sb
        .from('organisations')
        .select('id, name, city, country, currency, verification_status, bank_details')
        .eq('id', ev.organisation_id)
        .maybeSingle(),
      sb
        .from('contributions')
        .select('amount_ngn, status')
        .eq('event_id', ev.id)
        .eq('kind', 'financial'),
    ])
    if (!org || org.verification_status !== 'verified') return null
    const bd = org.bank_details && typeof org.bank_details === 'object' ? org.bank_details : {}
    const evFund = bd.eventFunding && typeof bd.eventFunding === 'object' ? bd.eventFunding : {}
    const progFund = bd.programmeFunding && typeof bd.programmeFunding === 'object' ? bd.programmeFunding : {}
    const cfg = Number(evFund[ev.id]?.target || 0) > 0 ? evFund[ev.id] : progFund[ev.programme_id]
    const funding = computeFundingSummary(cfg, contribs || [])
    const flyerUrl = String(bd.eventFlyers?.[ev.id] || bd.flyerUrl || bd.logoUrl || '')
    return {
      kind: 'e',
      id: ev.id,
      title: `${org.name} — ${ev.name}`,
      orgName: org.name,
      city: String(org.city || '').trim(),
      currency: org.currency || 'NGN',
      funding,
      bank: { bank: bd.bank || '', number: bd.number || '', name: bd.name || '' },
      flyerUrl,
      redirectPath: `/e/${encodeURIComponent(ev.id)}`,
    }
  }

  // Local SQLite fallback only outside Vercel
  if (process.env.VERCEL === '1') return null
  const { db } = await import('../db.mjs')
  if (kind === 'o') {
    const org = db
      .prepare('SELECT id, name, city, country, currency, verification, bank_json FROM organisations WHERE id = ?')
      .get(id)
    if (!org || org.verification !== 'verified') return null
    let bd = {}
    try {
      bd = JSON.parse(org.bank_json || '{}')
    } catch {
      bd = {}
    }
    const prog =
      db.prepare("SELECT id, name, status FROM ramadan_programmes WHERE org_id = ? AND status = 'active' LIMIT 1").get(id) ||
      db.prepare('SELECT id, name, status FROM ramadan_programmes WHERE org_id = ? LIMIT 1').get(id)
    const progFund = bd.programmeFunding && typeof bd.programmeFunding === 'object' ? bd.programmeFunding : {}
    const progCfg = prog ? progFund[prog.id] : Object.values(progFund).find((c) => Number(c?.target) > 0)
    const finRows = db.prepare('SELECT amount, status FROM financial_records WHERE org_id = ?').all(id)
    const funding = computeFundingSummary(progCfg, finRows)
    const flyerUrl = String(bd.flyerUrl || bd.logoUrl || '')
    return {
      kind: 'o',
      id: org.id,
      title: `${org.name} — ${prog?.name || 'Ramadan Iftar Appeal'}`,
      orgName: org.name,
      city: String(org.city || '').trim(),
      currency: org.currency || 'NGN',
      funding,
      bank: { bank: bd.bank || '', number: bd.number || '', name: bd.name || '' },
      flyerUrl,
      redirectPath: `/explore?org=${encodeURIComponent(org.id)}`,
    }
  }

  const ev = db.prepare('SELECT id, org_id, programme_id, name, status FROM iftar_events WHERE id = ?').get(id)
  if (!ev || !['published', 'completed'].includes(ev.status)) return null
  const org = db
    .prepare('SELECT id, name, city, country, currency, verification, bank_json FROM organisations WHERE id = ?')
    .get(ev.org_id)
  if (!org || org.verification !== 'verified') return null
  let bd = {}
  try {
    bd = JSON.parse(org.bank_json || '{}')
  } catch {
    bd = {}
  }
  const evFund = bd.eventFunding && typeof bd.eventFunding === 'object' ? bd.eventFunding : {}
  const progFund = bd.programmeFunding && typeof bd.programmeFunding === 'object' ? bd.programmeFunding : {}
  const cfg = Number(evFund[ev.id]?.target || 0) > 0 ? evFund[ev.id] : progFund[ev.programme_id]
  const finRows = db.prepare('SELECT amount, status FROM financial_records WHERE org_id = ? AND event_id = ?').all(org.id, ev.id)
  const funding = computeFundingSummary(cfg, finRows)
  const flyerUrl = String(bd.eventFlyers?.[ev.id] || bd.flyerUrl || bd.logoUrl || '')
  return {
    kind: 'e',
    id: ev.id,
    title: `${org.name} — ${ev.name}`,
    orgName: org.name,
    city: String(org.city || '').trim(),
    currency: org.currency || 'NGN',
    funding,
    bank: { bank: bd.bank || '', number: bd.number || '', name: bd.name || '' },
    flyerUrl,
    redirectPath: `/e/${encodeURIComponent(ev.id)}`,
  }
}

export async function handlePublicFlyer(req, res) {
  try {
    const kind = req.query?.kind === 'e' ? 'e' : 'o'
    const id = Array.isArray(req.query?.id) ? req.query.id[0] : String(req.query?.id || '')
    const origin = getOrigin(req) || 'https://iftarlink.vercel.app'
    const fallbackImg = `${origin}/images/explore-community.jpg`
    if (!id) return sendRedirect(res, fallbackImg)

    const data = await resolveShareData(kind, id)
    if (!data || !data.flyerUrl) return sendRedirect(res, fallbackImg)

    if (isSafeHttpsOrHttp(data.flyerUrl)) {
      return sendRedirect(res, data.flyerUrl)
    }
    const parsed = parseDataImageUri(data.flyerUrl)
    if (parsed) {
      res.statusCode = 200
      res.setHeader('Content-Type', parsed.mime)
      res.setHeader('Cache-Control', 'public, max-age=86400')
      res.end(parsed.buffer)
      return
    }
    return sendRedirect(res, fallbackImg)
  } catch (err) {
    console.error('[public flyer error]', err)
    return sendRedirect(res, '/images/explore-community.jpg')
  }
}

export default async function handler(req, res) {
  try {
    const kind = req.query?.kind === 'e' ? 'e' : 'o'
    const id = Array.isArray(req.query?.id) ? req.query.id[0] : String(req.query?.id || '')
    const origin = getOrigin(req) || 'https://iftarlink.vercel.app'
    const fallbackUrl = `${origin}/explore`
    const fallbackImg = `${origin}/images/explore-community.jpg`

    const isBot = isLinkPreviewBot(req)
    const data = id ? await resolveShareData(kind, id) : null
    if (!data) {
      const fallbackImgType = inferImageMime(fallbackImg)
      return sendHtml(
        res,
        200,
        `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>IftarLink — Support Verified Ramadan Iftars</title>
  <link rel="canonical" href="${escHtml(fallbackUrl)}" />
  <meta property="og:type" content="website" />
  <meta property="og:site_name" content="IftarLink" />
  <meta property="og:title" content="Support Verified Ramadan Iftars | IftarLink" />
  <meta property="og:description" content="Discover verified mosques and Muslim organisations seeking support, with direct bank transfers and zero platform fees." />
  <meta property="og:image" content="${escHtml(fallbackImg)}" />
  <meta property="og:image:type" content="${escHtml(fallbackImgType)}" />
  <meta property="og:image:width" content="1200" />
  <meta property="og:image:height" content="630" />
  <meta property="og:url" content="${escHtml(fallbackUrl)}" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="Support Verified Ramadan Iftars | IftarLink" />
  <meta name="twitter:description" content="Discover verified mosques and Muslim organisations seeking support, with direct bank transfers and zero platform fees." />
  <meta name="twitter:image" content="${escHtml(fallbackImg)}" />
  <meta name="twitter:image:alt" content="IftarLink verified Ramadan iftars" />
</head>
<body>
  ${isBot ? '' : `<script>window.location.replace(${JSON.stringify(fallbackUrl)});</script>`}
  <p>Redirecting to <a href="${escHtml(fallbackUrl)}">IftarLink Explore</a>...</p>
</body>
</html>`,
      )
    }

    const descParts = []
    if (data.city) descParts.push(data.city)
    if (data.funding.target > 0) {
      descParts.push(
        `${formatMoneySimple(data.funding.pledged, data.currency)} of ${formatMoneySimple(data.funding.target, data.currency)}`,
      )
    }
    if (data.bank.bank && data.bank.number) {
      descParts.push(`Direct transfer: ${data.bank.bank} ${data.bank.number}`)
    }
    descParts.push('Support directly on IftarLink (₦0 fees).')
    const description = descParts.join(' · ')

    const parsedDataUri = !isSafeHttpsOrHttp(data.flyerUrl) ? parseDataImageUri(data.flyerUrl) : null
    const ogImage = isSafeHttpsOrHttp(data.flyerUrl)
      ? data.flyerUrl
      : parsedDataUri
        ? `${origin}/api/public/flyer/${data.kind}/${encodeURIComponent(data.id)}`
        : fallbackImg
    const ogImageType = parsedDataUri ? parsedDataUri.mime : inferImageMime(ogImage)
    const imageAlt = `${data.orgName} official flyer`
    const shareUrl = `${origin}/share/${data.kind}/${encodeURIComponent(data.id)}`
    const targetUrl = `${origin}${data.redirectPath}`

    return sendHtml(
      res,
      200,
      `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escHtml(data.title)} | IftarLink</title>
  <link rel="canonical" href="${escHtml(shareUrl)}" />
  <meta name="description" content="${escHtml(description)}" />
  <meta property="og:type" content="website" />
  <meta property="og:site_name" content="IftarLink" />
  <meta property="og:title" content="${escHtml(data.title)}" />
  <meta property="og:description" content="${escHtml(description)}" />
  <meta property="og:image" content="${escHtml(ogImage)}" />
  <meta property="og:image:secure_url" content="${escHtml(ogImage)}" />
  <meta property="og:image:type" content="${escHtml(ogImageType)}" />
  <meta property="og:image:width" content="1200" />
  <meta property="og:image:height" content="630" />
  <meta property="og:image:alt" content="${escHtml(imageAlt)}" />
  <meta property="og:url" content="${escHtml(shareUrl)}" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${escHtml(data.title)}" />
  <meta name="twitter:description" content="${escHtml(description)}" />
  <meta name="twitter:image" content="${escHtml(ogImage)}" />
  <meta name="twitter:image:alt" content="${escHtml(imageAlt)}" />
</head>
<body style="margin:0;padding:24px;background:#e9eed8;font-family:system-ui,-apple-system,sans-serif;color:#0d1f19;text-align:center;">
  <div style="max-width:520px;margin:40px auto;background:#ffffff;border:1px solid #d8dfc2;border-radius:16px;padding:24px;">
    <img src="${escHtml(ogImage)}" alt="${escHtml(data.orgName)}" style="width:100%;max-height:360px;object-fit:contain;border-radius:10px;background:#0b2b23;margin-bottom:16px;" />
    <h1 style="font-size:20px;margin:0 0 8px;">${escHtml(data.title)}</h1>
    <p style="font-size:14px;color:#4b5a52;margin:0 0 18px;">${escHtml(description)}</p>
    <a href="${escHtml(targetUrl)}" style="display:inline-block;padding:10px 22px;background:#0b2b23;color:#d3f564;border-radius:999px;font-weight:700;text-decoration:none;">View &amp; support on IftarLink →</a>
  </div>
  ${isBot ? '' : `<script>window.location.replace(${JSON.stringify(targetUrl)});</script>`}
</body>
</html>`,
    )
  } catch (err) {
    console.error('[share preview error]', err)
    return sendRedirect(res, '/explore')
  }
}
