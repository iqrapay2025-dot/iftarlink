# IftarLink — Team Walkthrough, Architecture & Review Guide

> **Tagline:** *Bringing communities together, one meal at a time.*  
> **Live Production URL:** `https://iftarlink.vercel.app`  
> **Initial Market & Defaults:** Nigeria (`Africa/Lagos`, `NGN`, adaptable for international expansion)  
> **Specification:** Aligned with `IftarLink_Product_Strategy_and_PRD_v3.1.docx`

This document is designed for team review. It explains what we have built, how every page connects, the technical & security architecture, what is ready for launch, and where your questions and suggestions go.

---

## 1. What IftarLink Does (Core Product Principles)

IftarLink helps mosques, Muslim Students' Associations (MSAs), estates, and community feeding committees coordinate Ramadan iftar programmes without spreadsheet chaos or WhatsApp message loss.

Four non-negotiable product rules shaped everything we built:
1. **Coordination without coercion:** Pledges, sponsorships, and volunteer sign-ups are voluntary. Surplus items are flagged (never rejected), and missed deliveries are never gamified or publicly shamed.
2. **A promise is not a delivery:** Pledges and confirmed deliveries are tracked separately. Items or transfers count as **received** only after an authorised organiser records actual receipt.
3. **No payments handled at launch:** IftarLink never holds, escrows, or routes charitable money. Organisations continue using their own verified bank accounts and cash-handling controls.
4. **Privacy by default:** Public pages show aggregate requirement bars only. Donor names, phone numbers, financial totals, and volunteer contact details stay inside the private workspace.

---

## 2. How Every Page Connects (4 Zones)

```mermaid
flowchart LR
    subgraph Z1["1. Public Marketing Site"]
      Home["/ Home"]
      Feat["/features"]
      How["/how-it-works"]
      Org["/organisations"]
      Plans["/plans"]
      Trust["/trust"]
      Terms["/terms"]
      Contact["/contact"]
    end

    subgraph Z2["2. Account & Setup"]
      SignUp["/signup"]
      SignIn["/signin"]
      Onboard["/onboarding (3 steps)"]
    end

    subgraph Z3["3. Organiser Workspace (/app)"]
      Over["/app Overview"]
      Prog["/app/programmes"]
      Events["/app/events"]
      Contrib["/app/contributions"]
      Spons["/app/sponsorships"]
      Vol["/app/volunteers"]
      Log["/app/logistics"]
      Set["/app/settings"]
    end

    subgraph Z4["4. Public Community Page (No Login)"]
      Pub["/e/:id Public Event Page"]
      Manage["/e/:id/manage/:cid Guest Pledge Link"]
    end

    Z1 -->|"Get started free"| SignUp
    Z1 -->|"Sign in"| SignIn
    Z1 -->|"Try sample page"| Pub
    Z1 -->|"Try demo workspace"| Over
    SignUp -->|"Accept Terms & Trust"| Onboard
    Onboard -->|"Save Mosque & Programme"| Over
    SignIn -->|"Authenticated"| Over
    Events -->|"Share WhatsApp link / Preview (?preview=1)"| Pub
    Pub -->|"Back to workspace (in preview mode)"| Over
    Pub -->|"Pledge submitted"| Manage
    Pub -->|"Pledge / Volunteer recorded"| Contrib
    Pub -->|"Shift signup recorded"| Vol
```

---

## 3. Complete Page-by-Page Breakdown

### Zone 1: Public Marketing Website (For Committees & Visitors)
All marketing pages share the floating glass navbar and footer, custom SEO metadata, Open Graph previews, and structured JSON-LD data.

