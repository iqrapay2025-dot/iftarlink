import { isVercelAdmin } from '../_auth.mjs'
import { getSupabaseAdmin } from '../../server/supabaseAdmin.mjs'

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' })
  }

  try {
    if (!(await isVercelAdmin(req))) {
      return res.status(403).json({ error: 'Admin access required' })
    }

    const sb = getSupabaseAdmin()
    if (!sb) {
      return res.status(500).json({
        error: 'Supabase Admin is not configured on the server',
        hint: 'Add SUPABASE_SERVICE_ROLE_KEY (and SUPABASE_URL or VITE_SUPABASE_URL) in Vercel Project Settings -> Environment Variables, then redeploy.',
      })
    }

    const [{ data: sbOrgs, error: orgErr }, { data: sbEvents, error: evErr }, { data: sbContribs }] = await Promise.all([
      sb.from('organisations').select('*').order('created_at', { ascending: false }),
      sb.from('iftar_events').select('id, organisation_id, name, event_date, status, venue, expected_guests').order('event_date', { ascending: false }),
      sb.from('contributions').select('organisation_id'),
    ])

    if (orgErr) {
      return res.status(500).json({ error: orgErr.message, hint: orgErr.hint || undefined })
    }
    if (evErr) {
      return res.status(500).json({ error: evErr.message, hint: evErr.hint || undefined })
    }

    const orgMap = new Map()
    const eventCountByOrg = new Map()
    const pledgeCountByOrg = new Map()

    for (const ev of sbEvents || []) {
      eventCountByOrg.set(ev.organisation_id, (eventCountByOrg.get(ev.organisation_id) || 0) + 1)
    }
    for (const c of sbContribs || []) {
      pledgeCountByOrg.set(c.organisation_id, (pledgeCountByOrg.get(c.organisation_id) || 0) + 1)
    }

    const organisations = await Promise.all(
      (sbOrgs || []).map(async (o) => {
        orgMap.set(o.id, o)
        const bankRaw = o.bank_details && typeof o.bank_details === 'object' ? structuredClone(o.bank_details) : {}
        const proofDoc = bankRaw?.verificationProof?.proofDoc
        if (typeof proofDoc === 'string' && proofDoc.startsWith('storage://verification-docs/')) {
          const objPath = proofDoc.slice('storage://verification-docs/'.length)
          const { data: signed } = await sb.storage.from('verification-docs').createSignedUrl(objPath, 3600).catch(() => ({ data: null }))
          if (signed?.signedUrl) {
            bankRaw.verificationProof.proofDoc = signed.signedUrl
          }
        }
        return {
          id: o.id,
          name: o.name,
          slug: o.slug,
          address: o.address || '',
          city: o.city || '',
          country: o.country || '',
          phone: o.phone || '',
          email: o.email,
          verification: o.verification_status || 'in_review',
          bank: bankRaw,
          eventCount: eventCountByOrg.get(o.id) || 0,
          pledgeCount: pledgeCountByOrg.get(o.id) || 0,
          createdAt: o.created_at,
        }
      }),
    )

    const events = (sbEvents || []).map((e) => {
      const ownerOrg = orgMap.get(e.organisation_id)
      return {
        id: e.id,
        name: e.name,
        date: e.event_date,
        status: e.status,
        venue: e.venue,
        expected: e.expected_guests,
        org_name: ownerOrg?.name || null,
        org_verification: ownerOrg?.verification_status || null,
      }
    })

    const reports = []
    const stats = {
      pendingReview: organisations.filter((o) => o.verification === 'in_review').length,
      verifiedOrgs: organisations.filter((o) => o.verification === 'verified').length,
      publishedEvents: events.filter((e) => e.status === 'published').length,
      openReports: reports.length,
    }

    return res.status(200).json({
      stats,
      organisations,
      reports,
      events,
      dataSource: 'supabase',
      adminProtected: Boolean(process.env.ADMIN_EMAILS || process.env.ADMIN_ACCESS_KEY),
    })
  } catch (err) {
    console.error('[vercel admin overview error]', err)
    return res.status(500).json({ error: err?.message || 'Internal server error', hint: err?.hint || undefined })
  }
}
