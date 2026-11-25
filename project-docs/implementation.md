# Implementation roadmap (master plan)

| Field | Value |
|---|---|
| Project | Multi-Branch Salon Management MVP — fictional "Demo Salon Co." (10-day internship) |
| Developer | Mohamed Jabir (intern) · Founder/mentor and approver: Razeen · Drafting help: AI assistant |
| Last updated | 2026-11-23 |
| Governing rules | Master PRD Analysis & Implementation Protocol (developer, 2026-11-20); internship brief (fictional data only; no live customer communication, billing or destructive actions without founder authorization; never claim a run that output does not prove) |
| Source of truth | 1. developer's latest instruction → 2. approved decisions → 3. approved UI reference → 4. PRD → 5. project docs → 6. code. Conflicts are reported, not guessed |

## 1. What we are building
A booking system for a salon company with several branches. Front-desk staff and branch managers book, move and cancel appointments in a branch calendar; owners set up branches, hours, staff and services; stylists see their week on a phone web page; customers book through WhatsApp. The core promises are: **no double booking, ever** (enforced by the database), **closed means closed**, **staff only see their branches**, **salons never see each other**, **nothing is silently changed or deleted**, and **booked value is never called revenue**. Full detail: PRD `day-03/docs/prd/salon-mvp-prd-v1.md` (v2.0 content).

