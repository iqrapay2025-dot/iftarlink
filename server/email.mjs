import fs from 'node:fs'
import path from 'node:path'

function loadEnvFile(filename) {
  try {
    const filePath = path.join(process.cwd(), filename)
    if (!fs.existsSync(filePath)) return
    const raw = fs.readFileSync(filePath, 'utf8')
    for (const line of raw.split(/\r?\n/)) {
      const trimmed = line.trim()
      if (!trimmed || trimmed.startsWith('#')) continue
      const eq = trimmed.indexOf('=')
      if (eq <= 0) continue
      const key = trimmed.slice(0, eq).trim()
      let val = trimmed.slice(eq + 1).trim()
      if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
        val = val.slice(1, -1)
      }
      if (process.env[key] === undefined) {
        process.env[key] = val
      }
    }
  } catch {
    // Ignore env read errors; fallback to existing process.env
  }
}

loadEnvFile('.env.local')
loadEnvFile('.env')

function esc(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

function isValidEmail(email) {
  const s = String(email || '').trim()
  return s.includes('@') && /^\S+@\S+\.\S+$/.test(s)
}

const DEFAULT_PUBLIC_ORIGIN = 'https://iftarlink.vercel.app'

function extractHttpsOrigin(candidate) {
  const raw = String(candidate || '').trim()
  if (!raw) return ''
  try {
    const normalized = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`
    const parsed = new URL(normalized)
    if (parsed.protocol !== 'https:') return ''
    const host = parsed.hostname.toLowerCase()
    if (!host || host === 'localhost' || host === '127.0.0.1' || host === '0.0.0.0') return ''
    return parsed.origin
  } catch {
    return ''
  }
}

export function resolvePublicOrigin(appUrl) {
  return (
    extractHttpsOrigin(process.env.APP_URL || process.env.SITE_URL) ||
    extractHttpsOrigin(process.env.VERCEL_PROJECT_PRODUCTION_URL) ||
    extractHttpsOrigin(appUrl) ||
    DEFAULT_PUBLIC_ORIGIN
  )
}

export function resolveLogoUrl(appUrl) {
  const custom = String(process.env.EMAIL_LOGO_URL || '').trim()
  if (custom) {
    try {
      const parsed = new URL(custom)
      if (parsed.protocol === 'https:') return parsed.toString()
    } catch {
      // Ignore invalid EMAIL_LOGO_URL
    }
  }
  return `${resolvePublicOrigin(appUrl)}/logo-dark.png`
}

function detailTable(rows) {
  const validRows = rows.filter(([, val]) => val !== undefined && val !== null && String(val).trim() !== '')
  if (!validRows.length) return ''
  const trs = validRows
    .map(
      ([label, val], idx) => `
      <tr>
        <td style="padding:10px 14px;font-size:13px;color:#4b5a52;font-weight:600;width:36%;vertical-align:top;${idx > 0 ? 'border-top:1px solid #d8dfc2;' : ''}">${esc(label)}</td>
        <td style="padding:10px 14px;font-size:14px;color:#0d1f19;font-weight:500;vertical-align:top;${idx > 0 ? 'border-top:1px solid #d8dfc2;' : ''}">${esc(val)}</td>
      </tr>`,
    )
    .join('')

  return `
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:18px 0;background-color:#f5f8ea;border:1px solid #d8dfc2;border-radius:10px;border-collapse:separate;">
      ${trs}
    </table>`
}

function safeHttpLink(href) {
  const raw = String(href || '').trim()
  if (!raw) return ''
  try {
    const parsed = new URL(raw)
    return parsed.protocol === 'https:' || parsed.protocol === 'http:' ? parsed.toString() : ''
  } catch {
    return ''
  }
}

function ctaButton(label, href) {
  const safe = safeHttpLink(href)
  if (!safe) return ''
  return `
    <table role="presentation" cellpadding="0" cellspacing="0" style="margin:24px 0 18px;">
      <tr>
        <td align="center" style="border-radius:999px;background-color:#17714a;">
          <a href="${esc(safe)}" target="_blank" rel="noopener noreferrer" style="display:inline-block;padding:12px 24px;font-size:14px;font-weight:600;color:#ffffff;text-decoration:none;border-radius:999px;letter-spacing:0.01em;">${esc(label)}</a>
        </td>
      </tr>
    </table>`
}

export function emailLayout({ badge, title, preheader, bodyHtml, appUrl, footerNote }) {
  const origin = resolvePublicOrigin(appUrl)
  const logoUrl = resolveLogoUrl(appUrl)
  const brandHeader = logoUrl
    ? `<img src="${esc(logoUrl)}" alt="IftarLink" width="56" height="36" style="display:block;width:56px;height:36px;border:0;outline:none;text-decoration:none;color:#ffffff;font-size:18px;font-weight:700;" />`
    : `<table role="presentation" cellpadding="0" cellspacing="0">
         <tr>
           <td style="width:28px;height:28px;border-radius:8px;background-color:#17714a;border:1px solid #86f0b4;text-align:center;vertical-align:middle;font-size:15px;color:#86f0b4;font-weight:700;">&#9790;</td>
           <td style="padding-left:10px;font-size:17px;font-weight:700;color:#ffffff;letter-spacing:-0.01em;">IftarLink</td>
         </tr>
       </table>`

  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width,initial-scale=1.0" />
    <title>${esc(title)}</title>
  </head>
  <body style="margin:0;padding:0;background-color:#e9eed8;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#0d1f19;-webkit-font-smoothing:antialiased;">
    <div style="display:none;max-height:0;overflow:hidden;opacity:0;mso-hide:all;">
      ${esc(preheader || title)}
    </div>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#e9eed8;padding:28px 14px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:580px;background-color:#ffffff;border:1px solid #d8dfc2;border-radius:16px;overflow:hidden;border-collapse:separate;">
            <tr>
              <td style="height:4px;background-color:#86f0b4;font-size:0;line-height:0;">&nbsp;</td>
            </tr>
            <tr>
              <td style="background-color:#0b2b23;padding:24px 28px;">
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
                  <tr>
                    <td align="left" valign="middle">${brandHeader}</td>
                    ${
                      badge
                        ? `<td align="right" valign="middle">
                             <span style="display:inline-block;padding:4px 10px;border-radius:999px;background-color:#17714a;border:1px solid #1f8a5b;color:#86f0b4;font-size:11px;font-weight:700;letter-spacing:0.05em;text-transform:uppercase;">${esc(badge)}</span>
                           </td>`
                        : ''
                    }
                  </tr>
                </table>
                <h1 style="margin:18px 0 0;font-size:22px;line-height:1.3;font-weight:700;color:#ffffff;letter-spacing:-0.01em;">${esc(title)}</h1>
              </td>
            </tr>
            <tr>
              <td style="padding:28px;font-size:15px;line-height:1.65;color:#0d1f19;">
                ${bodyHtml}
              </td>
            </tr>
            <tr>
              <td style="background-color:#f5f8ea;border-top:1px solid #d8dfc2;padding:18px 28px;font-size:12px;line-height:1.5;color:#4b5a52;">
                ${footerNote ? `<div style="margin-bottom:6px;color:#0d1f19;">${esc(footerNote)}</div>` : ''}
                <div>IftarLink &middot; Ramadan Iftar Coordination for Mosques &amp; Muslim Organisations</div>
                <table role="presentation" cellpadding="0" cellspacing="0" style="margin-top:12px;">
                  <tr>
                    <td style="padding-right:8px;">
                      <a href="https://www.instagram.com/iftarlink/" target="_blank" rel="noopener noreferrer" style="display:inline-block;padding:6px 12px;background-color:#ffffff;border:1px solid #d8dfc2;border-radius:999px;font-size:12px;font-weight:600;color:#0b2b23;text-decoration:none;">
                        <img src="${esc(origin)}/icons/instagram-email.png" alt="Instagram" width="14" height="14" style="display:inline-block;vertical-align:-2px;margin-right:6px;border:0;outline:none;" />Instagram
                      </a>
                    </td>
                    <td>
                      <a href="https://x.com/iftarlink" target="_blank" rel="noopener noreferrer" style="display:inline-block;padding:6px 12px;background-color:#ffffff;border:1px solid #d8dfc2;border-radius:999px;font-size:12px;font-weight:600;color:#0b2b23;text-decoration:none;">
                        <img src="${esc(origin)}/icons/x-email.png" alt="X" width="13" height="13" style="display:inline-block;vertical-align:-2px;margin-right:6px;border:0;outline:none;" />X
                      </a>
                    </td>
                  </tr>
                </table>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`
}

export function isEmailConfigured() {
  return Boolean(process.env.BREVO_API_KEY && process.env.BREVO_SENDER_EMAIL)
}

export async function sendBrevoEmail({ to, subject, html, text, replyTo }) {
  if (process.env.IFTARLINK_DISABLE_EMAIL === '1' || !isEmailConfigured()) {
    return { sent: false, reason: 'disabled_or_unconfigured' }
  }

  const rawList = Array.isArray(to) ? to : [to]
  const seenEmails = new Set()
  const recipients = []
  for (const entry of rawList) {
    const email = typeof entry === 'string' ? entry.trim() : String(entry?.email || '').trim()
    if (!isValidEmail(email)) continue
    const key = email.toLowerCase()
    if (seenEmails.has(key)) continue
    seenEmails.add(key)
    const name = typeof entry === 'object' && entry?.name ? String(entry.name).trim() : ''
    recipients.push(name ? { email, name } : { email })
  }

  if (!recipients.length) {
    return { sent: false, reason: 'no_valid_recipients' }
  }

  try {
    const response = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: {
        accept: 'application/json',
        'content-type': 'application/json',
        'api-key': process.env.BREVO_API_KEY,
      },
      body: JSON.stringify({
        sender: {
          email: process.env.BREVO_SENDER_EMAIL,
          name: process.env.BREVO_SENDER_NAME || 'IftarLink',
        },
        to: recipients,
        ...(replyTo?.email && isValidEmail(replyTo.email)
          ? {
              replyTo: {
                email: String(replyTo.email).trim(),
                ...(replyTo.name && String(replyTo.name).trim() ? { name: String(replyTo.name).trim() } : {}),
              },
            }
          : {}),
        subject: String(subject || 'Notification from IftarLink'),
        htmlContent: html,
        textContent: text,
      }),
    })

    const payload = await response.json().catch(() => null)
    if (!response.ok) {
      console.error(`[brevo email error] status=${response.status} message=${payload?.message || response.statusText}`)
      return { sent: false, error: payload?.message || `HTTP ${response.status}` }
    }
    return { sent: true, messageId: payload?.messageId }
  } catch (err) {
    console.error('[brevo email error]', err?.message || err)
    return { sent: false, error: err?.message || 'Network error' }
  }
}

