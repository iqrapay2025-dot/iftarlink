# IftarLink — Bug & Defect Register

All defects discovered during the pre-launch QA and security audit are tracked below.

| ID | Severity | Module | Title | Status |
| --- | --- | --- | --- | --- |
| `DEF-001` | **CRITICAL** | `supabase/schema.sql` RLS | Over-permissive owner `INSERT` policy on `organisation_members` | **Fixed & Verified in Code** |
| `DEF-002` | **HIGH** | `server/index.mjs` RBAC | Missing `Contributions: manage` check on `PATCH /api/contributions/:id` | **Fixed & Verified** |
| `DEF-003` | **HIGH** | `server/index.mjs` Validation | Missing server-side positive numeric validation on requirements, pledges, financials & volunteer headcount | **Fixed & Verified** |
| `DEF-004` | **MEDIUM** | `supabase/schema.sql` RLS | Missing `INSERT` policy on `activity_logs` for org members | **Fixed in SQL** |
| `DEF-005` | **MEDIUM** | `server/index.mjs` Security Headers | HTTP security headers (`nosniff`, `DENY`, `Referrer-Policy`) omitted on API JSON responses | **Fixed & Verified** |
| `DEF-006` | **MEDIUM** | `server/index.mjs` Error Handling | Invalid JSON / oversized body returned HTTP `500` instead of `400` / `413` | **Fixed & Verified** |
| `DEF-007` | **MEDIUM** | `src/pages/*` Share Links | Hardcoded `iftarlink.example` placeholder URLs on copy/WhatsApp links | **Fixed & Verified** |
| `DEF-008` | **MEDIUM** | `src/lib/supabaseData.ts` | Client-side recurring sponsorships (`sponsorships` array) returns `[]` on initial Supabase hydration | **Open (Known Limitation)** |
| `DEF-009` | **HIGH** | Operational / Deployment | Live Supabase Auth Redirect URLs & Vercel env vars must be configured in external dashboards | **Pending Dashboard Action** |

---

## Detailed Defect Records

### `DEF-001` — Privilege Escalation in `organisation_members` Insert Policy
- **Severity:** CRITICAL
- **File:** [supabase/schema.sql](file:///c:/Users/hp/Desktop/websites%20folder/iftarlink/supabase/schema.sql#L364-L374)
- **Description:** The original onboarding policy allowed any authenticated user (`user_id = auth.uid()`) to insert a row with `role_key = 'owner'` for any `organisation_id`, even if that organisation already had members.
- **Root Cause:** Policy `WITH CHECK` omitted checking that the target organisation has zero existing members.
- **Fix Applied:** Added `AND NOT EXISTS (SELECT 1 FROM organisation_members existing WHERE existing.organisation_id = organisation_members.organisation_id)`.
- **Action Required:** Re-run updated `CREATE POLICY` in Supabase SQL Editor.

### `DEF-002` — Missing Permission Check on `PATCH /api/contributions/:id`
- **Severity:** HIGH
- **File:** [server/index.mjs](file:///c:/Users/hp/Desktop/websites%20folder/iftarlink/server/index.mjs#L483-L486)
- **Description:** Organisers without `Contributions: manage` permission (e.g., read-only `Amir` or logistics volunteer) could patch contribution quantities/status when hitting `PATCH /api/contributions/:id` directly.
- **Fix Applied:** Added `if (!checkPermission(req, 'Contributions', 'manage')) return sendJson(res, 403, { error: 'Forbidden' })`, plus strict auth guard (`401` under `IFTARLINK_STRICT_AUTH=1`).
- **Retest:** Verified in `tests/api.test.mjs` test #2.

### `DEF-003` — Missing Server-Side Positive Numeric Validation
- **Severity:** HIGH
- **File:** [server/index.mjs](file:///c:/Users/hp/Desktop/websites%20folder/iftarlink/server/index.mjs#L410-L635)
- **Description:** `POST /api/requirements`, `POST /api/contributions`, `POST /api/financials`, and `POST /api/volunteer-roles` accepted negative, zero, or `NaN` numeric quantities/amounts from direct API callers.
- **Fix Applied:** Enforced `Number.isFinite(...) && > 0` (`>= 1` for volunteer roles) plus non-empty required string checks, returning HTTP `400`.
- **Retest:** Verified `-10` requirement quantity and `-5000` financial amount both return HTTP `400` in `tests/api.test.mjs`.

### `DEF-004` — Missing `INSERT` Policy on `activity_logs`
- **Severity:** MEDIUM
- **File:** [supabase/schema.sql](file:///c:/Users/hp/Desktop/websites%20folder/iftarlink/supabase/schema.sql#L477-L482)
- **Description:** `activity_logs` had RLS enabled with only a `SELECT` policy, blocking `sbLogActivity` inserts from authenticated organisers.
- **Fix Applied:** Added `CREATE POLICY "Members insert own org activity logs" ON activity_logs FOR INSERT WITH CHECK (is_org_member(organisation_id));`.

### `DEF-005` — Missing HTTP Security Headers on API Responses
- **Severity:** MEDIUM
- **File:** [server/index.mjs](file:///c:/Users/hp/Desktop/websites%20folder/iftarlink/server/index.mjs#L11-L19)
- **Fix Applied:** Added `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, and `Referrer-Policy: strict-origin-when-cross-origin` to `sendJson`.
- **Retest:** Verified in `tests/api.test.mjs` test #1.

### `DEF-006` — HTTP 500 on Malformed JSON or Oversized Body
- **Severity:** MEDIUM
- **File:** [server/index.mjs](file:///c:/Users/hp/Desktop/websites%20folder/iftarlink/server/index.mjs#L816-L820)
- **Fix Applied:** Caught `Invalid JSON body` (`400`) and `Payload too large` (`413`) cleanly without leaking internal error strings in `500` responses.
- **Retest:** Verified `{bad json` returns `400` in `tests/api.test.mjs` test #7.

### `DEF-007` — Hardcoded `iftarlink.example` Copy/Share URLs
- **Severity:** MEDIUM
- **Files:** `src/pages/PublicEvent.tsx`, `src/pages/Events.tsx`, `src/pages/Volunteers.tsx`
- **Fix Applied:** Replaced with `${window.location.origin}` (with `https://iftarlink.vercel.app` fallback).

### `DEF-008` — Recurring Sponsorship Mapping Pending Full Supabase Delivery Sync
- **Severity:** MEDIUM
- **File:** [src/lib/supabaseData.ts](file:///c:/Users/hp/Desktop/websites%20folder/iftarlink/src/lib/supabaseData.ts#L225)
- **Description:** `fetchSupabaseWorkspace` currently returns `sponsorships: []` until `contribution_deliveries` + `sponsorships` table queries/mutations are wired in `supabaseData.ts` (note: local SQLite server `server/index.mjs` supports full recurring sponsorship + delivery schedules end to end).
- **Recommendation:** Wire `sbAddSponsorship` and `sbRecordDelivery` in `src/lib/supabaseData.ts` prior to enabling recurring sponsorships on multi-org Supabase workspaces.
