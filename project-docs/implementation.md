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

## 2. Current state (2026-11-23)
| Area | State | Where |
|---|---|---|
| PRD v2.0 + user stories | Written (Day 3); D1–D7 approved by Razeen on 2026-11-14; D8–D15 and OQ defaults **approval reported by the developer, written evidence pending** | `day-03/docs/prd/` |
| Day 4 design (wireframes, architecture, ERD, API) | Drafted and audited 4 times; **not signed by Razeen** | `day-04/docs/`, sign-off list = architecture §12 |
| Milestone 1 — UI prototype | Built **before Razeen's sign-off** (disclosed to him in the architecture's founder summary); fake data in the browser; AI check run 31/31 | `milestone-01-ui-prototype/` |
| Milestone 2 — database, sign-in, access | **Not started.** Gate: G2, G3, G4 done; **G1 (Razeen's sign-off) open** | `milestone-02-database-signin-access/` |
| Database rules on the laptop | Proven by the developer's runs (PostgreSQL 19): double booking, buffer, customer overlap, salons apart, CHECK rules | `milestone-02-…/evidence-db-proof-*.txt` |
| WhatsApp | Meta test app created by the developer; one test message received on the developer's phone; **nothing connected to our app** | `meta-whatsapp-setup.md`, `integration.md` |
| Git | Repository in `salon-app/`, no commits | `milestone-02-…/evidence-git-and-service-ai-2026-11-21.txt` |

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
| M2 | Database, seed, sign-in, branch access | Tier A · Day 5 | Tables + constraints + seed; staff sign in; deny by default; 403/404 | Tests DB-T1–T9, SEED-1–3, AUTH-1–15 PASS with saved output | 🔴 blocked (G1) |
| M3 | Booking engine + branch day view | Tier A · Day 6 | §9.2 rules on the server; create booking; day view; screens switch from fake data to the API | AC-01, AC-02 PASS; booking visible on the day view | Not planned yet |
| M4 | States, history, Needs action, customers | Tier B · Day 7 | Cancel / move / no-show / complete; history; Needs action; one customer per phone; staff deactivation | AC-04–AC-06, AC-09 PASS · **PRD Checkpoint 1** | Not planned yet |
| M5 | Slot search, weekly summary, style notes, stylist page | Tier C · Day 8 | Shared search (§9.5), summary (§14), notes, phone page | AC-07, AC-08, AC-17 (desk) PASS · **PRD Checkpoint 2** | Not planned yet |
| M6 | Online + WhatsApp door | Tier D · Day 9 | Vercel + Neon demo (D15); WhatsApp via Meta's test number (D10-R2) using the same booking function | AC-13–AC-16 PASS; webhook security tests PASS; only team numbers | Not planned yet; needs Razeen's OK on D15 and D10-R2 |
| M7 | Stabilisation, Should items, Day 10 demo | Tier E · Day 10 | Full test run, fixes, timed demos; Should items only if every Must passes | All Must tests green with output; demo script run | Not planned yet |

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
- **Critical path:** G1 → M2 → M3 → M4 → M5 → M7.
- **Can run alongside:** writing tests for the next milestone; the Meta webhook design (M6) can be prepared during M4–M5.
- **External/user-provided:** Razeen's sign-off and approvals; the developer's PostgreSQL password and Meta/Neon/Vercel accounts and secrets (never in documents); the assets in `assets.md`.

## 8. Required inputs (from the developer or Razeen)
See `decisions.md` (open rows) and `assets.md`. The blocking ones today: **Razeen's sign-off (G1)**, and his written confirmation of D8–D15.

## 9. Risks
See `risk-register.md`. Top three: sign-off delay blocks all back-end work; the schedule (PRD plans Days 5–10; Day 4 ended 2026-11-20); the prototype being built before sign-off.

## 10. Testing
See `testing-strategy.md` and each milestone's `test.md`. Rule: a test is PASS only with saved output that names who ran it.

## 11. Release strategy
1. Develop and test on the laptop (`salon_dev`, `salon_test`).
2. Online demo on Vercel + Neon with fictional data, **only after Razeen approves D15** (M6).
3. Real WhatsApp only to registered team numbers on Meta's test number (D10-R2, needs Razeen's OK). Real customers: not in the MVP; needs Razeen's written OK, a privacy notice and a provider agreement.

## 12. Completion criteria
Every Must acceptance criterion (PRD §15) PASS with recorded output; requirements traceability complete (`requirements-traceability.md`); every milestone's validation report at 🟢 or 🟡 with no open critical issue; Day 10 report written.