export async function sendCommitteeInviteEmail({ toEmail, toName, orgName, roleName, inviterName, appUrl }) {
  const org = orgName || 'your organisation'
  const role = roleName || 'Committee member'
  const inviter = inviterName || org
  const greeting = toName ? `Assalamu alaikum ${toName},` : 'Assalamu alaikum,'
  const link = appUrl || ''

  return sendBrevoEmail({
    to: [{ email: toEmail, name: toName }],
    subject: `You're invited to join ${org} on IftarLink`,
    html: emailLayout({
      badge: 'Committee Invite',
      title: `Join ${org} on IftarLink`,
      preheader: `${inviter} invited you as ${role} for ${org}.`,
      appUrl: link,
      footerNote: link ? `Direct link: ${link}` : 'Accept your invitation by signing in to IftarLink with this email address.',
      bodyHtml: `
        <p style="margin:0 0 14px;">${esc(greeting)}</p>
        <p style="margin:0 0 14px;color:#4b5a52;">
          <strong style="color:#0d1f19;">${esc(inviter)}</strong> has invited you to join the <strong style="color:#0d1f19;">${esc(org)}</strong> iftar planning committee.
        </p>
        ${detailTable([
          ['Organisation', org],
          ['Assigned role', role],
          ['Invited by', inviter],
          ['Email', toEmail],
        ])}
        ${ctaButton('Open IftarLink Workspace', link)}
        <p style="margin:0;font-size:13px;color:#4b5a52;">Sign in with <strong>${esc(toEmail)}</strong> to view events, manage pledges, and coordinate with your team.</p>
      `,
    }),
    text: `${greeting}\n\n${inviter} has invited you to join ${org} on IftarLink as ${role}.${link ? `\n\nOpen workspace: ${link}` : ''}`,
  })
}