## 2. Current state (updated 2026-11-26; first written 2026-11-23)
| Area | State | Where |
|---|---|---|
| PRD v2.0 + user stories | Written (Day 3); D1–D7 approved by Razeen on 2026-11-14; D8–D15 and OQ defaults **approval reported by the developer, written evidence pending** | `day-03/docs/prd/` |
| Day 4 design (wireframes, architecture, ERD, API) | Drafted and audited 4 times; **not signed by Razeen**; building started anyway on his instruction (G-1, reported by the developer) | `day-04/docs/`, sign-off list = architecture §12 |
| Milestone 1 — UI prototype | Built **before Razeen's sign-off** (disclosed to him in the architecture's founder summary); fake data in the browser; AI check run 31/31 | `milestone-01-ui-prototype/` |
| Milestone 2 — database, sign-in, access | Built and merged. The developer ran `npm test` themselves: **93/93 on 2026-11-23 and 121/121 on 2026-11-24** (evidence files in `project-docs/`). Owner-set first password with forced change now exists (STF-2, tests `17`; AUTH-9 and AUTH-13 are covered by AI-reported tests, output not saved) | `milestone-02-database-signin-access/` |
| Milestones 3–5 — booking, states/Needs action, summary/search | **Built and merged in reduced scope (SCH-1)**, screens run on the API. Developer's own runs above cover the server tests of that time; **later AI-reported counts (142 to 179 tests, 17 files) have no saved output and no developer run yet**. Manual checklist sections 3, 4, 6, 7, 8, 10 not done; the per-milestone test tables still say NOT RUN where nobody filled them | `milestone-03-booking-day-view/`, `milestone-04-states-needs-action/`, `milestone-05-summary-search/` |
| Database for today | **Neon** cloud PostgreSQL, region ap-southeast-1 (decision DB-2, CH-013); one test database per session (CH-011) | `decisions.md` DB-2 |
| Database rules on the laptop | Proven by the developer's runs (PostgreSQL 19): double booking, buffer, customer overlap, salons apart, CHECK rules | `milestone-02-…/evidence-db-proof-*.txt` |
| WhatsApp | **Door built and tried.** Meta direct: new test app, webhook verified (developer-reported), a message from the developer's phone reached the server and was ignored because the allow-list was empty; Razeen approved the developer's own number in writing (APP-15). Kapso (KAP-1, KAP-1b, KAP-2) is an optional carrier on its sandbox number: first message, inbound and a full booking from the phone (developer's screenshots); Razeen's agreement to Kapso is reported only. Open to every number (W-LIVE) is built but **OFF**. After-visit rating built (D13-W); Google review link in progress (D13-G, not committed) | `integration.md`, `whatsapp-safety.md`, `decisions.md` |
| Git | Repository at the project root since 2026-11-23 (CH-012); `main` tracks `origin/main` on a private GitHub repository (the developer's account); one branch per parallel session, merged into `main` by the coordinator | `parallel-work.md` |
| Online demo (D15) | **Prepared and running** (Vercel + Neon `salon_demo`, fictional data, real clock, photos off); the star rating was tried on the live site on 2026-11-26. H-1 (Vercel free-plan terms) open; nothing of this is approved by Razeen in writing | `deploy-vercel.md` |

*Folders were renamed on 2026-11-23 (`milestone-01` → `milestone-01-ui-prototype`, `milestone-02` → `milestone-02-database-signin-access`). Evidence files keep the old paths as they were recorded.*

## 3. Target state
PRD §17 Day 10 exit: all **Must** acceptance tests green with recorded output, the Day 10 demo script (PRD §32) runnable, and — only if Razeen approves D15 — an online demo with fictional data.

## 4. Architecture summary
React + Vite + Tailwind (JavaScript) screens → Express server → PostgreSQL (19 on the laptop, Neon online). Server-side sessions; one permission function; one booking-rules function for both doors; exclusion constraints as the final guarantee; every tenant table carries `org_id` with composite foreign keys. Details: `architecture.md` (pointer) and `day-04/docs/architecture/salon-architecture.md`.

## 5. Major decisions
All decisions, open and closed, are in `decisions.md`. Product decisions D1–D15 are in the PRD's decision register. Changes to the PRD made since Day 3 are in `changelog.md` (change entries) and architecture §11 (F1–F10) for Razeen.

## 6. Milestones
Mapped to the PRD's tiers (§17) and build days. A folder is created for each milestone when it is planned (protocol §15).

| # | Milestone | PRD tier / day | Objective | Exit criteria (summary) | Status |
|---|---|---|---|---|---|
| M1 | UI prototype | — (made early) | Clickable screens in the approved visual style, fake data | `npm run check` passes; screens open at 1440/375 px; developer's run recorded; Razeen's keep/change/drop | 🟡 see validation report |
| M2 | Database, seed, sign-in, branch access | Tier A · Day 5 → **today** | Tables + constraints + seed; staff sign in; deny by default; 403/404 | Tests DB-T1–T9, SEED-1–3, AUTH-1–15 PASS with saved output | 🟡 Built and merged; developer's own runs 93/93 and 121/121 saved; AUTH-9 and AUTH-13 covered only by AI-reported tests (output not saved) |
| M3 | Booking engine + branch day view | Tier A · Day 6 | §9.2 rules on the server; create booking; day view; screens switch from fake data to the API | AC-01, AC-02 PASS; booking visible on the day view | 🟡 Built and merged in reduced scope (SCH-1); see §2 for what is evidenced; tests in the milestone folder still say NOT RUN where nobody filled them |
| M4 | States, history, Needs action, customers | Tier B · Day 7 | Cancel / move / no-show / complete; history; Needs action; one customer per phone; staff deactivation | AC-04–AC-06, AC-09 PASS · **PRD Checkpoint 1** | 🟡 Built and merged in reduced scope (SCH-1); see §2 for what is evidenced; tests in the milestone folder still say NOT RUN where nobody filled them |
| M5 | Slot search, weekly summary, style notes, stylist page | Tier C · Day 8 | Shared search (§9.5), summary (§14), notes, phone page | AC-07, AC-08, AC-17 (desk) PASS · **PRD Checkpoint 2** | 🟡 Built and merged in reduced scope (SCH-1); see §2 for what is evidenced; tests in the milestone folder still say NOT RUN where nobody filled them |
| M6 | Online + WhatsApp door | Tier D · Day 9 | Vercel + Neon demo (D15); WhatsApp via Meta's test number (D10-R2) using the same booking function | AC-13–AC-16 PASS; webhook security tests PASS; only team numbers | 🟡 **Built on 2026-11-25/26** (Meta and Kapso doors, online demo); test results are AI-reported only; Razeen's OK on D15, D10-R2 and Kapso still pending |
| M7 | Stabilisation, Should items, Day 10 demo | Tier E · Day 10 | Full test run, fixes, timed demos; Should items only if every Must passes | All Must tests green with output; demo script run | Not planned yet |

### 6.1 Today's schedule (decision SCH-1, 2026-11-23)
Razeen asked for the MVP **today, by the evening**. Agreed scope: **PRD Tiers A + B** (never-cut core: M2–M4 and the branch day view) **+ weekly summary and desk slot search** (part of M5). **Cut for now:** WhatsApp door (M6; the simulator stays in the prototype only), online deploy, Should items (feedback, photos, ratings), staff/service editing screens.

| Step | What | Who | Done when |
|---|---|---|---|
| 1 | Server: M2–M5 endpoints and tests `01`–`03` | Backend session | `npm test` green on its own database |
| 2 | Screens switch from fake data to `/api/bootstrap` and the change endpoints (CH-010) | Frontend session | Every screen loads from the API |
| 3 | Security middleware and `04-security` tests; `security-review.md` | Security session | Its tests green; review written |
| 4 | Milestone folders M3–M5, traceability, changelog, risks, evening checklist | QA & docs session | Committed on its branch |
| 5 | Merge every branch into `main`; full `npm test` on `main` | Coordinator | Output saved in the milestone folders |
| 6 | **Developer's own run:** `npm test` + `salon-app/tests/manual/evening-demo-checklist.md` | Developer | Output and the filled checklist saved (WOW-1 checkpoints) |

### 6.2 Parallel sessions (set up 2026-11-23)
Four AI sessions work at the same time, each on its own git branch and worktree, each with its own test database (`salon_test_<name>`, CH-011). The coordinator (main session) merges them into `main`. Ownership and rules: `parallel-work.md`.

| Session | Owns | Delivers today |
|---|---|---|
| Backend | `salon-app/src/routes`, `services`, `db` (not `guard.js`), `lib`, tests `01`–`03` | Server for M2–M5 |
| Frontend | `salon-app/client/**` | Screens on the API |
| Security | `salon-app/src/middleware/**`, tests `04-security*`, `security-review.md` | Middleware, security tests, review |
| QA & docs | `project-docs/**` (not `security-review.md`, `parallel-work.md`), `salon-app/tests/manual/**` | Milestone folders M3–M5, traceability, change/risk updates, evening checklist |
| Coordinator | `app.js`, `guard.js`, `.gitignore`, `parallel-work.md`, `decisions.md`, merges | Merged `main`, test runs, Neon set-up (DB-2) |

**PRD descoping order (§17), checked after M4 and M5:** (1) all Should items; (2) the whole WhatsApp door; (3) "tomorrow" suggestions and area matching; (4) stylist note editing. **Never cut:** Tier A, Tier B and the day view (AC-02, AC-03).

## 7. Dependencies and critical path
```mermaid
flowchart LR
  G1[Razeen signs Day 4 design] --> M2
  M1[M1 UI prototype] -.screens reused.-> M3
  M2[M2 DB + sign-in + access] --> M3[M3 booking engine + day view]
  M3 --> M4[M4 states + Needs action]
  M4 --> M5[M5 search + summary + notes]
  M3 --> M6[M6 online + WhatsApp]
  D15[Razeen OK: D15 online, D10-R2 Meta] --> M6
  M5 --> M7[M7 stabilise + demo]
  M6 --> M7
```
- **Critical path:** G1 → M2 → M3 → M4 → M5 → M7. *Since 2026-11-23 G1 is replaced by G-1 "build now" and M2–M5 run in parallel sessions today (§6.1–6.2).*
- **Can run alongside:** writing tests for the next milestone; the Meta webhook design (M6) can be prepared during M4–M5.
- **External/user-provided:** Razeen's sign-off and approvals; the developer's PostgreSQL password and Meta/Neon/Vercel accounts and secrets (never in documents); the assets in `assets.md`.

## 8. Required inputs (from the developer or Razeen)
See `decisions.md` (open rows) and `assets.md`. The blocking ones today: **Razeen's sign-off (G1)**, and his written confirmation of D8–D15.

## 9. Risks
See `risk-register.md`. Top three: sign-off delay blocks all back-end work; the schedule (PRD plans Days 5–10; Day 4 ended 2026-11-20); the prototype being built before sign-off.

## 10. Testing
See `testing-strategy.md` and each milestone's `test.md`. Rule: a test is PASS only with saved output that names who ran it.

## 11. Release strategy
1. Develop and test against `salon_dev` / `salon_test` — on **Neon** since 2026-11-23 (DB-2); the laptop's PostgreSQL 19 stays available.
2. Online demo on Vercel + Neon with fictional data, **only after Razeen approves D15** (M6).
3. Real WhatsApp only to registered team numbers on Meta's test number (D10-R2, needs Razeen's OK). Real customers: not in the MVP; needs Razeen's written OK, a privacy notice and a provider agreement.

## 12. Completion criteria
Every Must acceptance criterion (PRD §15) PASS with recorded output; requirements traceability complete (`requirements-traceability.md`); every milestone's validation report at 🟢 or 🟡 with no open critical issue; Day 10 report written.
