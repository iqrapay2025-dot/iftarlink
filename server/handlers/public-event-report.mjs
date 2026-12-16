import { checkRateLimit, parseBody } from './_auth.mjs'
import { sendBrevoEmail } from '../email.mjs'
import { sendPushToAdmins } from '../push.mjs'
import { getSupabaseAdmin } from '../supabaseAdmin.mjs'

function esc(v) {
  return String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' })
  }

  try {
    if (!(await checkRateLimit(req, 'public_report', 10, 60_000))) {
      return res.status(429).json({ error: 'Too many requests. Please try again shortly.' })
    }
    const eventId = Array.isArray(req.query?.id) ? req.query.id[0] : String(req.query?.id || '')
    const b = await parseBody(req)
    const reason = String(b.reason || '').trim()
    const detail = String(b.detail || '').trim()
    if (!reason) return res.status(400).json({ error: 'Reason is required' })

    const sb = getSupabaseAdmin()
    if (sb) {
      try {
        await sb.from('page_reports').insert({ event_id: eventId, reason, detail })
      } catch {
        // Ignore optional report table insert failures
      }
    }

    const adminEmails = String(process.env.ADMIN_EMAILS || process.env.BREVO_SENDER_EMAIL || '')
      .split(',')
      .map((s) => s.trim())
      .filter((s) => s.includes('@'))

    if (adminEmails.length) {
      await sendBrevoEmail({
        to: adminEmails,
        subject: `IftarLink Fraud Report: Event ${eventId} (${reason})`,
        html: `<p>A user reported public event <strong>${esc(eventId)}</strong>.</p><p><strong>Reason:</strong> ${esc(reason)}</p><p><strong>Detail:</strong> ${esc(detail || 'None provided')}</p>`,
        text: `Report for event ${eventId}\nReason: ${reason}\nDetail: ${detail || 'None'}`,
      })
    }

    await sendPushToAdmins({
      title: 'Public page reported',
      body: `Reason: ${reason}${detail ? ` — ${detail}` : ''}`,
      url: '/admin',
      tag: `report-${eventId}`,
    })

    return res.status(201).json({ ok: true })
  } catch (err) {
    if (err?.message === 'Payload too large') return res.status(413).json({ error: 'Payload too large' })
    console.error('[vercel public report error]', err)
    return res.status(500).json({ error: 'Internal server error' })
  }
}