function resolveOrgRecipients(orgEmail, orgName) {
  const list = Array.isArray(orgEmail) ? orgEmail : orgEmail ? [orgEmail] : []
  const cleaned = list
    .map((entry) => {
      if (typeof entry === 'string') {
        const email = entry.trim()
        return isValidEmail(email) ? { email, name: orgName || 'Organiser' } : null
      }
      if (entry && isValidEmail(entry.email)) {
        const email = String(entry.email).trim()
        const name = String(entry.name || orgName || 'Organiser').trim()
        return { email, name }
      }
      return null
    })
    .filter(Boolean)
  if (!cleaned.length && isValidEmail(process.env.BREVO_SENDER_EMAIL)) {
    cleaned.push({ email: process.env.BREVO_SENDER_EMAIL, name: orgName || 'Organiser' })
  }
  return cleaned
}

export async function sendPledgeNotificationEmail({ orgEmail, orgName, eventName, item, qty, unit, donorName, donorPhone, delivery, source, appUrl }) {
  const recipients = resolveOrgRecipients(orgEmail, orgName)
  if (!recipients.length) return { sent: false, reason: 'no_org_email' }

  const org = orgName || 'Organiser'
  const ev = eventName || 'Iftar event'
  const qtyText = `${qty} ${unit || ''}`.trim()
  const srcLabel = source === 'public' ? 'Public event page' : 'Organiser workspace'

  return sendBrevoEmail({
    to: recipients,
    subject: `New pledge for ${ev}: ${qtyText} of ${item}`,
    html: emailLayout({
      badge: 'New Pledge',
      title: `${qtyText} of ${item}`,
      preheader: `${donorName || 'A contributor'} pledged ${qtyText} of ${item} for ${ev}.`,
      appUrl,
      footerNote: 'Log into your Contributions dashboard to confirm receipt once items arrive.',
      bodyHtml: `
        <p style="margin:0 0 14px;">Assalamu alaikum ${esc(org)},</p>
        <p style="margin:0 0 14px;color:#4b5a52;">A new food or item pledge has been recorded for <strong style="color:#0d1f19;">${esc(ev)}</strong>.</p>
        ${detailTable([
          ['Event', ev],
          ['Item & quantity', `${qtyText} of ${item}`],
          ['Contributor', donorName || 'Anonymous contributor'],
          ['Phone', donorPhone],
          ['Delivery method', delivery],
          ['Source', srcLabel],
        ])}
      `,
    }),
    text: `Assalamu alaikum ${org},\n\nNew pledge for ${ev}:\n- Item: ${qtyText} of ${item}\n- Contributor: ${donorName || 'Anonymous'}${donorPhone ? `\n- Phone: ${donorPhone}` : ''}${delivery ? `\n- Delivery: ${delivery}` : ''}\n- Source: ${srcLabel}`,
  })
}

