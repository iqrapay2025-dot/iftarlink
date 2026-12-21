import healthHandler from '../server/handlers/health.mjs'
import contactHandler from '../server/handlers/contact.mjs'
import membersHandler from '../server/handlers/members.mjs'
import contributionsHandler from '../server/handlers/contributions.mjs'
import financialsHandler from '../server/handlers/financials.mjs'
import volunteerSignupsHandler from '../server/handlers/volunteer-signups.mjs'
import verificationEndorsementHandler from '../server/handlers/verification-endorsement.mjs'
import adminOverviewHandler from '../server/handlers/admin-overview.mjs'
import adminEventUnpublishHandler from '../server/handlers/admin-event-unpublish.mjs'
import adminOrgVerificationHandler from '../server/handlers/admin-org-verification.mjs'
import adminReportHandler from '../server/handlers/admin-report.mjs'
import publicEventHandler from '../server/handlers/public-event.mjs'
import publicDiscoverHandler from '../server/handlers/public-discover.mjs'
import publicEventDonateHandler from '../server/handlers/public-event-donate.mjs'
import publicEventPledgeHandler from '../server/handlers/public-event-pledge.mjs'
import publicEventVolunteerHandler from '../server/handlers/public-event-volunteer.mjs'
import publicEventReportHandler from '../server/handlers/public-event-report.mjs'
import publicPledgeHandler from '../server/handlers/public-pledge.mjs'
import publicGeocodeHandler from '../server/handlers/public-geocode.mjs'
import pushPublicKeyHandler from '../server/handlers/push-public-key.mjs'
import pushSubscribeHandler from '../server/handlers/push-subscribe.mjs'
import pushUnsubscribeHandler from '../server/handlers/push-unsubscribe.mjs'
import pushTestHandler from '../server/handlers/push-test.mjs'
import pushCommunitySubscribeHandler from '../server/handlers/push-community-subscribe.mjs'
import pushCommunityUnsubscribeHandler from '../server/handlers/push-community-unsubscribe.mjs'
import pushAdminHandler from '../server/handlers/push-admin.mjs'
import adminNotifyHandler from '../server/handlers/admin-notify.mjs'
import donorNotifyHandler from '../server/handlers/donor-notify.mjs'
import eventPublishedNotifyHandler from '../server/handlers/event-published-notify.mjs'
import sharePreviewHandler, { handlePublicFlyer } from '../server/handlers/share-preview.mjs'

export default async function handler(req, res) {
  const parsedUrl = new URL(req.url || '/', 'http://localhost')
  const rewritten = parsedUrl.searchParams.get('__path')
  const pathname = (
    rewritten !== null
      ? '/api/' + rewritten.replace(/^\/+/, '').replace(/\/+$/, '')
      : parsedUrl.pathname.replace(/\/+$/, '')
  ) || '/api'

  if (pathname === '/api/health') return healthHandler(req, res)
  if (pathname === '/api/public/discover') return publicDiscoverHandler(req, res)
  if (pathname === '/api/public/geocode') return publicGeocodeHandler(req, res)
  if (pathname === '/api/push/public-key') return pushPublicKeyHandler(req, res)
  if (pathname === '/api/push/subscribe') return pushSubscribeHandler(req, res)
  if (pathname === '/api/push/unsubscribe') return pushUnsubscribeHandler(req, res)
  if (pathname === '/api/push/test') return pushTestHandler(req, res)
  if (pathname === '/api/push/community/subscribe') return pushCommunitySubscribeHandler(req, res)
  if (pathname === '/api/push/community/unsubscribe') return pushCommunityUnsubscribeHandler(req, res)
  if (pathname === '/api/push/admin/subscribe') {
    req.query = { ...(req.query || {}), action: 'subscribe' }
    return pushAdminHandler(req, res)
  }
  if (pathname === '/api/push/admin/unsubscribe') {
    req.query = { ...(req.query || {}), action: 'unsubscribe' }
    return pushAdminHandler(req, res)
  }
  if (pathname === '/api/push/admin/test') {
    req.query = { ...(req.query || {}), action: 'test' }
    return pushAdminHandler(req, res)
  }
  if (pathname === '/api/admin-notify') return adminNotifyHandler(req, res)
  if (pathname === '/api/donor-notify') return donorNotifyHandler(req, res)
  if (pathname === '/api/event-published-notify') return eventPublishedNotifyHandler(req, res)
  if (pathname === '/api/contact') return contactHandler(req, res)
  if (pathname === '/api/members') return membersHandler(req, res)
  if (pathname === '/api/contributions') return contributionsHandler(req, res)
  if (pathname === '/api/financials') return financialsHandler(req, res)
  if (pathname === '/api/volunteer-signups') return volunteerSignupsHandler(req, res)
  if (pathname === '/api/verification-endorsement') return verificationEndorsementHandler(req, res)
  if (pathname === '/api/admin/overview') return adminOverviewHandler(req, res)

  let m
  if ((m = pathname.match(/^\/api\/share\/(o|e)\/([^/]+)$/))) {
    req.query = { ...(req.query || {}), kind: m[1], id: decodeURIComponent(m[2]) }
    return sharePreviewHandler(req, res)
  }
  if ((m = pathname.match(/^\/api\/public\/flyer\/(o|e)\/([^/]+)$/))) {
    req.query = { ...(req.query || {}), kind: m[1], id: decodeURIComponent(m[2]) }
    return handlePublicFlyer(req, res)
  }
  if ((m = pathname.match(/^\/api\/admin\/events\/([^/]+)\/unpublish$/))) {
    req.query = { ...(req.query || {}), id: decodeURIComponent(m[1]) }
    return adminEventUnpublishHandler(req, res)
  }
  if ((m = pathname.match(/^\/api\/admin\/organisations\/([^/]+)\/verification$/))) {
    req.query = { ...(req.query || {}), id: decodeURIComponent(m[1]) }
    return adminOrgVerificationHandler(req, res)
  }
  if ((m = pathname.match(/^\/api\/admin\/reports\/([^/]+)$/))) {
    req.query = { ...(req.query || {}), id: decodeURIComponent(m[1]) }
    return adminReportHandler(req, res)
  }
  if ((m = pathname.match(/^\/api\/public\/events\/([^/]+)\/donate$/))) {
    req.query = { ...(req.query || {}), id: decodeURIComponent(m[1]) }
    return publicEventDonateHandler(req, res)
  }
  if ((m = pathname.match(/^\/api\/public\/events\/([^/]+)\/pledge$/))) {
    req.query = { ...(req.query || {}), id: decodeURIComponent(m[1]) }
    return publicEventPledgeHandler(req, res)
  }
  if ((m = pathname.match(/^\/api\/public\/events\/([^/]+)\/volunteer$/))) {
    req.query = { ...(req.query || {}), id: decodeURIComponent(m[1]) }
    return publicEventVolunteerHandler(req, res)
  }
  if ((m = pathname.match(/^\/api\/public\/events\/([^/]+)\/report$/))) {
    req.query = { ...(req.query || {}), id: decodeURIComponent(m[1]) }
    return publicEventReportHandler(req, res)
  }
  if ((m = pathname.match(/^\/api\/public\/events\/([^/]+)$/))) {
    req.query = { ...(req.query || {}), id: decodeURIComponent(m[1]) }
    return publicEventHandler(req, res)
  }
  if ((m = pathname.match(/^\/api\/public\/pledges\/([^/]+)$/))) {
    req.query = { ...(req.query || {}), token: decodeURIComponent(m[1]) }
    return publicPledgeHandler(req, res)
  }

  return res.status(404).json({ error: 'API route not found' })
}
