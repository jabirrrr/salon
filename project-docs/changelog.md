# Changelog and change control

## Change entries (protocol §20)
Every material change to the agreed plan or PRD. **Approval status** says who has approved it; changes the developer chose still need Razeen's OK where they change the PRD (listed in architecture §11, F10).

| ID | Original requirement | Change | Reason | Impact | Affected milestones | Approval status |
|---|---|---|---|---|---|---|
| CH-001 | Architecture §12: no feature code before Razeen's sign-off | A clickable UI prototype (fake data, no back end) was built on 2026-11-20 | Developer asked to see the design working, with a UI reference | Risk that the design is rejected after work is done; disclosed to Razeen (audit K1) | M1 | **Pending Razeen** (keep / change / throw away, §12) |
| CH-002 | PRD §6: branch managers can't change branch hours, closures or staff | Branch managers run their own branch fully; salon-wide items stay owner-only; limits for shared staff | Developer's product decision | Permissions, API, tests (R-1, audit S4/S5) | M2–M4 | Developer ✅ · **Razeen pending** (F10) |
| CH-003 | PRD §30: 3 demo branches | 5 branches (East, West added with staff and bookings) | Developer wanted 4–5 branches for the demo | Seed, prototype, M2 tests T7/T13 | M1, M2 | Developer ✅ · **Razeen pending** (F10) |
| CH-004 | PRD D10, AC-20, NFR-09: WhatsApp simulated only | Real WhatsApp, customers book inside it (D10-R1), via Meta's free test number (D10-R2); AiSensy evaluated first (D10-R) | Developer reports Razeen said the WhatsApp API is the core; AiSensy's free plan can't receive messages | New integration, webhook security, AC-20 conflict | M6 | Developer ✅ · Razeen's original request **reported, no written evidence**; provider choice **pending Razeen** (F10) |
| CH-005 | PRD D8/§36: PostgreSQL 17 on the laptop | PostgreSQL 19 kept | The installer gave 19; developer chose to keep it | Neon version to match (DB-1) | M2, M6 | Developer ✅ · **Razeen pending** (F10) |
| CH-006 | — (not in the PRD) | Phone box: fixed +91, automatic spacing, test numbers only | Developer found the plain field hard to use | UI only | M1 (reused later) | Developer ✅ |
| CH-007 | PRD/wireframes show 24-hour times | 12 h / 24 h switch; pickers show both | Developer's request | UI only | M1 (reused later) | Developer ✅ |
| CH-008 | — | The prototype's WhatsApp "Cancel a booking" was removed; customers are told to call or visit the branch | Back to PRD OQ-9 default (audit U2) | Prototype brought back in line with the PRD | M1 | Follows the PRD (no new approval needed) |
| CH-009 | PRD §30.2: branches have no phone numbers; W-31 reply needs one | Fake branch numbers +91-90000-00101–106 in the seed; WhatsApp reply says "call {branch} on {number}" | Developer's decision C-PHONE | Seed (prototype now, M2 later); WhatsApp reply | M1, M2, M6 | Developer ✅ (fake data detail, follows the PRD's wording) |

## Dated log
| Date | What happened |
|---|---|
| 2026-11-12 (Day 2) | Scenarios, decisions D1–D5 proposed; P6–P8 added |
| 2026-11-14 | Razeen approves D1–D7 and interviews (developer's report) |
| 2026-11-16 (Day 3) | PRD v1 and user stories written |
| 2026-11-18–19 | Scope re-opened (WhatsApp booking, stylist page); PRD v2.0 written (D10–D15) |
| 2026-11-20 (Day 4) | PRD audit fixes; hosting D15 (Vercel + Neon); Day 4 design written and audited (rounds 1–3); M1 UI prototype built (CH-001); decisions R-1, S-1, D10-R/R1/R2, DB-1; Meta test app set up; PostgreSQL 19 installed; DB proof T1–T6 run by the developer |
| 2026-11-21 | UI-to-now audit (2 critical, 19 major) — critical and major fixed; extended DB proof T7–T9 run by the developer; Day 4 complete report (PDF) and zip built; sign-off message to Razeen drafted (not sent) |
| 2026-11-23 | Protocol documentation completed: `implementation.md`, `integration.md`, `migration.md`, `architecture.md`, `requirements-traceability.md`, `risk-register.md`, `assets.md`, `testing-strategy.md`, this file; milestone folders renamed; decisions and tests moved to the protocol's columns |
| 2026-11-23 | Decisions: lucide-react kept (A-ICONS); Google Fonts kept (A-FONT; a self-hosting attempt was stopped and removed); fake branch phone numbers added (C-PHONE, prototype check 32/32 by the AI); "Salon Desk" name and sparkle logo kept for now (A-NAME); branch managers may record absences for shared stylists, with a warning (R-1a) |