export async function sendFinancialNotificationEmail({ orgEmail, orgName, amount, currency, method, status, donorName, note, appUrl }) {
  const recipients = resolveOrgRecipients(orgEmail, orgName)
  if (!recipients.length) return { sent: false, reason: 'no_org_email' }

  const org = orgName || 'Organiser'
  const rawCurr = String(currency || 'NGN').trim().toUpperCase()
  const sym = rawCurr === 'NGN' || rawCurr === '₦' ? '₦' : rawCurr === 'GBP' || rawCurr === '£' ? '£' : rawCurr === 'GHS' ? 'GHS ' : `${rawCurr} `
  const formatted = `${sym}${Number(amount || 0).toLocaleString()}`
  const statusLabel = status === 'received' ? 'Received' : 'Expected / Pending'
  const methodLabel = method === 'bank' ? 'Bank transfer' : method === 'cash' ? 'Cash' : method || 'Transfer'

  return sendBrevoEmail({
    to: recipients,
    subject: `Financial contribution (${statusLabel}): ${formatted}`,
    html: emailLayout({
      badge: status === 'received' ? 'Funds Received' : 'Expected Funds',
      title: `${formatted} — ${statusLabel}`,
      preheader: `Financial contribution of ${formatted} from ${donorName || 'Anonymous'} (${statusLabel}).`,
      appUrl,
      footerNote: 'View and reconcile all contributions inside your Financials tab.',
      bodyHtml: `
        <p style="margin:0 0 14px;">Assalamu alaikum ${esc(org)},</p>
        <p style="margin:0 0 14px;color:#4b5a52;">A financial contribution has been recorded in your IftarLink workspace.</p>
        ${detailTable([
          ['Amount', formatted],
          ['Status', statusLabel],
          ['Payment method', methodLabel],
          ['Contributor', donorName || 'Anonymous contributor'],
          ['Notes', note],
        ])}
      `,
    }),
    text: `Assalamu alaikum ${org},\n\nFinancial contribution recorded:\n- Amount: ${formatted}\n- Status: ${statusLabel}\n- Method: ${methodLabel}\n- Contributor: ${donorName || 'Anonymous'}${note ? `\n- Note: ${note}` : ''}`,
  })
}