| Route | Page Title | Purpose & Key Sections |
| --- | --- | --- |
| `/` | Home | Hero value proposition + interactive phone mockup, segmented Core Features tabs (`Programmes`, `Food & contributions`, `Sponsors & volunteers`, `Logistics`), responsive 4-card / carousel showcase, 4-step workflow, trust pillars, and free-first sustainability summary. |
| `/features` | Features | Deep dive into all 6 platform modules with jump links (`#programmes`, `#contributions`, `#sponsorships`, `#volunteers`, `#logistics`, `#public-pages`). |
| `/how-it-works` | How It Works | Step-by-step walkthrough from mosque setup and publishing a WhatsApp link to recording gate receipts, with a direct link to the live sample event (`/e/e13`). |
| `/organisations` | For Organisations | Flexible governance model (Owner, Amir/Oversight, Committee Lead, Member) showing how committees configure their own role permissions without rigid hierarchy assumptions. |
| `/plans` | Plans & Sustainability | Explains the **Free at launch** core tier, proposed future Pro & Enterprise directions (with no premature hardcoded prices), optional add-ons, sponsored access for foundations/NGOs, 6 charitable safeguards, and the 4-phase roadmap. |
| `/trust` | Trust & Privacy | Privacy-by-default commitments, verification rules, non-payment-processor positioning, and community safety reporting. |
| `/terms` | Terms & Conditions | Plain-language 10-section Terms linked directly from `/signup` (with a quick "Before you create an account" summary) so organisers know why they are registering and how data ownership works. |
| `/contact` | Help & Contact | Inquiry & Nigeria pilot onboarding form. |

---

### Zone 2: Account Registration, Login & Onboarding

| Route | Purpose & Behaviour |
| --- | --- |
| `/signup` | Collects Full Name, Email, Password (8+ characters), and requires reading/accepting **Terms & Conditions** (`/terms`) and **Trust & Privacy** (`/trust`). Creates the account via Supabase Auth (`emailRedirectTo` set to `/onboarding`). |
| `/signin` | Authenticates via Supabase Auth (with local prototype demo fallback). Includes a working **Forgot password?** modal triggering Supabase reset emails (`redirectTo` set to `/signin`). |
| `/onboarding` | 3-step setup (`Organisation details -> Invite team -> First programme`). Saves the new organisation, owner membership, first Ramadan programme, and team invites directly to the backend before opening `/app`. |

---

### Zone 3: Private Organiser Workspace (`/app/*`)
Protected workspace with a dark pine sidebar on desktop, slide-out drawer on mobile, bottom quick navigation bar, programme switcher, notification feed, and **Preview public page** button (dynamically opens the active/selected event with a one-click `← Back to workspace` banner).

| Route | Module | What Organisers Do Here |
| --- | --- | --- |
| `/app` | **Overview** | At-a-glance readiness: upcoming events, food coverage bars, volunteer gaps, unconfirmed pledges, and recent activity feed. |
| `/app/programmes` | **Programmes** | Create, view (`/app/programmes/:id`), edit, and archive full Ramadan seasons (e.g., `Ramadan 1448 AH`). Supports `/app/programmes/new` scheduling patterns. |
| `/app/events` | **Events** | Manage individual iftar nights (list + calendar view), create/duplicate events (`/app/events/new`), manage an event's requirements/volunteers/logistics (`/app/events/:id`), toggle Draft/Published, and share WhatsApp links. |
| `/app/contributions` | **Contributions & Cash/Bank Records** | **3 tabs:** (1) Food & supply pledges (`Required vs. Pledged vs. Received`, confirm/receive partial or full deliveries), (2) Item requirements across events, and (3) Manual cash & bank-transfer ledger (explicitly marked as manual records, including `Reversed / adjusted` tracking). |
| `/app/sponsorships` | **Recurring Sponsorships** | Manage donors committing daily, periodic, or bulk deliveries across multiple nights; record expected vs. actual batch deliveries and mid-Ramadan adjustments. |
| `/app/volunteers` | **Volunteers** | Publish shifts (`Kitchen assistance`, `Serving`, `Crowd & parking`, etc.), review public sign-ups, assign volunteers from directory, mark attendance (`Mark attended`), and copy public volunteer links. |
| `/app/logistics` | **Logistics** | Track physical pickup and delivery tasks across `unassigned -> assigned -> awaiting collection -> collected -> in transit -> delivered`. |
| `/app/settings` | **Organisation Settings** | Update mosque profile, bank transfer display details, country/currency/timezone/locale, invite/remove committee members, configure per-module role permissions (`none / view / manage`), inspect verification state, and export full workspace data (never paywalled). |

---

### Zone 4: Public Community Pages (Zero Login Needed)

| Route | Purpose & Behaviour |
| --- | --- |
| `/e/:id` | Mobile-first page shared in mosque WhatsApp groups (e.g., `/e/e13`). Shows event date/time/venue, verified/review badge, live progress bars sorted by highest need, offline bank/cash instructions, **Pledge items** modal, **Volunteer** shift sign-up modal, official WhatsApp share button, and a **Report this page** safety drawer. |
| `/e/:id/manage/:cid` | Private link issued after a guest pledges so contributors can view, edit, or withdraw their own pledge without logging in. |

