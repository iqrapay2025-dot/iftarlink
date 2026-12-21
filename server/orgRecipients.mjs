import { getSupabaseAdmin } from './supabaseAdmin.mjs'

function isValidEmail(email) {
  const s = String(email || '').trim()
  return Boolean(s && /^\S+@\S+\.\S+$/.test(s))
}

function dedupeRecipients(entries) {
  const seen = new Set()
  const out = []
  for (const entry of entries) {
    const email = typeof entry === 'string' ? entry.trim() : String(entry?.email || '').trim()
    if (!isValidEmail(email)) continue
    const key = email.toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    const name = typeof entry === 'string' ? '' : String(entry?.name || '').trim()
    out.push(name ? { email, name } : { email })
  }
  return out
}

/**
 * Resolve all notification recipients for an organisation:
 * the organisation's official email plus every active or invited committee member
 * (excluding suspended members), deduplicated case-insensitively.
 */
export async function getOrgNotificationRecipients(orgId, primaryOrgEmail = '') {
  const entries = []
  if (primaryOrgEmail) entries.push({ email: primaryOrgEmail })

  if (orgId) {
    const sb = getSupabaseAdmin()
    if (sb) {
      try {
        const [{ data: org }, { data: members }] = await Promise.all([
          sb.from('organisations').select('name, email').eq('id', orgId).maybeSingle(),
          sb
            .from('organisation_members')
            .select('name, email, status')
            .eq('organisation_id', orgId)
            .neq('status', 'suspended'),
        ])
        if (org?.email) entries.push({ email: org.email, name: org.name || '' })
        for (const m of members || []) {
          if (m?.email && m.status !== 'suspended') {
            entries.push({ email: m.email, name: m.name || '' })
          }
        }
        return dedupeRecipients(entries)
      } catch (err) {
        console.warn('[orgRecipients supabase]', err?.message || err)
      }
    }

    try {
      const { db } = await import('./db.mjs')
      const org = db.prepare('SELECT name, email FROM organisations WHERE id = ?').get(String(orgId))
      if (org?.email) entries.push({ email: org.email, name: org.name || '' })
      const members = db
        .prepare("SELECT name, email, status FROM organisation_members WHERE org_id = ? AND status <> 'suspended'")
        .all(String(orgId))
      for (const m of members || []) {
        if (m?.email) entries.push({ email: m.email, name: m.name || '' })
      }
    } catch (err) {
      console.warn('[orgRecipients sqlite]', err?.message || err)
    }
  }

  return dedupeRecipients(entries)
}