export async function sendVolunteerNotificationEmail({ orgEmail, orgName, volunteerName, volunteerPhone, volunteerEmail, roleNames, appUrl }) {
  const org = orgName || 'Organiser'
  const roles = Array.isArray(roleNames) && roleNames.length ? roleNames.join(', ') : 'Iftar support'
  const recipients = resolveOrgRecipients(orgEmail, orgName)

  const results = []
  if (recipients.length) {
    results.push(
      await sendBrevoEmail({
        to: recipients,
        subject: `New volunteer signup: ${volunteerName}`,
        html: emailLayout({
          badge: 'Volunteer Signup',
          title: `${volunteerName} offered to help`,
          preheader: `${volunteerName} signed up for: ${roles}.`,
          appUrl,
          footerNote: 'Confirm or assign shifts inside your Volunteers dashboard.',
          bodyHtml: `
            <p style="margin:0 0 14px;">Assalamu alaikum ${esc(org)},</p>
            <p style="margin:0 0 14px;color:#4b5a52;"><strong style="color:#0d1f19;">${esc(volunteerName)}</strong> registered interest in volunteering for your iftar programme.</p>
            ${detailTable([
              ['Volunteer', volunteerName],
              ['Selected roles', roles],
              ['Phone', volunteerPhone],
              ['Email', volunteerEmail],
            ])}
          `,
        }),
        text: `Assalamu alaikum ${org},\n\n${volunteerName} signed up to volunteer.\n- Roles: ${roles}${volunteerPhone ? `\n- Phone: ${volunteerPhone}` : ''}${volunteerEmail ? `\n- Email: ${volunteerEmail}` : ''}`,
      }),
    )
  }

  if (isValidEmail(volunteerEmail)) {
    results.push(
      await sendBrevoEmail({
        to: [{ email: volunteerEmail, name: volunteerName }],
        subject: `Volunteer signup received — ${org}`,
        html: emailLayout({
          badge: 'Confirmation',
          title: 'Thank you for volunteering!',
          preheader: `We received your volunteer signup with ${org}.`,
          appUrl,
          footerNote: `The ${org} organising committee will contact you shortly.`,
          bodyHtml: `
            <p style="margin:0 0 14px;">Assalamu alaikum ${esc(volunteerName)},</p>
            <p style="margin:0 0 14px;color:#4b5a52;">JazakAllahu khairan for offering your time with <strong style="color:#0d1f19;">${esc(org)}</strong>.</p>
            ${detailTable([
              ['Organisation', org],
              ['Roles requested', roles],
              ['Contact phone', volunteerPhone],
            ])}
            <p style="margin:0;color:#4b5a52;">The organising committee has received your signup and will reach out to confirm your shift and arrival details.</p>
          `,
        }),
        text: `Assalamu alaikum ${volunteerName},\n\nThank you for offering to volunteer with ${org} for: ${roles}. The organising committee will reach out to confirm your shift.`,
      }),
    )
  }

  return results[0] || { sent: false, reason: 'no_valid_recipients' }
}

export async function sendWelcomeEmail({ toEmail, toName, orgName, appUrl }) {
  const org = orgName || 'IftarLink'
  const name = toName || 'Organiser'
  const link = appUrl || ''
  return sendBrevoEmail({
    to: [{ email: toEmail, name }],
    subject: `Welcome to IftarLink, ${name}`,
    html: emailLayout({
      badge: 'Welcome',
      title: 'Your IftarLink workspace is ready',
      preheader: 'Set up your Ramadan programme, publish iftar events, and invite your committee.',
      appUrl: link,
      footerNote: 'Need help getting started? Reply to this email or check your workspace checklist.',
      bodyHtml: `
        <p style="margin:0 0 14px;">Assalamu alaikum ${esc(name)},</p>
        <p style="margin:0 0 14px;color:#4b5a52;">Welcome to <strong style="color:#0d1f19;">IftarLink</strong>. Your organiser account is set up and ready for Ramadan coordination.</p>
        ${detailTable([
          ['Account', toEmail],
          ['Workspace', org],
        ])}
        <p style="margin:0 0 6px;font-weight:600;color:#0d1f19;">Next steps in your workspace:</p>
        <ul style="margin:0 0 14px;padding-left:18px;color:#4b5a52;">
          <li style="margin-bottom:6px;">Complete your mosque or organisation verification details</li>
          <li style="margin-bottom:6px;">Create your Ramadan programme and publish your iftar dates</li>
          <li>Share public pledge links and invite your planning committee</li>
        </ul>
        ${ctaButton('Open Your Workspace', link)}
      `,
    }),
    text: `Assalamu alaikum ${name},\n\nYour IftarLink account is ready.${link ? ` Open your workspace: ${link}` : ''}`,
  })
}