---

## 4. Technical & Security Summary

- **Frontend:** React 19, TypeScript 5.7, Vite 8, Tailwind CSS v4 (custom accessible components in `src/components/ui.tsx`, branded `IFTAR / LINK` transparent logos, favicon, and initial brand loader).
- **Database & Auth:** Supabase Auth + PostgreSQL schema across **13 PRD tables** (`supabase/schema.sql`) with Row-Level Security (RLS) and server-side permission helpers (`is_org_member`, `has_module_permission`).
- **Concurrency & Data Integrity:** `submit_public_pledge` PostgreSQL RPC (row locking with `FOR UPDATE`) and atomic SQLite transactions (`BEGIN IMMEDIATE`) prevent lost updates when multiple community members pledge simultaneously.
- **Local Development API:** Node 24 + built-in `node:sqlite` REST server (`server/index.mjs`) with `scrypt` password hashing, `HttpOnly` sessions, rate limiting, and `IFTARLINK_STRICT_AUTH=1` support.
- **Deployment & SEO:** Vercel SPA rewrite config (`vercel.json`), canonical + per-route meta tags (`src/App.tsx`), `public/robots.txt`, and `public/sitemap.xml`.

---

## 5. Quality Assurance & Launch Readiness Status

**Current Verdict:** **CONDITIONAL GO** (see [QA_REPORT.md](./QA_REPORT.md) for full details).

- **Verified & Passing:**
  - `npx tsc --noEmit` — `0` errors
  - `npm run build` — clean production bundle (`dist/`)
  - `npm audit --omit=dev` — `0` vulnerabilities
  - `npm test` ([tests/api.test.mjs](./tests/api.test.mjs)) — `7/7` API, RBAC, privacy, concurrency, and workflow suites passing
- **Supporting Audit Docs in Repo:**
  - [QA_REPORT.md](./QA_REPORT.md) — Executive summary, test results, and verdict
  - [BUG_REPORT.md](./BUG_REPORT.md) — Defect register (`DEF-001` to `DEF-009`)
  - [SECURITY_AUDIT.md](./SECURITY_AUDIT.md) — Auth, RLS, API, and privacy audit
  - [TEST_CASES.md](./TEST_CASES.md) — Detailed test execution matrix
  - [RELEASE_CHECKLIST.md](./RELEASE_CHECKLIST.md) — Go-live & operational checklist
- **Known Open Item / Follow-up:**
  - **Recurring Sponsorship Supabase Sync (`DEF-008`):** The local workspace demo/SQLite backend supports full multi-day recurring sponsorship schedules end-to-end; syncing `sponsorships` & `contribution_deliveries` into [src/lib/supabaseData.ts](./src/lib/supabaseData.ts) is the next targeted engineering task if multi-day sponsors will be used heavily on launch.

---

## 6. Team Review — Questions, Feedback & Suggestions

Please test the live flow (`/` → `/signup` → `/onboarding` → `/app` → `/e/e13`) on both **mobile** and **desktop**, then fill in your notes below:

| Reviewer Name & Role | Page / Area Reviewed | Question, Bug, or Suggestion | Priority (Low / Med / High) | Decision / Action Owner |
| --- | --- | --- | --- | --- |
| *e.g. Amir / Lead* | *e.g. `/e/e13` Public Page* | *e.g. Confirm bank details wording for mosque elders* | *High* | *TBD* |
| | | | | |
| | | | | |
| | | | | |

### Specific Discussion Questions for the Team
1. **Onboarding & Roles:** Are the 4 default committee roles (*Administrator*, *Amir / oversight*, *Ramadan committee lead*, *Committee member*) clear for our pilot mosques?
2. **Public Event Page (`/e/:id`):** Does the pledge + volunteer flow feel simple enough for someone opening a link directly inside WhatsApp?
3. **Terms & Trust Copy (`/terms`, `/trust`):** Is there any mosque-specific wording, verification rule, or NDPA privacy language our legal/committee advisors want adjusted?
4. **Pilot Readiness:** Are we ready to onboard our first test mosque committee at `https://iftarlink.vercel.app`, and should we prioritize wiring recurring sponsorship sync (`DEF-008`) first?