export async function sendPasswordResetEmail({ toEmail, appUrl }) {
  const link = appUrl || ''
  return sendBrevoEmail({
    to: [{ email: toEmail }],
    subject: 'Reset your IftarLink password',
    html: emailLayout({
      badge: 'Security',
      title: 'Password reset request',
      preheader: 'Instructions to reset your IftarLink account password.',
      appUrl: link,
      footerNote: 'If you did not request a password reset, you can safely ignore this email.',
      bodyHtml: `
        <p style="margin:0 0 14px;">Assalamu alaikum,</p>
        <p style="margin:0 0 14px;color:#4b5a52;">We received a request to reset the password for the IftarLink account associated with <strong style="color:#0d1f19;">${esc(toEmail)}</strong>.</p>
        ${ctaButton('Return to IftarLink', link)}
        <p style="margin:0;font-size:13px;color:#4b5a52;">For your security, never share your password or verification links with anyone else.</p>
      `,
    }),
    text: `Assalamu alaikum,\n\nWe received a request to reset the password for ${toEmail}.${link ? `\nOpen IftarLink: ${link}` : ''}\nIf you did not request this, you can safely ignore this email.`,
  })
}

export async function sendVerificationDecisionEmail({ toEmail, orgName, decision, reason, appUrl }) {
  const org = orgName || 'your organisation'
  const link = appUrl || ''
  const approved = decision === 'verified'
  const recipients = resolveOrgRecipients(toEmail, org)

  return sendBrevoEmail({
    to: recipients,
    subject: approved
      ? `${org} is now verified on IftarLink`
      : `Update on ${org}'s IftarLink verification request`,
    html: emailLayout({
      badge: approved ? 'Verified' : 'Action Needed',
      title: approved ? 'Your organisation is now verified' : 'Verification requires an update',
      preheader: approved
        ? `${org} has passed verification and your Verified badge is now live.`
        : `Please review feedback on ${org}'s verification request.`,
      appUrl: link,
      footerNote: approved
        ? 'Your Verified badge is now shown on all published iftar pages.'
        : 'Update your details in Organisation Settings → Verification and re-submit for review.',
      bodyHtml: approved
        ? `
          <p style="margin:0 0 14px;">Assalamu alaikum ${esc(org)},</p>
          <p style="margin:0 0 14px;color:#4b5a52;">
            Your verification documents and official details for <strong style="color:#0d1f19;">${esc(org)}</strong> have been reviewed and approved. Your public iftar pages now display the <strong style="color:#17714a;">Verified Organisation</strong> badge so contributors can donate with confidence.
          </p>
          ${detailTable([
            ['Organisation', org],
            ['Status', 'Verified'],
          ])}
          ${ctaButton('Open Your Workspace', link)}
        `
        : `
          <p style="margin:0 0 14px;">Assalamu alaikum ${esc(org)},</p>
          <p style="margin:0 0 14px;color:#4b5a52;">
            We reviewed your verification request for <strong style="color:#0d1f19;">${esc(org)}</strong> and need additional details before granting the Verified badge.
          </p>
          ${detailTable([
            ['Organisation', org],
            ['Status', 'Needs update'],
            ['Reviewer notes', reason || 'Please confirm your official mosque/organisation address, bank account name matching your organisation, and contact person.'],
          ])}
          ${ctaButton('Update Verification Details', link)}
        `,
    }),
    text: approved
      ? `Assalamu alaikum ${org},\n\nYour organisation has been verified on IftarLink. Your Verified badge is now live on public iftar pages.${link ? `\nOpen workspace: ${link}` : ''}`
      : `Assalamu alaikum ${org},\n\nYour IftarLink verification request needs an update.${reason ? `\nReviewer notes: ${reason}` : ''}${link ? `\nUpdate details: ${link}` : ''}`,
  })
}

export async function sendLeadershipEndorsementEmail({ toEmail, toName, orgName, imamName, imamPhone, regRef, bankSummary, appUrl }) {
  if (!isValidEmail(toEmail)) return { sent: false, reason: 'no_valid_recipient' }
  const org = orgName || 'your organisation'
  const link = appUrl || ''
  const officer = toName || 'Officer'

  return sendBrevoEmail({
    to: [{ email: toEmail, name: toName || org }],
    subject: `Verification check: ${org} submitted details on IftarLink`,
    html: emailLayout({
      badge: 'Anti-Fraud Check',
      title: `Confirm verification request for ${org}`,
      preheader: `${imamName || 'An organiser'} listed you as a leadership officer on IftarLink.`,
      appUrl: link,
      footerNote: 'If you did not authorise this submission, reply immediately or alert the IftarLink team so we can freeze the listing.',
      bodyHtml: `
        <p style="margin:0 0 14px;">Assalamu alaikum ${esc(officer)},</p>
        <p style="margin:0 0 14px;color:#4b5a52;">
          Someone submitted a verification request for <strong style="color:#0d1f19;">${esc(org)}</strong> on IftarLink and listed you as a secondary mosque/organisation officer (Secretary or Treasurer).
        </p>
        ${detailTable([
          ['Organisation', org],
          ['Lead contact', imamName],
          ['Lead phone', imamPhone],
          ['Registration / ref', regRef],
          ['Receiving account', bankSummary],
        ])}
        <p style="margin:0;color:#4b5a52;">
          We send this cross-check so nobody can impersonate your mosque or collect donations without leadership awareness. If this is legitimate, no action is required. If anything looks wrong, reply to this email immediately.
        </p>
        ${ctaButton('View Platform', link)}
      `,
    }),
    text: `Assalamu alaikum ${officer},\n\nA verification request for ${org} was submitted on IftarLink listing you as an officer.\n- Lead contact: ${imamName || 'N/A'}\n- Lead phone: ${imamPhone || 'N/A'}\n- Registration ref: ${regRef || 'N/A'}\n- Account: ${bankSummary || 'N/A'}\n\nIf you did not authorise this, reply immediately.`,
  })
}

export async function sendContactFormEmail({ name, org, email, message, appUrl }) {
  const target = process.env.SUPPORT_EMAIL || 'iftarlink@gmail.com'
  if (!isValidEmail(target)) return { sent: false, reason: 'no_support_email' }
  return sendBrevoEmail({
    to: [{ email: target, name: 'IftarLink Support' }],
    replyTo: { email, name },
    subject: `IftarLink inquiry from ${name}${org ? ` (${org})` : ''}`,
    html: emailLayout({
      badge: 'Contact Form',
      title: 'New Pilot / Support Inquiry',
      preheader: `${name} sent a message via the IftarLink contact page.`,
      appUrl,
      footerNote: `Reply directly to ${email}.`,
      bodyHtml: `
        ${detailTable([
          ['Name', name],
          ['Organisation', org || 'Not specified'],
          ['Reply email', email],
        ])}
        <div style="margin-top:14px;padding:14px;background-color:#f5f8ea;border:1px solid #d8dfc2;border-radius:10px;white-space:pre-wrap;font-size:14px;color:#0d1f19;">${esc(message)}</div>
      `,
    }),
    text: `New IftarLink Contact Inquiry\n- Name: ${name}\n- Organisation: ${org || 'N/A'}\n- Email: ${email}\n\nMessage:\n${message}`,
  })
}

export async function sendAdminOrgNotificationEmail({ kind, orgName, city, state, country, email, phone, bankSummary, appUrl }) {
  const adminList = String(process.env.ADMIN_EMAILS || '')
    .split(',')
    .map((e) => e.trim())
    .filter(isValidEmail)
  const fallback = String(process.env.SUPPORT_EMAIL || 'iftarlink@gmail.com').trim()
  const recipients = adminList.length ? adminList : isValidEmail(fallback) ? [fallback] : []
  if (!recipients.length) return { sent: false, reason: 'no_admin_email' }

  const isSubmission = kind === 'verification_submitted'
  const org = orgName || 'A mosque / organisation'
  const location = [city, state && state !== city ? state : '', country].filter(Boolean).join(', ')
  const link = appUrl ? `${String(appUrl).replace(/\/+$/, '')}/admin` : ''

  return sendBrevoEmail({
    to: recipients.map((addr) => ({ email: addr, name: 'IftarLink Admin' })),
    subject: isSubmission
      ? `Review ready: ${org} submitted verification on IftarLink`
      : `New organisation registered: ${org}`,
    html: emailLayout({
      badge: isSubmission ? 'Verification Ready' : 'New Registration',
      title: isSubmission ? `${org} submitted for review` : `${org} joined IftarLink`,
      preheader: isSubmission
        ? `${org} submitted verification details and awaits Admin approval.`
        : `${org} completed registration on IftarLink.`,
      appUrl,
      footerNote: 'Approve verified mosques in /admin so they appear publicly on /explore.',
      bodyHtml: `
        <p style="margin:0 0 14px;color:#4b5a52;">
          ${isSubmission
            ? `<strong style="color:#0d1f19;">${esc(org)}</strong> has submitted their bank & leadership endorsement details and is waiting for Admin verification.`
            : `<strong style="color:#0d1f19;">${esc(org)}</strong> just finished setting up their workspace on IftarLink.`}
        </p>
        ${detailTable([
          ['Organisation', org],
          ['Location', location || 'Not set yet'],
          ['Official email', email || '—'],
          ['Phone', phone || '—'],
          ...(bankSummary ? [['Receiving account', bankSummary]] : []),
        ])}
        ${ctaButton('Review in Admin Panel', link)}
      `,
    }),
    text: `${isSubmission ? 'Verification submitted for review' : 'New organisation registered'}: ${org}\nLocation: ${location || 'N/A'}\nEmail: ${email || 'N/A'}\nPhone: ${phone || 'N/A'}${link ? `\nAdmin panel: ${link}` : ''}`,
  })
}

export async function sendDonorThankYouEmail({ toEmail, donorName, orgName, eventName, kind, summary, appUrl }) {
  if (!isValidEmail(toEmail)) return { sent: false, reason: 'no_donor_email' }
  const org = orgName || 'the organising committee'
  const ev = eventName || 'Ramadan iftar'
  const name = donorName || 'Supporter'
  const isMoney = kind === 'financial'

  return sendBrevoEmail({
    to: [{ email: toEmail, name }],
    subject: `Jazakumullahu khayran — ${isMoney ? 'Donation' : 'Food pledge'} logged for ${org}`,
    html: emailLayout({
      badge: isMoney ? 'Donation Logged' : 'Pledge Received',
      title: 'Jazakumullahu khayran!',
      preheader: `Your ${isMoney ? 'monetary support' : 'food pledge'} for ${org} has been sent to their committee.`,
      appUrl,
      footerNote: `You will receive another update once ${org} confirms receipt.`,
      bodyHtml: `
        <p style="margin:0 0 14px;">Assalamu alaikum ${esc(name)},</p>
        <p style="margin:0 0 14px;color:#4b5a52;">
          Thank you for supporting <strong style="color:#0d1f19;">${esc(org)}</strong> on IftarLink. Your ${isMoney ? 'financial contribution' : 'food pledge'} has been logged and the organising committee has been notified.
        </p>
        ${detailTable([
          ['Organisation', org],
          ['Event', ev],
          [isMoney ? 'Contribution' : 'Pledge details', summary],
          ['Status', 'Awaiting organiser confirmation'],
        ])}
        ${appUrl ? ctaButton('View Iftar Page', appUrl) : ''}
      `,
    }),
    text: `Assalamu alaikum ${name},\n\nJazakumullahu khayran for supporting ${org} (${ev}).\n${isMoney ? 'Contribution' : 'Pledge'}: ${summary}\nStatus: Awaiting organiser confirmation.${appUrl ? `\nEvent page: ${appUrl}` : ''}`,
  })
}

export async function sendDonorConfirmedEmail({ toEmail, donorName, orgName, eventName, kind, summary, appUrl }) {
  if (!isValidEmail(toEmail)) return { sent: false, reason: 'no_donor_email' }
  const org = orgName || 'the organising committee'
  const ev = eventName || 'Ramadan iftar'
  const name = donorName || 'Supporter'
  const statusText =
    kind === 'financial_received'
      ? 'Funds received & confirmed'
      : kind === 'pledge_received'
        ? 'Food items received'
        : 'Pledge confirmed by committee'

  return sendBrevoEmail({
    to: [{ email: toEmail, name }],
    subject: `${statusText} — ${org}`,
    html: emailLayout({
      badge: 'Confirmed',
      title: `${statusText}`,
      preheader: `${org} updated your contribution status to: ${statusText}.`,
      appUrl,
      footerNote: 'May Allah accept it from you and reward you abundantly.',
      bodyHtml: `
        <p style="margin:0 0 14px;">Assalamu alaikum ${esc(name)},</p>
        <p style="margin:0 0 14px;color:#4b5a52;">
          <strong style="color:#0d1f19;">${esc(org)}</strong> has confirmed your support for <strong style="color:#0d1f19;">${esc(ev)}</strong>. May Allah reward you for helping feed fasting believers.
        </p>
        ${detailTable([
          ['Organisation', org],
          ['Event', ev],
          ['Contribution', summary],
          ['Status', statusText],
        ])}
        ${appUrl ? ctaButton('View Event Progress', appUrl) : ''}
      `,
    }),
    text: `Assalamu alaikum ${name},\n\n${org} has marked your support for ${ev} as: ${statusText}.\nContribution: ${summary}${appUrl ? `\nView event: ${appUrl}` : ''}`,
  })
}
