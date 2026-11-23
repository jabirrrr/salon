# Day 4 Complete Report — Design & Architecture

| Field | Value |
|---|---|
| Project | Multi-Branch Salon Management MVP (fictional "Demo Salon Co.") |
| Developer | Mohamed Jabir (intern) · Founder/mentor: Razeen |
| Day | Day 4 — Design & Architecture (2026-11-20; evidence added 2026-11-21) |
| Status | **Draft — awaiting Razeen's sign-off** (architecture §12). A clickable UI prototype with fake data was made before sign-off; this is disclosed in the architecture's founder summary |
| How this file is made | The five Day 4 deliverables below, copied in full and unchanged, one after another. The separate files stay the source; rebuild this file after editing them |
| Data | All people, branches and phone numbers are fictional |

## Contents

1. **Daily report** — `docs/daily-reports/day-04.md`
2. **Wireframes** — `docs/design/salon-wireframes.md`
3. **Architecture** — `docs/architecture/salon-architecture.md`
4. **API contracts** — `docs/architecture/salon-api-contracts.md`
5. **Entity relationship diagram (ERD)** — `docs/architecture/salon-erd.mmd`


---

<!-- Part 1: Daily report — docs/daily-reports/day-04.md -->

# Day 4 report — Design & Architecture

> **DRAFT written by the AI assistant.** Mohamed: edit this in your own words. Fill in every `[YOU]` part yourself; delete anything you can't explain. Don't tick a box unless you saw the result yourself.

| Field | Value |
|---|---|
| Date | 2026-11-20 |
| Developer | Mohamed Jabir |
| Phase | Design & Architecture (no feature code) |

## 1. Goal vs actual

| Goal (Day 4 brief) | Actual |
|---|---|
| Low-fidelity wireframes: login/onboarding, org/branch selector, staff/services setup, working hours, appointment creation, branch calendar, cancellation | Drafted, awaiting sign-off: 12 screens and flows (W1–W12) in `docs/design/salon-wireframes.md` |
| Mobile and desktop layouts for calendar and booking | Drafted, awaiting sign-off: W6 (calendar) and W7 (booking, 4 mobile steps), also mobile for sign-in, selector, detail/cancel, reschedule, stylist page |
| Architecture with a simple proven stack and documented auth | Drafted, awaiting sign-off: `docs/architecture/salon-architecture.md`. Kept the PRD stack (React + Vite + Express, JavaScript, PostgreSQL/Neon) instead of the brief's suggested Next.js + TypeScript — reasons in ADR-01, for Razeen to confirm. Auth: email + password, server sessions in PostgreSQL |
| Tables orgs, memberships, branches, branch_access, staff, services, shifts, customers, appointments, appointment_events | Drafted, awaiting sign-off: all 10 plus the PRD's supporting tables, in `docs/architecture/salon-erd.mmd` |
| Tenant scoping, authorization, validation, safe booking strategy | Drafted, awaiting sign-off: architecture §4–§6 |
| ERD in Mermaid, API contracts, ADRs | Drafted, awaiting sign-off: ERD, `salon-api-contracts.md`, 11 ADRs |
| Founder sign-off before implementation | **Requested** (architecture §12); not yet signed. **Not kept to fully:** a clickable UI prototype (fake data, no back end, `salon-app/client`) was made the same day, before sign-off, at my request. Now disclosed to Razeen in the architecture's founder summary and §12 (audit K1) |

## 2. Evidence

- Day 4 check script `scripts/check_day04_design.py`, latest version (92 checks): AI assistant's run after the UI-to-now audit fixes, 92/92, output saved in docs/evidence/ai-check-run-audit4-2026-11-21.txt. The 86-check run after round 3 is in docs/evidence/ai-check-run-round3-2026-11-20.txt. The earlier 73-check run after round 2 is in docs/evidence/ai-check-run-2026-11-20.txt.
- [x] **Developer run (2026-11-20):** I ran `check_day04_design.py` myself in PowerShell after the round-1 audit fixes (the 62-check version of the script): **62/62 checks passed**. Full output:
  ```
  cd "E:\webverse files\claude\salon\day-04"; $env:PYTHONIOENCODING="utf-8"; python scripts\check_day04_design.py
  [PASS] Required file exists: docs\design\salon-wireframes.md
  [PASS] Required file exists: docs\architecture\salon-architecture.md
  [PASS] Required file exists: docs\architecture\salon-erd.mmd
  [PASS] Required file exists: docs\architecture\salon-api-contracts.md
  [PASS] At least 7 named screens or flows -> 12 found
  [PASS] Screens numbered W1..Wn without gaps
  [PASS] Brief screen present: sign-in
  [PASS] Brief screen present: onboarding
  [PASS] Brief screen present: branch selector
  [PASS] Brief screen present: staff and services
  [PASS] Brief screen present: working hours
  [PASS] Brief screen present: branch calendar
  [PASS] Brief screen present: appointment creation
  [PASS] Brief screen present: cancellation
  [PASS] Mobile booking layout complete (lookup, new customer, service, stylist, time, confirm, note, errors) -> all parts present
  [PASS] Mobile and desktop calendar layouts present (W6)
  [PASS] Every wireframe block exists and is non-empty -> 22 blocks
  [PASS] Mobile frames are phone-width (37 characters)
  [PASS] ERD has all 10 brief tables -> all present
  [PASS] ERD is a Mermaid erDiagram
  [PASS] Every ERD table has a primary key -> all have PK
  [PASS] ERD marks foreign keys (FK) -> 60 FK markers
  [PASS] Every reference between tenant tables is a composite (org_id, x) foreign key -> 61 FK columns checked
  [PASS] ERD lists indexes
  [PASS] ERD states the isolation strategy (org_id + composite FKs)
  [PASS] Every tenant table has org_id -> all tenant tables
  [PASS] Every relationship names known tables
  [PASS] Exclusion constraint for stylist overlap (with btree_gist)
  [PASS] Half-open range '[)' allows back-to-back bookings
  [PASS] Only booked/completed occupy time
  [PASS] Transaction strategy for create, reschedule and cancel
  [PASS] 23P01 mapped by constraint name
  [PASS] Isolation level choice explained
  [PASS] Architecture section: Tenant scoping
  [PASS] Architecture section: Authorization
  [PASS] Architecture section: Booking strategy
  [PASS] Architecture section: Stack and authentication
  [PASS] ADRs present and numbered (>= 5) -> 11 ADRs
  [PASS] Every ADR has Status, Context, Decision, Alternatives, Consequences -> 11 ADRs complete
  [PASS] Founder summary and glossary present
  [PASS] Chosen auth documented
  [PASS] Founder sign-off requested before implementation
  [PASS] Every document says it awaits sign-off
  [PASS] No unproven claim that something was built, run, installed or verified (all files)
  [PASS] API: error shape documented
  [PASS] API: org_id never accepted from the client
  [PASS] Every error name is in PRD §12 or the new-names list
  [PASS] New error names listed in API §3
  [PASS] Only fake-range phone numbers (all files)
  [PASS] 'revenue' only in a warning context (all files)
  [PASS] W5 hours match the seed (Central Tue–Sun 10:00–20:00, Monday closed)
  [PASS] Day-view examples close at 20:00 (seed)
  [PASS] Closure name matches the seed ('Diwali (test label)')
  [PASS] W3 never shows BM-North with Central (seed: North only)
  [PASS] Reschedule reason is customer or salon_initiated (PRD §24.14)
  [PASS] Slot search returns exactly the AC-19.3 keys
  [PASS] A1: reschedule refuses a booking that has started
  [PASS] A1: W8 offers Reschedule only before the start
  [PASS] A2: shifts saved per branch, never all branches at once
  [PASS] A3: online cookie works behind Vercel's proxy (trust proxy)
  [PASS] A4: slot tokens stored and single use (PRD §9.5 rule 8)
  [PASS] Wireframe boxes are straight -> all lines match their border

  62/62 checks passed
  ```
- *Note:* after my run was pasted into this report, two checks flagged the pasted output itself (the line "I ran …" and a `[PASS]` line containing the word "revenue"). The script was changed so recorded output is skipped and a claim needs its output or a saved evidence file; the round-2 and round-3 audits then added more checks (86 now). **My recorded run above is of the earlier 62-check version — the current version has not been re-run by me.** `[YOU]` re-run it and paste the new output.
- Diagram render by the AI assistant (Mermaid 11.4.1, Edge): result and screenshot saved in docs/evidence/mermaid-render-2026-11-20.md and docs/evidence/mermaid-render-2026-11-20.png. After round 3 the ERD file was rendered **exactly as saved** for the first time: it failed on five bare `%%` comment lines, which were fixed; then all three diagrams drew (docs/evidence/mermaid-render-round3-2026-11-20.md). `[YOU]` open `salon-erd.mmd` in the Mermaid Live Editor or VS Code preview and confirm it draws.
- **Design audits (2026-11-20):** round 1 (`docs/design-audit-2026-11-20.md`): three AI reviewers found 4 critical, 17 major and about 20 minor issues, all addressed the same day. Round 2 (`docs/design-audit-2-2026-11-20.md`): three new reviewers found 0 critical, 12 major and about 18 minor issues; these were addressed too, with my choices: a moved booking is recorded as Desk by the staff member, WhatsApp bookings show "WhatsApp bot" as creator, moves stay in the same branch, and the owner-set first password stays. The 73-check version of the script gives 44/73 on the pre-audit files (docs/evidence/check-on-pre-audit-files-2026-11-20.txt), so it catches the old mistakes. Round 3 (`docs/design-audit-3-2026-11-20.md`): 1 critical (C1: the WhatsApp simulator took the salon number from the browser), 10 major and about 20 minor issues, including one mistake by the AI assistant from round 2 (R1: the Tue 1 Dec bookings are seed rows B01 and B02). All were addressed with my choices: the simulator is for the owner and branch managers, history gets a sequence number, and the 15-minute check sits inside the booking rules. The same pass added my later decisions: branch managers run their own branch (R-1), five demo branches (S-1) and real WhatsApp through Meta's free test number (D10-R2). Ten groups of items need Razeen's decision (architecture §11, F1–F10).
- **Not done today (by design):** no back-end code and no automated tests of the booking rules on a server. A clickable UI prototype with fake data was made (see §1, last row). Later the same day PostgreSQL 19 was installed and the database rules were tried by hand (see §2b).

## 2b. Testing

| What | Done by | Result | Evidence |
|---|---|---|---|
| Design check script, 92 checks (files, screens, ERD, isolation, conflict rules, honesty, data safety, audit fixes) | AI assistant | 92/92 | docs/evidence/ai-check-run-audit4-2026-11-21.txt |
| Design check script, earlier 62-check version | Me | 62/62 | full output in §2 |
| Planted mistakes (false claims, wrong numbers, too-wide phone frame) to prove the checks catch them | AI assistant | AI-reported: all caught | **output not saved** — only the AI's description in `docs/design-audit-3-2026-11-20.md`, Fix record |
| Diagrams drawn with Mermaid 11.4.1, ERD file exactly as saved | AI assistant | all 3 drawn (after fixing 5 bare `%%` lines) | docs/evidence/mermaid-render-round3-2026-11-20.md |
| PostgreSQL 19 install: `psql`, `salon_dev`, `salon_test`, `btree_gist` | Me | works | docs/evidence/postgres-install-2026-11-20.txt |
| Database rules (architecture §10): stylist double booking refused, back-to-back allowed, salons can't mix, cancelling frees the time, one customer can't be in two chairs | Me | as expected | docs/evidence/db-proof-2026-11-20.txt (script: docs/evidence/db-proof-2026-11-20.sql) |
| Database rules, extended after the audit: a booking ending before it starts is refused, the 15-minute buffer blocks the stylist but not the customer, another salon's customer is refused | Me | as expected (2026-11-21) | docs/evidence/db-proof-extended-2026-11-21.txt (script: docs/evidence/db-proof-extended-2026-11-21.sql) |
| Two bookings at the same second (two windows): the second waits, then is refused | Me | as expected — I watched window B wait until A committed | output not saved |
| UI prototype checks (seed numbers, booking rules, audit fixes), 31 checks | AI assistant | 31/31 | docs/evidence/prototype-check-ai-31-2026-11-21.txt |
| UI prototype checks, earlier 18-check version | Me | 18/18 | `project-docs/milestone-01-ui-prototype/validation-report.md` (full output pasted there) |

## 3. Key decisions (details in the ADRs)

1. Kept React + Express (JavaScript) instead of Next.js + TypeScript (ADR-01).
2. Every tenant table carries `org_id`, and child tables use **composite foreign keys** `(org_id, branch_id)`, so the database itself refuses cross-salon links (ADR-04).
3. Double booking is blocked by two PostgreSQL **exclusion constraints** (stylist and customer), with `'[)'` ranges so back-to-back bookings are allowed (ADR-05).
4. Reschedule = old row `rescheduled` + new linked row, in one transaction, old row updated first (ADR-06).

## 4. Findings and changes

- PRD §21.1 still says the session stores role and branches; audit fix A5 says user id only → flagged (F1).
- Five new error names proposed: `VALIDATION_FAILED`, `CUSTOMER_CONFLICT`, `WHATSAPP_BOOKING_LIMIT`, `STAFF_NOT_ASSIGNED_TO_BRANCH`, `MOVE_AFTER_START` (F2–F4, F6).
- PRD's User entity split into `users` / `memberships` / `staff` to match the brief's table list (F5).
- Shifts are saved **one branch at a time**, so a branch manager only changes their own branch's rows (audit A2).
- F6–F9 list further PRD corrections and additions for Razeen (architecture §11), including the owner-set first password, same-branch-only moves, and showing "WhatsApp bot" as the creator of WhatsApp bookings.
- F10 lists my decisions after the audits: branch managers control their own branch (R-1), five demo branches with East and West (S-1), and real WhatsApp through Meta's free test number, team numbers only (D10-R2).

## 5. Issues, blockers and open items

1. **Founder sign-off** on the Day 4 design (architecture §12). No implementation until signed.
2. **Written evidence** of Razeen approving D8–D15 and the OQ defaults (I reported it on 2026-11-20). `[YOU]` save his reply.
3. ~~Install PostgreSQL~~ Done: **PostgreSQL 19** installed (docs/evidence/postgres-install-2026-11-20.txt; I kept 19 instead of 17; decision DB-1, listed in F10 for Razeen).
4. Vercel free-plan terms (non-commercial) to confirm with Razeen (D15).
5. Tell Razeen about F10 (my choices on roles, branches and WhatsApp) and get his OK.

## 6. Next day (Day 5)

- ~~Install PostgreSQL; run architecture §10~~ Done on 2026-11-20 (see §2b). Optional: re-run the two-window test and save its output.
- After Razeen signs: Milestone 2 in `salon-app/` (git set up): migrations for the ERD, seed loader (5 branches), sign-in and sessions, `can()` with 403/404 logging — plan in `project-docs/milestone-02-database-signin-access/`.
- Planned, only with Razeen's OK on D15: first small deploy on Vercel + Neon.

## 7. Time log and self-score

| Activity | Time |
|---|---|
| `[YOU]` | `[YOU]` |

Self-score: `[YOU]` /10 — why: `[YOU]`

## 8. What I learned

- **Why moving a booking creates a new one instead of editing the time** (my words, 2026-11-20): "because editing loses history and makes the weekly numbers wrong"
- `[YOU]` — for example, explain in your own words why the exclusion constraint is safer than checking in the app only.

---

<!-- Part 2: Wireframes — docs/design/salon-wireframes.md -->

# Salon MVP — Low-fidelity wireframes (Day 4)

| Field | Value |
|---|---|
| Project | Multi-Branch Salon Management MVP (fictional "Demo Salon Co.") |
| Day / phase | Day 4 — Design & Architecture (no feature code) |
| Date | 2026-11-20 |
| Based on | `day-03/docs/prd/salon-mvp-prd-v1.md` (content version 2.0). D1–D7 approved by Razeen on 2026-11-14; D8–D15 and the OQ defaults: **approval reported by the developer on 2026-11-20, evidence pending** (Razeen's written reply to be attached) |
| Status | **Draft — awaiting founder sign-off (§12) before any implementation** |
| Fidelity | Low: boxes, labels and rules only. No colours, fonts or final copy |
| Data | Every name, phone number and booking is fictional and taken from the PRD §30 seed (reference week 23–29 Nov 2026; `+91 90000 000xx` range) |

## 0. How to read this document

- Each screen has: **purpose**, **who can open it**, a **desktop** wireframe, a **mobile (375 px)** wireframe where the brief asks for one, the **fields and rules**, the **states** (empty, loading, error), and the **PRD links**.
- Error names in `CAPS` come from PRD §12 (or are new proposals listed in `docs/architecture/salon-api-contracts.md` §3). Staff see a plain sentence first and the error name in small text.
- Times are always **branch-local** on screen; the server stores UTC (PRD §11).
- Roles: **O** Owner · **BM** Branch manager · **R** Receptionist · **ST** Stylist. Customers never sign in (they use the simulated WhatsApp door, PRD §22).

### Screen and flow index

| # | Screen / flow | Desktop | Mobile | Roles | PRD source |
|---|---|---|---|---|---|
| W1 | Sign-in | ✔ | ✔ | All staff | §21.1 |
| W1b | First sign-in: choose a new password | ✔ (same card) | ✔ | Staff added by the owner or a branch manager | §21.1, audit M10/R3 |
| W2 | First-run onboarding checklist | ✔ | ✔ | O | §21.2–21.7 (new grouping) |
| W3 | Organization and branch selector | ✔ | ✔ | All staff | §6, §21.0 |
| W4 | Staff and services setup | ✔ | — | O; BM (staff at own branch, R-1) | §21.4, §21.5 |
| W5 | Working hours: branch hours, shifts, closures, absences | ✔ | — | O, BM | §21.2, §21.3, §21.6, §21.7 |
| W6 | Branch calendar (day view) | ✔ | ✔ | O, BM, R | §21.8 |
| W7 | Appointment creation (booking) | ✔ | ✔ (step by step) | O, BM, R | §21.9, §21.10 |
| W8 | Appointment detail and cancellation | ✔ | ✔ (cancel dialog is one frame for both) | O, BM, R | §21.11, §8 |
| W9 | Reschedule flow | ✔ | ✔ | O, BM, R | §8, §10 |
| W10 | Needs action list | ✔ | — | O, BM, R | §21.12 |
| W11 | Stylist schedule (phone page) | — | ✔ | ST | §21.15, D14 |
| W12 | Access denied / not found | ✔ (same card, centred) | ✔ | All staff | §21.18, D3 |

12 named screens and flows (brief minimum: 7). Mobile layouts are given for sign-in, the selector, the calendar, **booking**, detail/cancel, reschedule and the stylist page.

### Navigation map

```mermaid
flowchart LR
  W1[W1 Sign-in] -->|owner, first time| W2[W2 Onboarding checklist]
  W1 -->|first sign-in, one-time password| W1b[W1b New password]
  W1b --> W6
  W1 -->|O, BM, R| W6[W6 Branch calendar]
  W1 -->|ST| W11[W11 Stylist schedule]
  W2 --> W4[W4 Staff and services]
  W2 --> W5[W5 Working hours]
  W3[W3 Branch selector] --> W6
  W6 -->|free cell / + Book| W7[W7 Booking]
  W6 -->|click booking| W8[W8 Detail and cancel]
  W8 --> W9[W9 Reschedule]
  W6 --> W10[W10 Needs action]
  W10 --> W8
  W6 -.->|branch not assigned| W12[W12 Access denied]
```

---

## W1. Sign-in

**Purpose:** start a staff session. **Who:** anyone not signed in.

Desktop:
```text
+------------------------------------------------------------------+
|                         Demo Salon Co.                           |
|                                                                  |
|            Email     [ bm.north@example.test        ]            |
|            Password  [ ••••••••••                   ]            |
|                                                                  |
|                          [  Sign in  ]                           |
|                                                                  |
|            Prototype · fictional data only                       |
+------------------------------------------------------------------+
```

Mobile (375 px):
```text
+-----------------------------------+
| Demo Salon Co.                    |
|                                   |
| Email                             |
| [ st2@example.test              ] |
| Password                          |
| [ ••••••••                      ] |
|                                   |
| [          Sign in             ]  |
|                                   |
| Prototype · fictional data only   |
+-----------------------------------+
```

| Element | Rule |
|---|---|
| Email | Required; stored and compared lower-case |
| Password | Required; checked against a bcrypt hash |
| Sign in | Disabled while the request runs (no double submit) |

**States:** wrong email *or* password → one message, "Email or password is not correct" (does not reveal which). Inactive membership → same message. Session expired on any page → back here with "Please sign in again".
**After sign-in:** anyone still using a one-time password → **W1b first**; owner with an unfinished setup → W2; O, BM, R → W6 for their first accessible branch; ST → W11.
**Design note:** the session keeps **only the user id**; role and branches are re-read on every request (PRD audit fix A5). PRD §21.1 still says the session stores role and branches — flagged for correction in `salon-architecture.md` §11.
**W1b — first sign-in: choose a new password** (anyone added by the owner or their branch manager; audits M10, R3):
```text
+-----------------------------------+
| Welcome, ST2                      |
| Please choose your own password.  |
| One-time password you were given  |
| [ ••••••••••••                  ] |
| New password                      |
| [ ••••••••••••                  ] |
| Again                             |
| [ ••••••••••••                  ] |
| At least 12 characters.           |
| [        Save and continue      ] |
+-----------------------------------+
```
Until this is done, every other screen sends the person back here (the server answers `403` with `password_change_required` to other requests). A wrong one-time password shows "That isn't the one-time password you were given." (`422 VALIDATION_FAILED`, counted like a failed sign-in) — it does **not** sign the person out (audit R3).

**PRD:** US-02, US-14 · AC-03 · NFR-05.

---

## W2. First-run onboarding checklist (owner)

**Purpose:** guide the owner through the minimum setup before the front desk can book. There is **no public sign-up**: the organization and the owner account are created by the seed (subscriptions and self-service sign-up are out of scope).
**Who:** Owner. Shown after sign-in while any step is incomplete; reachable later from the menu.

Desktop:
```text
+--------------------------------------------------------------------------+
| Welcome, Owner · Demo Salon Co.                         Setup 3 of 6 done|
+--------------------------------------------------------------------------+
| [✔] 1. Organization settings   late-cancel window 24 h · horizon 14 d    |
| [✔] 2. Branches                3 branches (North, Central, South)        |
| [✔] 3. Opening hours           set for 3 of 3 branches                   |
| [ ] 4. Services                0 services            [ Add services → ]  |
| [ ] 5. Staff and branch access 1 user (you)          [ Add staff →    ]  |
| [ ] 6. Stylist shifts          0 shifts              [ Add shifts →   ]  |
+--------------------------------------------------------------------------+
| Booking is switched on when steps 2–6 are done.        [ Skip for now ]  |
+--------------------------------------------------------------------------+
```

Mobile (375 px):
```text
+-----------------------------------+
| Setup · 3 of 6 done               |
| [✔] Organization settings         |
| [✔] Branches (3)                  |
| [✔] Opening hours                 |
| [ ] Services            [ Add > ] |
| [ ] Staff and access    [ Add > ] |
| [ ] Stylist shifts      [ Add > ] |
+-----------------------------------+
```

| Element | Rule |
|---|---|
| Step status | Computed from data (e.g. "services ≥ 1"), never stored as a flag |
| Step 6 | Needs at least one stylist with a shift at one branch |
| Skip for now | Goes to W6; the day view then shows "No stylists on shift" until step 6 is done |

**States:** all done → the checklist disappears and the menu item reads "Setup ✔".
**PRD:** US-01, US-02, US-03 · §21.2–21.7.

---

## W3. Organization and branch selector

**Purpose:** show which organization the user is in and switch between the branches they may access. The organization is **shown, never chosen**: in the MVP each user belongs to exactly one organization (one membership), so there is nothing to select and no organization id is ever sent by the browser (PRD §38.0).
**Who:** all staff. It sits in the header of every staff screen.

Desktop (header):
```text
+--------------------------------------------------------------------------+
| Demo Salon Co.  |  Branch [ North     v ]  |  O1 (Owner)   [Sign out]    |
+--------------------------------------------------------------------------+
                     +------------------------+
                     | North       ✔ current  |
                     | Central                |   <- owner: all branches
                     | South                  |      others: only their branch_access
                     +------------------------+      (BM-North sees North only)
```

Mobile (header + bottom sheet):
```text
+-----------------------------------+
| ☰  Demo Salon Co.     North  v    |
+-----------------------------------+
| ...                               |
+-----------------------------------+
| Choose branch                     |
| (•) North                         |
| ( ) Central                       |
| ( ) South                         |
|                       [ Done ]    |
+-----------------------------------+
```

| Element | Rule |
|---|---|
| Organization name | From the server (`GET /api/auth/me`); display only |
| Branch list | `GET /api/branches` returns only accessible branches (owner: all; others: their `branch_access` rows) |
| Choice memory | The last branch is remembered in the browser for convenience only; the server re-checks access on every request |

**States:** user with **no** branch access (not owner) → "You have no branches yet. Ask the owner to give you access." and no calendar. A branch removed from the user's access while they are on its page → next request returns `403` → W12.
**PRD:** §6, D3, US-02 AC-02.2.

---

## W4. Staff and services setup (owner; branch manager for own-branch staff)

**Purpose:** add services (with duration and price) and staff (with one role and branch access).
**Who:** Owner: services and all staff. Branch manager: staff at their **own branch only** (can add receptionists and stylists, never owners or branch managers); services are read-only for them because they are shared by every branch (decision R-1, 2026-11-20).

Services (desktop):
```text
+--------------------------------------------------------------------------+
| Services                                             [ + Add service ]   |
+--------------------------------------------------------------------------+
| Name             Duration  Buffer  Price   On WhatsApp  Active           |
| Haircut          45 min    0 min   ₹ 400   Yes          Yes   [Edit]     |
| Hair colour      120 min   0 min   ₹ 1,800 Yes          Yes   [Edit]     |
| Bridal makeup    180 min   0 min   ₹ 6,000 No           Yes   [Edit]     |
+--------------------------------------------------------------------------+
| Add / edit service                                                       |
| Name [ Haircut        ]  Duration [ 45 ] min   Buffer [ 0 ] min          |
| Price ₹ [ 400 ]   [x] Bookable on WhatsApp            [Cancel] [Save]    |
+--------------------------------------------------------------------------+
```

Staff (desktop):
```text
+--------------------------------------------------------------------------+
| Staff                                                  [ + Add staff ]   |
+--------------------------------------------------------------------------+
| Name        Email                    Role            Branches     Active |
| BM-North    bm.north@example.test    Branch manager  North        Yes    |
| R-Central   r.central@example.test   Receptionist    Central      Yes    |
| ST2         st2@example.test         Stylist         North,Central Yes   |
+--------------------------------------------------------------------------+
| Add / edit staff                                                         |
| Name [ ST2 ]  Email [ st2@example.test ]                                 |
| Role (•) Stylist ( ) Receptionist ( ) Branch manager ( ) Owner           |
| Branch access [x] North [x] Central [ ] South                            |
| One-time password [ ••••••••••••      ] (they change it at first sign-in)|
| Active [x]                                          [Cancel] [Save]      |
+--------------------------------------------------------------------------+
```

| Field | Rule (PRD) |
|---|---|
| Service name | Unique in the organization (PRD §24.9); 1–60 characters *(new, proposed — F8)* |
| Duration | 5–600 minutes (§24.9) |
| Buffer | ≥ 0 minutes (PRD); upper limit 60 *(new, proposed — F8)*; *Should* |
| Price | ≥ 0, whole rupees in the UI; shown as **booked value**, never as revenue |
| Staff email | Unique across all organizations, stored lower-case |
| Role | Exactly one: Owner, Branch manager, Receptionist, Stylist |
| Branch access | Required for BM, R and ST; for a stylist it also means "may have shifts here" |
| Active | Unticking a stylist puts their future bookings into Needs action (W10); nothing is deleted |

**Actions:** editing a price never changes existing bookings (`price_at_booking` is a copy). There is **no Delete** button (PRD AC-12).
**States:** duplicate email → "This email is already used." Empty list → "No services yet — add the first one."
**PRD:** US-02, US-24 · §21.4, §21.5 · C4 (deactivation is Must).

---

## W5. Working hours: branch hours, stylist shifts, closures and absences

**Purpose:** define when a branch is open and when each stylist works where, plus whole-day closures and absences.
**Who:** Owner (all branches); Branch manager — **everything on this screen for their own branch**: opening hours, closures, shifts and absences (decision R-1, 2026-11-20).

Branch hours and closures (desktop, owner or this branch's manager):
```text
+--------------------------------------------------------------------------+
| Opening hours                                    Branch [ Central v ]    |
+--------------------------------------------------------------------------+
| Mon  [ ] Closed                        Fri  [x] Open  [10:00] – [20:00]  |
| Tue  [x] Open  [10:00] – [20:00]       Sat  [x] Open  [10:00] – [20:00]  |
| Wed  [x] Open  [10:00] – [20:00]       Sun  [x] Open  [10:00] – [20:00]  |
| Thu  [x] Open  [10:00] – [20:00]                         [Save hours]    |
+--------------------------------------------------------------------------+
| Closures (whole days)                                 [ + Add closure ]  |
| Diwali (test label)  Mon 30 Nov – Tue 1 Dec  2 bookings* → Needs action  |
|                                                            [Withdraw]    |
+--------------------------------------------------------------------------+
```

Stylist shifts (desktop, owner or BM):
```text
+--------------------------------------------------------------------------+
| Shifts for ST2 at  Branch [ North v ]                                    |
+--------------------------------------------------------------------------+
| Day   Start   End        (editable: North only)                          |
| Tue   10:00   19:00                                                      |
| Wed   10:00   19:00                                                      |
| Thu   10:00   19:00                                                      |
| [+ Add row]                                        [Cancel] [Save]       |
+--------------------------------------------------------------------------+
| Other branches (read only): Central Fri, Sat, Sun 10:00–19:00            |
+--------------------------------------------------------------------------+
| ✖ Overlaps ST2's Friday shift at Central (10:00–19:00). (SHIFT_OVERLAP)  |
+--------------------------------------------------------------------------+
| Absences   ST1  Fri 27 Nov – Fri 27 Nov  Sick     [ + Add absence ]      |
+--------------------------------------------------------------------------+
```

| Rule | Error |
|---|---|
| A shift must sit inside the branch's opening hours that weekday | `SHIFT_OUTSIDE_BRANCH_HOURS` |
| One stylist cannot have overlapping shifts at two branches | `SHIFT_OVERLAP` |
| A shift only at a branch in the stylist's branch access | `STAFF_NOT_ASSIGNED_TO_BRANCH` *(new, proposed)* |
| Save replaces this stylist's rows **at the chosen branch only**, all or none. Rows at other branches are shown read only and never changed (audit A2) | — |
| A branch manager can choose only their own branches here | `403` |
| Closures and absences are whole days; closures are withdrawn, never deleted | — |
| Editing hours, shifts or access that leaves a booking outside them → saved with a warning naming the bookings; they appear in Needs action (audit fix C1) | — |

\* *These two are seed rows **B01 and B02** (PRD §30.7, "Next week (closure test)"), booked before the closure was added (audit R1).*

**States:** BM opening another branch's shifts → `403` (W12). Saving a closure over existing bookings → "2 bookings are affected. They are listed in Needs action."
**PRD:** US-01, US-03, US-12, US-13 · AC-03, AC-06 · BR-026.

---

## W6. Branch calendar (day view)

**Purpose:** the front desk's main screen: one branch, one day, one column per stylist on shift.
**Who:** O (all branches), BM and R (their branches).

Desktop:
```text
+------------------------------------------------------------------------------+
| Branch [ North v ]  ◀ Thu 26 Nov ▶  [Today]  [Needs action (0)]  [+ Book]    |
+------------------------------------------------------------------------------+
| Time  | ST2 (North 10:00–19:00)                                              |
| 10:00 | ░ free                                                               |
| 14:30 | ■ Ravi (walk-in) · Haircut · booked · Desk                           |
| 15:15 | ■ Karthik · Haircut · booked · WhatsApp                              |
| 16:00 | ░ free                                                               |
| 19:00 | ▒▒ ST2 off shift (branch open until 20:00) ▒▒                        |
| 20:00 | ▒▒ closed ▒▒                                                         |
+------------------------------------------------------------------------------+
| [x] Hide cancelled and moved bookings      Legend: ■ booked  ✔ completed     |
+------------------------------------------------------------------------------+
```

Mobile (375 px) — agenda list, one stylist at a time:
```text
+-----------------------------------+
| ☰ North v          [ + Book ]     |
| ◀  Thu 26 Nov  ▶     [Today]      |
| Stylist: [ ST2 v ]  (1 on shift)  |
+-----------------------------------+
| 10:00–14:30  free         [Book]  |
| 14:30–15:15  ■ Ravi (walk-in)     |
|              Haircut · Desk       |
| 15:15–16:00  ■ Karthik            |
|              Haircut · WhatsApp   |
| 16:00–19:00  free         [Book]  |
+-----------------------------------+
| Needs action (0)                  |
+-----------------------------------+
```

| Element | Rule |
|---|---|
| Columns (desktop) / stylist picker (mobile) | Stylists with a shift at this branch that day, not absent, active |
| "Unassigned / needs action" column | Booked appointments of a stylist who is absent, deactivated or no longer on shift that day. Shown so they never vanish; each opens W8 to move or cancel (audit round 3) |
| Shading | Off shift and closed time are shaded and not clickable; a whole closed day shows "Closed: Diwali (test label)" |
| Block | Customer display name, service, state word, source (Desk / WhatsApp). State is never shown by colour alone |
| Bookings made at this branch by staff of another branch (slot search, D6) | Shown in full to this branch's staff; shown as "Busy" to the booker if they lack access here |
| Hide cancelled/moved | On by default: only `booked` and `completed` |
| Free cell / [Book] | Opens W7 with branch, stylist, date and time filled in |

**States:** loading → "Loading…" in the grid; no stylists on shift → "No stylists on shift at North today."; branch not accessible → W12.
**PRD:** US-22, US-24 · §14 · AC-03.

---

## W7. Appointment creation (booking)

**Purpose:** book a customer for a service with a stylist at a branch, finding the customer by phone first so no duplicate is created.
**Who:** O, BM, R at their branches; at another branch only via a slot from the search (server-stored, single-use `slot_token`, D6).

Desktop (one form):
```text
+--------------------------------------------------------------------------+
| New booking                                            Branch: North     |
+--------------------------------------------------------------------------+
| 1. Customer   Phone [ 90000 00001      ] [ Find ]                        |
|               ✔ Asha · customer since front desk (North)                 |
|               — not found? —  Name [            ] [ Create customer ]    |
| 2. Service    [ Haircut (45 min) v ]                                     |
| 3. Stylist    [ ST2 v ]    Date [ Thu 26 Nov ]   Time [ 15:30 ]          |
|               Ends 16:15 (branch time, North)                            |
|               [ Find next free times ]  ← opens slot search (§21.10)     |
| Note (optional) [                                              ]         |
|                                               [ Cancel ]  [ Book ]       |
+--------------------------------------------------------------------------+
| ✖ ST2 already has a booking 15:15–16:00. (STAFF_CONFLICT)                |
|   Next free at North: 16:00 ST2 · 16:45 ST2  [ Use 16:00 ]               |
+--------------------------------------------------------------------------+
```

Mobile (375 px) — the same form split into 4 short steps (prices on step 2 are booked values, not collected money):
```text
Step 1 of 4                        Step 2 of 4
+-----------------------------------+ +-----------------------------------+
| ← New booking · North             | | ← Service                         |
| Customer phone                    | | ( ) Haircut         45 min ₹400   |
| [ 90000 00001                   ] | | ( ) Hair colour    120 min ₹1,800 |
| [          Find               ]   | | ( ) Bridal makeup  180 min ₹6,000 |
| ✔ Asha                            | |                                   |
|   customer since front desk       | |                                   |
| [          Next →             ]   | | [          Next →             ]   |
+-----------------------------------+ +-----------------------------------+
Step 3 of 4                        Step 4 of 4
+-----------------------------------+ +-----------------------------------+
| ← Stylist and time                | | ← Check and book                  |
| Stylist [ ST2 v ]                 | | Asha                              |
| Date    [ Thu 26 Nov v ]          | | Haircut · 45 min                  |
| Free times:                       | | ST2 · North                       |
| [16:00] [16:45] [17:30] [18:15]   | | Thu 26 Nov, 16:00–16:45           |
| Note (optional) [               ] | | Booked value ₹400 (not collected) |
| [          Next →             ]   | | [          Book               ]   |
+-----------------------------------+ +-----------------------------------+
```

Mobile — new customer and error states (audit B13):
```text
Step 1b — phone not found              Step 4 — slot just taken
+-----------------------------------+ +-----------------------------------+
| ← New booking · North             | | ← Check and book                  |
| Customer phone                    | | ✖ Sorry, 16:00 was just taken     |
| [ 90000 00009                   ] | |   (STAFF_CONFLICT)                |
| No customer with this number.     | | Other free times with ST2:        |
| Name                              | | [16:45] [17:30] [18:15]           |
| [ Arun                          ] | | [    Pick another time        ]   |
| [      Create customer        ]   | |                                   |
+-----------------------------------+ +-----------------------------------+

Step 1 — duplicate phone               Step 3 — no free times
+-----------------------------------+ +-----------------------------------+
| ← New booking · North             | | ← Stylist and time                |
| ✖ 90000 00003 already belongs     | | Date [ Thu 26 Nov v ]             |
|   to Karthik (DUPLICATE_PHONE)    | | No free times for Haircut         |
| [     Use Karthik →           ]   | | with ST2 on this day.             |
|                                   | | [   Choose another day        ]   |
|                                   | | [   Any stylist               ]   |
+-----------------------------------+ +-----------------------------------+
```

| Element | Rule (PRD §9.2 check order) |
|---|---|
| Phone | Normalised to digits-only E.164 (`+919000000003`); exact match only; no name search |
| Create customer | Only if not found; a duplicate returns `DUPLICATE_PHONE` and offers the existing customer |
| Service | Active services of the organization |
| Stylist | Active stylists with access to this branch |
| Date/time | Branch-local; 15-minute steps; not in the past (`START_IN_PAST`) |
| Ends | Read-only: start + duration (+ buffer for the block) |
| Free times (mobile) | From `GET /api/slots` — the same search the desktop uses; a snapshot, so a slot can still be taken |
| Book | Sends one request; disabled after the first tap; the server runs checks 1–7 and the database constraint decides any race |

**Errors shown (first failing rule only):** `START_IN_PAST`, `BRANCH_CLOSED` (with closure name), `OUTSIDE_BRANCH_HOURS`, `STAFF_ABSENT`, `STAFF_NOT_ON_SHIFT_AT_BRANCH`, `STAFF_CONFLICT` (with the clashing time and next free times), `CUSTOMER_CONFLICT` *(new, OQ-19)*, `DUPLICATE_PHONE`, `403`. The form keeps everything filled in after an error.
**Success:** back to W6 with the new block highlighted; message "Booked: Asha, Haircut, ST2, 16:00–16:45". *(Asha, not Karthik: Karthik already holds N04 at 15:15, so booking him at 15:30 would hit `CUSTOMER_CONFLICT` — audit round 3.)*
**PRD:** US-04–US-08, US-17, US-23 · AC-01, AC-02, AC-09.

---

## W8. Appointment detail and cancellation

**Purpose:** see one booking with its history, and cancel, mark no-show, mark completed, or start a reschedule.
**Who:** O; BM and R at the booking's branch. A stylist sees their own bookings read-only on W11.

Desktop:
```text
+--------------------------------------------------------------------------+
| Appointment · booked                                    North · WhatsApp |
+--------------------------------------------------------------------------+
| Customer   Karthik            Service  Haircut (45 min)                  |
| Stylist    ST2                When     Thu 26 Nov, 15:15–16:00           |
| Booked value ₹400 (not collected)                                        |
+--------------------------------------------------------------------------+
| [ Reschedule ]  [ Cancel booking ]  [ No-show ]  [ Completed ]           |
+--------------------------------------------------------------------------+
| History                                                                  |
| Thu 26 Nov 13:52  created (booked) · WhatsApp · by WhatsApp bot          |
+--------------------------------------------------------------------------+
```

Cancel dialog (desktop and mobile):
```text
+-----------------------------------+
| Cancel this booking?              |
| Karthik · Haircut · Thu 15:15     |
|                                   |
| Who asked to cancel?              |
| (•) Customer                      |
| ( ) Salon (closure, absence, …)   |
|                                   |
| ⚠ Less than 24 h before start:    |
|   will be recorded as LATE        |
|                                   |
| Note (optional) [               ] |
|                                   |
| [ Keep booking ] [ Cancel it ]    |
+-----------------------------------+
```

| Button | Shown when | Rule | Error |
|---|---|---|---|
| Cancel booking | `booked` and start not passed | Reason required: `customer` or `salon_initiated`; late if customer cancels inside `late_cancel_window_hours` (default 24, D4); salon cancellations are never late | `CANCEL_AFTER_START`, `INVALID_STATE_TRANSITION` |
| No-show | `booked` and start passed | — | `TOO_EARLY_FOR_NO_SHOW` |
| Completed | `booked` and end time passed (`now ≥ end_at`, PRD §8) | Triggers one feedback request if the customer opted in (C6) | `TOO_EARLY_TO_COMPLETE` |
| Reschedule | `booked` and start not passed | Opens W9 | `MOVE_AFTER_START` |

**States:** final states (`cancelled`, `no_show`, `completed`, `rescheduled`) show no action buttons, only history — "Final states never change" (PRD §8). If someone else changed the booking a moment earlier → `INVALID_STATE_TRANSITION`: "This booking was just changed by someone else. Refresh to see it."
**Late-flag preview:** the dialog shows the warning from branch-local times, but the **server** decides `is_late` at the moment it saves.
**PRD:** US-09, US-10, US-11 · AC-04, AC-05 · §8.

---

## W9. Reschedule flow

**Purpose:** move a booking to a new time or stylist. The old booking becomes `rescheduled` (final) and a new `booked` appointment is linked to it — never edited in place.

Desktop:
```text
+--------------------------------------------------------------------------+
| Reschedule · Karthik · Haircut                                           |
| From: Thu 26 Nov 15:15–16:00 · ST2 · North                               |
+--------------------------------------------------------------------------+
| To:  Stylist [ ST2 v ]   Date [ Thu 26 Nov ]   Time [ 15:30 ]            |
|      Ends 16:15                                                          |
| Who asked to move it?  (•) Customer  ( ) Salon       Note [           ]  |
|                                          [ Back ]  [ Move booking ]      |
+--------------------------------------------------------------------------+
```

Mobile:
```text
+-----------------------------------+
| ← Reschedule                      |
| From Thu 15:15 · ST2              |
| Stylist [ ST2 v ]                 |
| Date    [ Thu 26 Nov v ]          |
| Free times:                       |
| [15:30] [16:00] [16:45]           |
| Who asked? (•) Customer ( ) Salon |
| Note (optional) [               ] |
| [       Move booking          ]   |
+-----------------------------------+
```

| Rule | Detail |
|---|---|
| Only before the start time | Once a booking has started it cannot be moved (`MOVE_AFTER_START`); it ends as completed or no-show (PRD §8) |
| Same checks as a new booking | §9.2 checks 1–7; the booking being moved is ignored in the conflict check (audit fix A9) |
| One transaction | old → `rescheduled`, new row `booked` with `rescheduled_from_id`, two history events — all saved or none |
| Same price | `price_at_booking` copied from the old booking |
| Same branch | The new time and stylist must be at the same branch; to change branch, cancel and book again (audit M7) |
| New booking's label | Source **Desk**, created by the staff member who moved it — also when the old booking came from WhatsApp (audit M3) |
| Who asked | Required: `customer` or `salon_initiated` (PRD §24.14); an optional note is kept separately |

**PRD:** US-10 · AC-04 · §8, §10.

---

## W10. Needs action list

**Purpose:** list `booked` appointments that a closure, absence, deactivation, or an edit to hours/shifts/access has left impossible — so a person decides (move or cancel). Nothing is cancelled automatically (D5).

```text
+--------------------------------------------------------------------------+
| Needs action                     Branch [ Central v ]        2 items     |
+--------------------------------------------------------------------------+
| Tue 1 Dec 11:00  Karthik  Haircut  ST1  Desk      Branch closed: Diwali  |
|                                              [ Move ] [ Cancel ]         |
| Tue 1 Dec 12:00  Ravi     Haircut  ST1  WhatsApp  Branch closed: Diwali  |
|                                              [ Move ] [ Cancel ]         |
+--------------------------------------------------------------------------+
```

*These are seed rows **B01 and B02** (PRD §30.7, "Next week (closure test)"): booked before the Central closure was added, so they appear here and stay `booked` (audit R1).* "Cancel" pre-selects reason **Salon** (never late). Empty state: "Nothing needs action at Central."
**PRD:** US-12, US-13 · AC-06 · BR-026 · C1.

---

## W11. Stylist schedule (phone page)

**Purpose:** a stylist sees their own week across branches on their phone. Not an installed app (D14).

```text
+-----------------------------------+
| My schedule · ST2       [Sign out]|
| ◀  Week of 23 Nov  ▶              |
+-----------------------------------+
| Thu 26 Nov · North                |
| 14:30  Ravi (walk-in) · Haircut   |
| 15:15  Karthik · Haircut          |
|        Note: skin fade #1,        |
|        scissor top 3 cm           |
+-----------------------------------+
| Fri 27 Nov · Central              |
| 14:00  Karthik · Haircut          |
| …  (rest of the week)             |
+-----------------------------------+
```

No phone numbers are shown. Read-only for bookings; style notes per PRD §21.15.
**PRD:** US-15, US-28 · D14 · NFR-07.

---

## W12. Access denied / not found

```text
+-----------------------------------+
| You don't have access to          |
| Central.                          |
|                                   |
| Ask the owner if you need it.     |
| [ Back to North ]                 |
+-----------------------------------+
```

`403` (same organization, branch not allowed) shows this page and is logged. A record from another organization, or one that does not exist, shows "Not found" (`404`) — the page never says which (D3).

---

## Accessibility and layout rules (all screens)

- Every control has a visible label; state is never shown by colour alone (a word or symbol is always present).
- Tap targets at least 44 × 44 px on phones; no horizontal scrolling at 375 px.
- Buttons that send data are disabled until the reply arrives.
- Money is always labelled **"booked value (not collected)"** — never "revenue" or "sales".

## How to verify these wireframes (developer checklist)

1. For each of W1–W12, find its PRD source in the index and confirm the roles match PRD §6.
2. Walk the **Thursday story** on paper with seed people only: Karthik's 15:15 booking at North (N04, made on WhatsApp) appears on BM-North's W6 → BM-North opens it (W8) → at 14:00 Karthik phones to cancel (1 h 15 min before 15:15, inside the 24 h window), so BM-North cancels with reason Customer → it is recorded as **late** → the 15:15 slot is free again on W6. *(A practice walk-through: in the seed, N04 ends as completed.)* Customers cannot cancel on WhatsApp (OQ-9), and R-Central cannot cancel at North (no access).
3. Check that no screen offers **Delete**, an organization picker, or a revenue figure.
4. Show the mobile booking steps (W7) to one person on a phone-sized screen and time how long a booking takes (target from PRD M-measures).

---

<!-- Part 3: Architecture — docs/architecture/salon-architecture.md -->

# Salon MVP — Architecture (Day 4)

| Field | Value |
|---|---|
| Project | Multi-Branch Salon Management MVP (fictional "Demo Salon Co.") |
| Day / phase | Day 4 — Design & Architecture. No back-end code. **A clickable UI prototype with fake data exists** — made on 2026-11-20 at the developer's request, before your sign-off (see the founder summary and §12) |
| Date | 2026-11-20 |
| Based on | `day-03/docs/prd/salon-mvp-prd-v1.md` (content version 2.0): §7 entities, §8 states, §9.2 checks, §10 concurrency, §36–§39 stack proposal |
| Decision status | D1–D7 approved by Razeen on 2026-11-14. D8–D15 and the open-question defaults (OQ-2 to OQ-20): **approval reported by the developer on 2026-11-20, written evidence pending**. Until Razeen's reply is saved, the PRD register still shows them as Proposed |
| Status of this document | **Draft — founder sign-off required before implementation (§12).** Updated after design audit round 3 (`../design-audit-3-2026-11-20.md`) and the developer's decisions R-1, S-1, D10-R2 (see F10) |
| Companion files | `salon-erd.mmd` (ERD) · `salon-api-contracts.md` (API) · `../design/salon-wireframes.md` (screens) |


## Founder summary (one page)

**What this is.** The plan for *how* the salon app will be built.

**Please read first — what already exists.** On 2026-11-20, at the developer's request, the AI assistant made a **clickable UI prototype** (`salon-app/client`): the PRD's screens with fake data kept in the browser — no database, no server, nothing saved or sent. This happened **before your sign-off**, although §12 below says no feature code until you sign; we should have asked you first. Please decide in §12 whether it stays as a design preview, should change, or is thrown away. Its automatic checks were run by the AI assistant (docs/evidence/prototype-check-ai-31-2026-11-21.txt).

The developer also installed PostgreSQL 19 on the laptop (docs/evidence/postgres-install-2026-11-20.txt) and tried the database rules of §10 by hand (docs/evidence/db-proof-2026-11-20.txt). **No back-end code exists**; Milestone 2 starts only after you sign §12.

**The five things that matter:**
1. **No double booking, ever.** The database itself refuses to put two clients in one stylist's time slot — even if two receptionists press Book at the same second, or one books at the desk and another on WhatsApp. (§6)
2. **Salons can't see each other.** Every record carries its salon's id, and the database refuses any link between two salons' records. (§4)
3. **Staff see only their branches.** One permission check runs on every request; another branch gives "no access", another salon gives "not found". (§5)
4. **Nothing is silently changed or deleted.** Cancelled, no-show, completed and moved bookings stay in the history; a booking can't be moved once it has started; a closure never cancels bookings by itself — they go to "Needs action". (§6)
5. **Money is "booked value (not collected)"**, never revenue. There are no payments. (ADR-10)

**Stack in one line:** React screens, an Express server and a PostgreSQL database, built on the laptop and shown online on Vercel + Neon with fake data only. (§2)

**Since the audits (2026-11-20), three choices by the developer need your OK too (F10):** branch managers run their **own branch completely** (hours, closures, staff there); the demo salon has **five branches** (East and West added); and WhatsApp becomes **real through Meta's free test number**, sending only to team members' numbers.

**What we need from you:** the sign-off list in §12 — especially the stack (ADR-01), confirming whether you approve D8–D15, the PRD corrections and additions (nine groups, about 25 items, F1–F9) plus the new decisions (F10, §11), and five new error messages:
- `VALIDATION_FAILED` — "the form was filled in wrongly"
- `CUSTOMER_CONFLICT` — "this customer already has a booking at that time"
- `WHATSAPP_BOOKING_LIMIT` — "this WhatsApp number already has 3 upcoming bookings"
- `STAFF_NOT_ASSIGNED_TO_BRANCH` — "this stylist doesn't work at that branch"
- `MOVE_AFTER_START` — "a booking that has already started can't be moved"

**Words you'll meet:** see the glossary (Appendix 1) and the code legend (Appendix 2). §2's authentication details and §6.3–§6.7 are written for the developer; you can skip them.

---

## 1. Scope

**In:** one salon organization with several branches; staff with one role each and branch access; services; branch opening hours, stylist shifts, whole-day closures and absences; customers (one per phone number per organization); booking, rescheduling and cancellation with conflict prevention; branch calendar; Needs action list; weekly summary. The WhatsApp door uses the same booking core: simulated on the laptop, and real through Meta's WhatsApp Cloud API test number once the app is online (D10-R2, developer's choice of 2026-11-20, listed in F10).

**Out (brief exclusions):** POS and payments, inventory, payroll, subscriptions and self-service sign-up, marketplace, loyalty, franchise accounting, AI voice booking, installed mobile apps, commission formulas. Also out: messages to real customers and real customer data (PRD §4, §28). Real WhatsApp messages go only to the team members' numbers registered on Meta's test number (up to 5).

---

## 2. Stack and authentication (chosen)

| Layer | Choice | Why (short) |
|---|---|---|
| Screens | **React + Vite + Tailwind CSS + React Router** (JavaScript) | Developer knows React basics; one language everywhere (D8 / OQ-8, ADR-01) |
| Server | **Node.js LTS + Express** | Small, well documented, easy to debug line by line |
| Database | **PostgreSQL** — **19 on the laptop** (installed 2026-11-20, docs/evidence/postgres-install-2026-11-20.txt; the plan said 17, the developer kept 19: decision DB-1, in F10); **Neon** for the online demo (D15), on 19 if Neon offers it, else the nearest version | Exclusion constraints make double booking impossible at the database level (ADR-05) |
| Database access | `pg` with **plain SQL** and numbered migration files | Every query is visible; no ORM to learn (ADR-08) |
| Validation | **zod** schemas at the API boundary | One clear shape per request (ADR-11) |
| Time | **Luxon**, IANA timezones; timestamps stored as `timestamptz` (UTC) | Correct branch-local times (ADR-07) |
| **Authentication** | **Email + password; server-side sessions** with `express-session` and `connect-pg-simple` (sessions stored in PostgreSQL); passwords hashed with **bcryptjs** (cost 12) | No tokens in the browser, sign-out ends the session on the server, suits Vercel functions because nothing lives in server memory (ADR-02) |
| Security headers | **helmet**; JSON body limit 100 kB; sign-in rate limit | Standard protections |
| Tests | `node:test` + `supertest` (server); Vitest (screens, Should) | Built in / lightweight |
| Hosting | Laptop for development and tests; **Vercel + Neon** for the online demo, fictional data only (D15, ADR-09) | Free plans; fast wake-up |

**Brief note:** the Day 4 brief *recommends* Next.js + TypeScript. We keep the PRD stack (React + Express, JavaScript) — chosen by the developer on Day 3 (PRD D8 / OQ-8; approval reported by the developer on 2026-11-20, written evidence pending). ADR-01 records the reasons so Razeen can overrule it before any code exists.

### Authentication details

*For the developer — the founder can skip this table.*

| Item | Rule |
|---|---|
| Sign-in | `POST /api/auth/login` with email and password. Email compared lower-case. Wrong email and wrong password give the **same** `401` message, and take the **same time**: for an unknown email the server still runs `bcrypt.compare` against a fixed dummy hash, so timing does not reveal which emails exist |
| Session id | Regenerated at sign-in (prevents session fixation) |
| Session contents | **Only `user_id`**. Organization, role, branch access and `active` are **reloaded from the database on every request**, so removing access works immediately (PRD audit fix A5) |
| Cookie | `HttpOnly`, `SameSite=Lax`, 12-hour **idle** expiry (`rolling: true`, so each request extends it; `saveUninitialized: false`, so visitors who never sign in get no session row). `Secure` is set from the environment: **true** on the online demo (HTTPS), **false** on the laptop (plain `http://localhost`) |
| Behind Vercel's proxy | Vercel handles HTTPS before the request reaches Express, so Express must be told to trust it: `app.set('trust proxy', 1)` in production. Without it Express thinks the request is not secure and **never sends the session cookie** — sign-in returns 200 but nobody stays signed in (audit A3) |
| Cross-site requests | Every POST, PUT and DELETE — **including sign-in and sign-out** — must send `Content-Type: application/json` (otherwise `415`) and an `Origin` header equal to the app's own address, taken from the `APP_ORIGIN` setting (a **missing** `Origin` is refused too, `403`). Vercel preview links have other addresses, so they are added to `APP_ORIGIN` only when used. On the laptop the screens run on Vite, so `APP_ORIGIN` is `http://localhost:5173`; automated tests send that `Origin` header |
| Session table | Created with `connect-pg-simple`'s own `table.sql` (column types exactly as the library expects). Its built-in 15-minute clean-up timer is unreliable on Vercel, so it is switched off (`pruneSessionInterval: false`) and expired sessions are removed by a small maintenance script, together with expired slot tokens and old sign-in attempts. The store is given the app's own pool; every transaction uses **one** client from `pool.connect()` (never `pool.query('BEGIN')`, which may use different connections) |
| Database connections | Locally: one small `pg` pool. Online: Neon's **pooled** link (`-pooler` in the address) for the app, with a small pool and no session-level settings (`SET`) or named prepared statements; the **direct** link only for migrations and the seed |
| Sign-out | Destroys the server session row |
| New staff | The owner sets a one-time password when adding someone (`POST /api/staff`) and hands it over in person; `must_change_password` forces a change at first sign-in: until it is changed, the server answers `403` (with `details.password_change_required`) to every request except `GET /api/auth/me`, `POST /api/auth/change-password` and sign-out (audit M10). The change-password screen (W1b) asks for the one-time password **and** the new one. A wrong one-time password answers `422 VALIDATION_FAILED` (not `401`, which the screens treat as "signed out") and is counted in `login_attempts`. The sign-in reply and `GET /api/auth/me` include `must_change_password` (audit R3). No email reset in the MVP (audit B16) |
| Sign-in delay | Every attempt is written to `login_attempts` **first**; then the server counts that email's failures in the last 10 minutes **including the new row** (real clock `$real_now`, never `APP_CLOCK`) **in SQL**; 5 or more → wait and `429`. Writing first means several parallel tries cannot all slip under the limit (audit round 3). Index `login_attempts (kind, email_lower, at)`. An in-memory counter would not work online, because each Vercel instance has its own memory (audit B3) |
| Customers | Never sign in. Identity comes from the WhatsApp sender number: Meta's `from` field for real WhatsApp, the chosen fake number in the simulator (PRD §5) |
| Not in the MVP | Password reset by email, two-factor sign-in, social sign-in (pilot items, PRD §34) |

---

## 3. Components

```mermaid
flowchart LR
  subgraph Browser
    UI["React screens<br/>desk · setup · calendar · stylist phone page · WhatsApp simulator"]
  end
  subgraph Server["Express server (one app)"]
    MW["Middleware<br/>helmet → JSON → session → loadContext"]
    RT["Routes + zod validation"]
    SV["Services<br/>permissions · bookability · booking · suggestions<br/>notes · summary · chat · clock"]
    RP["Scoped data access<br/>every query takes orgId"]
  end
  DB[("PostgreSQL<br/>tables · composite tenant FKs<br/>exclusion constraints · sessions")]
  UI -- "HTTPS JSON /api/*" --> MW --> RT --> SV --> RP --> DB
```

| Module (PRD §37.2) | Owns |
|---|---|
| `auth` | Sign-in, sign-out, session |
| `permissions` | `can(ctx, action, target)` — the **only** place that decides 403; writes `access_denied_log` |
| `clock` | Two times: **`$now`** for booking rules (fixed in tests and demos via `APP_CLOCK`) and **`$real_now`** for security windows — slot-token expiry and use, sign-in counting, clean-up — which is never fixed (audits M4, R5) |
| `bookability` | §9.2 checks 1–7 (+2a), in order, for both doors |
| `booking` | Create, reschedule, cancel, no-show, complete — each inside one transaction (§6) |
| `suggestions` | Free-slot search for the desk and WhatsApp (§9.5), skipping archived branches, inactive stylists and inactive services; stores a single-use `slot_token` row for each listed slot |
| `notes`, `summary`, `chat`, `feedback` | Style notes, weekly counts, chat steps, rating flow |
| `whatsapp` | Turns an incoming message into a `chat` step and sends the reply. Two plugs: the **simulator** (laptop, tests) and **Meta's Cloud API** (online, D10-R2). Neither has its own booking rules |

---

## 4. Tenant scoping (organization isolation)

Goal: a user of Demo Salon Co. can **never** read or change Other Salon Ltd.'s data, even by guessing ids.

| Layer | Rule | How to verify |
|---|---|---|
| 1. Identity | `org_id` comes **only** from the signed-in membership, or for the WhatsApp door from the salon's number **as known on the server**: in the simulator, the signed-in user's own organization — any `to` number sent by the browser is ignored (audit C1); for real WhatsApp, Meta's `phone_number_id`, accepted only after the webhook signature (`X-Hub-Signature-256`, checked with the app secret) is valid — otherwise `401`, logged. It is never read from the URL, query or body; any `org_id` sent is ignored | Send `org_id` of Other Salon in a body → response unchanged (PT tampering tests, PRD §25) |
| 2. Every query | Every data-access function takes `orgId` as its first argument, and every SQL statement on a tenant table has `WHERE org_id = $1` | Code search: every `FROM`/`UPDATE` on a tenant table has `org_id` (checklist item in review); X-Owner gets `404` for every Demo id (AC-03) |
| 3. Database keys | Every tenant table has `org_id NOT NULL`. Parent tables have `UNIQUE (org_id, id)`, and **every** reference between tenant tables uses **both columns**, e.g. `FOREIGN KEY (org_id, branch_id) REFERENCES branches (org_id, id)` — including the who-did-it columns (`created_by`, `cancelled_by`, `marked_by`, `updated_by` …), which point to `memberships (org_id, id)` (audit B1). The database therefore **refuses** an appointment whose branch, stylist, customer or service belongs to another organization — even if the app has a bug | SQL proof in §10, step 3 |
| 4. Not found vs forbidden | A record in another organization, or none at all → `404`. Same organization but outside the user's branches → `403`. Both are logged (D3) | PT tests in PRD §25 |
| 5. Customers | WhatsApp requests see only rows where `customer_id` = the sender's customer in that organization. Simulator: only the owner and branch managers may open it; the sender (`from`) must be a fake number (`+919000000xxx`); the message log is filtered by `org_id` (audit C1) | AC-15 / AC-16 |

**Why not PostgreSQL row-level security (RLS) now?** RLS would add a second safety net, but it needs a per-request database setting (`SET LOCAL app.org_id`) on every pooled connection, and mistakes are hard for a beginner to debug. The composite foreign keys plus scoped queries plus permission tests cover the MVP. RLS is listed as a pilot hardening step (ADR-04).

---

## 5. Authorization

**Context loaded on every request** (`loadContext` middleware):
```text
ctx = { userId, membershipId, orgId, role, active, branchIds: Set, staffId (stylists only) }
```
If the membership is inactive or missing → session destroyed → `401`.

**One function decides:** `can(ctx, action, target)` returns allow / deny. Routes never compare roles themselves.

| Action group | Owner | Branch manager | Receptionist | Stylist |
|---|---|---|---|---|
| Organization settings, create or archive branches, services and prices (salon-wide) | ✔ | — | — | — |
| Own branch's details, opening hours and closures | ✔ | own branch (decision R-1); the branch timezone stays owner-only | — | — |
| Staff: add, change role or branches, deactivate | ✔ | own branch only; may add receptionists and stylists, never owners or branch managers (R-1). Role changes and switching someone off **only for people who work at the BM's branch alone**; for people shared with another branch, the BM can only remove their own branch (audits S4, S5) | — | — |
| Shifts and absences | ✔ | own branches | — | — |
| Branch calendar, booking, cancel, reschedule, no-show, complete | ✔ | own branches | own branches | — |
| Book at **another** branch (D6) | ✔ | only with a valid `slot_token` from the search | only with a valid `slot_token` | — |
| Customer lookup / create | ✔ | ✔ (org-wide, exact phone) | ✔ (org-wide, exact phone) | — |
| Own schedule (phone page) | — | — | — | ✔ |
| Read style notes and photos | ✔ | ✔ | ✔ | own customers |
| Write style notes, attach photos (consent required) | ✔ | ✔ | — | own customers |
| Weekly summary | ✔ all | own branches (OQ-4) | — | — |
| WhatsApp simulator (test tool) | ✔ | ✔ (own salon's number only; audit C1, developer's choice) | — | — |

"own branches" = the branch is in `ctx.branchIds` (rows in `branch_access`). Full matrix: PRD §6; test rows: PRD §25 (PT-001 to PT-092).

**Order inside a route:** validate input (zod) → load target **scoped by org** (missing → 404) → `can()` (denied → 403 + log) → run the service.

---

## 6. Booking strategy: validation, transactions and no-overlap

### 6.1 Three layers of protection

| Layer | Where | Catches | Example |
|---|---|---|---|
| 1. Shape | zod schema at the route | Missing or malformed fields — only impossible values; the 15-minute grid is a booking rule (audit R8) | `local_time` "25:99" → `400 VALIDATION_FAILED` |
| 2. Business rules | `bookability` service, checks in PRD §9.2 order | Past start, closed branch, outside hours, absent, not on shift, slot already taken | `BRANCH_CLOSED` with the closure name |
| 3. Database | CHECK constraints, unique keys, composite FKs, **exclusion constraints** | Anything layers 1–2 missed, **including two requests at the same moment** | Second of two simultaneous bookings → `23P01` → `409 STAFF_CONFLICT` |

Layer 2 gives a friendly early message; **layer 3 is the guarantee**.

### 6.2 The no-overlap constraints

```sql
CREATE EXTENSION IF NOT EXISTS btree_gist;

ALTER TABLE appointments
  ADD CONSTRAINT no_stylist_overlap
  EXCLUDE USING gist (
    staff_id WITH =,
    tstzrange(start_at, block_end_at, '[)') WITH &&
  ) WHERE (status IN ('booked', 'completed'));

-- created AFTER no_stylist_overlap (migration order), so a double tap normally reports the stylist rule first
-- OQ-19 default (approval reported 2026-11-20, evidence pending): no overlapping bookings for one customer
ALTER TABLE appointments
  ADD CONSTRAINT no_customer_overlap
  EXCLUDE USING gist (
    customer_id WITH =,
    tstzrange(start_at, end_at, '[)') WITH &&
  ) WHERE (status IN ('booked', 'completed'));
```

- `'[)'` means the start is included and the end is not, so **back-to-back bookings are allowed** (14:30–15:15 then 15:15–16:00).
- Only `booked` and `completed` occupy time; `cancelled`, `no_show` and `rescheduled` free the slot.
- The stylist rule uses `block_end_at` (end + buffer); the customer rule uses `end_at`.
- The constraint works across **all branches**, so a stylist who works at North and Central can never be in two places at once.

### 6.3 Create a booking (one transaction)

*§6.3–§6.7 are for the developer — the founder can skip them.*

```text
BEGIN                                    -- READ COMMITTED (PostgreSQL default)
  convert local date+time → UTC with the branch timezone; end_at, block_end_at
  load branch, staff, service, customer  -- all WHERE org_id = ctx.orgId (missing → 404);
                                         -- archived branch, inactive stylist (membership) or
                                         -- inactive service also count as missing (audit M6)
  can(ctx, 'book', branch)               -- own branch: allowed
  other branch: consume the slot token (PRD §9.5 rule 8: stored, single use):
     UPDATE slot_tokens SET used_at = $real_now               -- real clock (audit R5)
      WHERE id = $token AND org_id = $org AND searched_by = $membership
        AND used_at IS NULL AND expires_at > $real_now     -- real clock (audit M4)
        AND branch_id = $b AND staff_id = $s AND service_id = $svc AND start_at = $start
      RETURNING id                      -- no row: if the token was already used for THIS customer's
                                        --   booking (slot_tokens.appointment_id set) → "already booked";
                                        --   otherwise 403. If the booking fails later, ROLLBACK leaves it unused
  run checks 1, 2, 2a, then the 15-minute grid, then 3, 4, 5, 6, 7
                                         -- grid: start must be on :00/:15/:30/:45 branch-local, else
                                         --   400 VALIDATION_FAILED; it runs AFTER check 2 so PRD §9.2's
                                         --   "10:20 on WhatsApp → OUTSIDE_BOOKING_WINDOW" still holds (audit R8)
                                         -- first failure → 422/409, ROLLBACK
  [WhatsApp only] SELECT … FROM customers WHERE id = $c FOR NO KEY UPDATE
                  count upcoming WhatsApp bookings < 3 (OQ-19) else WHATSAPP_BOOKING_LIMIT
  INSERT INTO appointments (… status 'booked', price_at_booking = service.price) RETURNING id
  INSERT INTO appointment_events (from NULL → 'booked', actor, seq = 1)   -- seq orders history (audit R5)
  [slot token used] UPDATE slot_tokens SET appointment_id = <new id> WHERE id = $token   (audit R4)
COMMIT
on check 7 failure OR error 23P01 (audit R4):
  ROLLBACK first (a failed transaction cannot run more queries: 25P02), then in a NEW query:
  does this customer already hold a booking with this stylist at this start?
         yes → the second tap of a double tap: desk 409 STAFF_CONFLICT with details.already_booked,
               WhatsApp the already_booked reply (PRD US-26.3) — whichever check or constraint fired (audit M8)
  constraint no_stylist_overlap  → 409 STAFF_CONFLICT (+ next free times, computed after ROLLBACK)
  constraint no_customer_overlap → 409 CUSTOMER_CONFLICT
  any other 23P01                → 500 (a bug; logged)
on error 40P01 (deadlock) or 40001 (serialization) → 409 STAFF_CONFLICT; nothing was saved, the person tries another time
on error 23505 (unique key), mapped by constraint name:
  customers (org_id, phone_e164)   → 409 DUPLICATE_PHONE
  appointments rescheduled_from_id → 409 INVALID_STATE_TRANSITION (moved twice at once)
  style_notes (customer_id, version) → cannot happen: saving a note locks that customer row first
                                      (FOR NO KEY UPDATE) and takes the next version; if it ever does, logged 500
```

**Why READ COMMITTED, not SERIALIZABLE?** The only race that can create a wrong booking is two inserts for the same stylist time, and the exclusion constraint already makes that impossible at any isolation level. SERIALIZABLE would add retry logic that a beginner must get right. Other races (for example, the owner adds a closure while a booking is being saved) are caught afterwards by the **Needs action** list, which is the PRD's design for closures anyway (D5).

**Why lock the customer row only for WhatsApp?** "At most 3 upcoming WhatsApp bookings" is a count, and a constraint cannot count. Locking that one customer row makes two quick taps from the same number wait for each other, so the count stays correct. The lock is `FOR NO KEY UPDATE`, not `FOR UPDATE`: it still lines up the two taps, but does not block a desk booking for the same customer (a plain `FOR UPDATE` would, because every appointment insert briefly locks the customer row through its foreign key).

### 6.4 Reschedule (one transaction)

```text
BEGIN
  SELECT * FROM appointments WHERE id = $id AND org_id = $org FOR UPDATE   -- 404 if none
  status must be 'booked'                                  -- else 409 INVALID_STATE_TRANSITION
  load the new stylist and the service exactly as in create: archived branch, inactive stylist
    (membership) or inactive service count as missing (audit R6)
  same branch only: the new stylist must have access to old.branch_id   -- else 422 STAFF_NOT_ASSIGNED_TO_BRANCH
                                                           --   (to change branch: cancel + book again; audit M7)
  $now < old.start_at                                      -- else 422 MOVE_AFTER_START (PRD §8: once started,
                                                           --   a booking cannot be moved; audit A1)
  run checks 1–7 for the new time, ignoring this appointment (exclude_appointment_id)
  UPDATE appointments SET status = 'rescheduled', reschedule_reason = $r WHERE id = $id
  INSERT new appointment (status 'booked', rescheduled_from_id = $id,
                          price_at_booking = old.price_at_booking,
                          source = 'front_desk', created_by = ctx.membershipId)
                          -- a person at the desk made the move, so the new row says so,
                          -- even when the old booking came from WhatsApp (audit M3, option A)
  INSERT two appointment_events (old: booked → rescheduled, next seq, with the move's optional note;
                                 new: NULL → booked, seq = 1)
COMMIT                                                     -- 23P01 → ROLLBACK: old stays booked
```
**Who the new row belongs to:** a move is always done by staff, so the new booking is `source = 'front_desk'` with the mover as `created_by`; the old row keeps its own source (e.g. WhatsApp), and the history shows both. The weekly "by source" count therefore counts a moved booking under Desk. On every screen, a booking with no staff creator is shown as **"WhatsApp bot"** — a display label only, not an account (developer's suggestion, listed in F9).

The **order matters**: the old row leaves the constraint (its status is no longer active) *before* the new row is inserted, so "move 15 minutes later with the same stylist" is not refused by its own old booking (audit fix A9).

### 6.5 Cancel, no-show, complete

```text
BEGIN
  SELECT * FROM appointments WHERE id = $id AND org_id = $org FOR UPDATE   -- 404 if none
  check status = 'booked' and the timing rule:
     cancel:   $now < start_at                else 422 CANCEL_AFTER_START
     no-show:  $now ≥ start_at                else 422 TOO_EARLY_FOR_NO_SHOW
     complete: $now ≥ end_at                  else 422 TOO_EARLY_TO_COMPLETE
  cancel only: is_late = reason = 'customer'
               AND start_at − $now < make_interval(hours => org.late_cancel_window_hours)
  UPDATE appointments SET status = …, cancelled_at / marked_at = $now, … WHERE id = $id
  INSERT appointment_events
COMMIT
```
`$now` is the time from the `clock` module, passed in as a parameter (fixed by `APP_CLOCK` in tests). `APP_CLOCK` fixes **booking rules only**; slot-token expiry, sign-in counting and clean-up always use the **real** clock (`$real_now`), otherwise a fixed clock would make tokens never expire and lock an email forever (audit M4); SQL's own `now()` is never used for a rule, so tests and the demo can control time (audit B6). If two of these changes deadlock (`40P01`), the answer is `409 INVALID_STATE_TRANSITION` ("please try again"), not `STAFF_CONFLICT`. `FOR UPDATE` makes a second simultaneous change wait; when it continues it sees the new status and returns `409 INVALID_STATE_TRANSITION` (PRD BR-051). "Now" always comes from the `clock` module, never from the browser.

### 6.6 Other rules that protect the calendar

| Rule | Mechanism |
|---|---|
| Shifts of one stylist must not overlap across branches (`SHIFT_OVERLAP`) | Shifts are saved **one branch at a time** (`PUT /api/branches/:branchId/staff/:stylistId/shifts`), so a branch manager only changes rows at their own branch (PRD §6; audit A2). The save locks that stylist's `staff` row with `FOR NO KEY UPDATE` (so bookings for that stylist are not held up), replaces only this branch's rows, and checks them against the stylist's rows at **all** branches, in one transaction |
| Two shifts of one stylist overlapping (database backstop) | *Optional, decide on Day 5:* store shift minutes and add `EXCLUDE USING gist (staff_id WITH =, weekday WITH =, int4range(start_min, end_min) WITH &&)`; the app check stays for the friendly message |
| Who created a booking matches its door | `CHECK ((source = 'whatsapp') = (created_by IS NULL))` |
| Two first messages from a new WhatsApp number at once | The customer is created with `INSERT … ON CONFLICT (org_id, phone_e164) DO NOTHING`, then read back, so only one record is ever made; the `chat_sessions` row is created the same way (`ON CONFLICT … DO NOTHING`) |
| A moved WhatsApp booking | The new row is Desk (§6.4), so it no longer counts toward the 3-upcoming-WhatsApp-bookings limit. Accepted: staff made the move |
| Edited hours/shifts/access leave bookings outside them | Saved with a warning; those bookings appear in Needs action (PRD C1). Bookings of an absent or deactivated stylist are shown in an **"Unassigned / needs action"** column on the day view, so they never vanish |
| Closures and absences over existing bookings | Never auto-cancel; Needs action (D5) |
| No deletes | No `DELETE` endpoint for appointments, customers, branches, staff, photos, reviews or logs (AC-12) |
| Double click on Book | Button disabled; if two requests still arrive, the second loses at the constraint → `409` |

### 6.7 Time handling

- Stored: `timestamptz` (UTC). Displayed: branch-local, using the branch's IANA timezone (`Asia/Kolkata` in the seed).
- Requests send `local_date` + `local_time` + `branch_id`; the server converts. Responses return ISO-8601 with offset plus local display fields.
- A local time that does not exist (a daylight-saving gap in some future branch's timezone) is refused, not silently shifted: the server converts with Luxon, converts back, and rejects the request (`400 VALIDATION_FAILED`) if the result differs. India has no daylight saving, so the seed is never affected.
- SQL that needs a branch's local weekday or date uses `start_at AT TIME ZONE branch.timezone`.
- **Both databases run in UTC.** A PostgreSQL set up on Windows takes the PC's timezone, so the first migration runs `ALTER DATABASE … SET timezone = 'UTC'` on the laptop and on Neon (a database setting, so it also works through Neon's pooled link) (audit M5). Each database has its own name (`salon_dev`, `salon_test`, `neondb`), so the migration builds the statement from `current_database()` in a small `DO` block; the setting only applies to **new** connections, so the script reconnects before seeding.
- **Library settings:** `pg` would turn a `date` column into a JavaScript time at local midnight (on an Indian laptop, closure 30 Nov would become 29 Nov 18:30 UTC). So dates are read as plain text (`2026-11-30`) and `numeric` prices are turned into numbers, the same on laptop and online (audit M5).
- The 15-minute grid is enforced by the booking rules (right after check 2, §6.3, audit R8), not by a database CHECK: a CHECK on UTC minutes would be wrong for a branch in a +05:45 timezone.
- For check 2 ("not in the past"), `$now` is cut to the minute, as PRD §9.2 says, so a 10:00 booking made at 10:00:30 is still allowed.
- Bookings use a 15-minute grid (§9.5). Weekdays use ISO numbering (Monday = 1 … Sunday = 7) in SQL (`ISODOW`) and Luxon.

---

## 7. Data model

Full diagram with keys, foreign keys and indexes: **`salon-erd.mmd`**. The brief's table names are used; this table maps them to the PRD entity names so nothing is lost.

| Table (brief / physical) | PRD entity (§7) | Notes |
|---|---|---|
| `orgs` | Organization | Settings: late-cancel window, booking horizon, minimum notice, salon WhatsApp number |
| `users` | User (identity part) | Email (unique, lower-case), password hash, display name. Not tenant-scoped: one person, one login |
| `memberships` | User (role part) | `user_id`, `org_id`, `role`, `active`. **One membership per user in the MVP** (`UNIQUE(user_id)`), so a user belongs to exactly one organization (ADR-03) |
| `branches` | Branch | Timezone, area names, address, map link, phone; archived, never deleted |
| `branch_access` | BranchAssignment | Which branches a membership may use. For stylists it also lists where they may have shifts |
| `staff` | User with role Stylist | The **bookable** person: one row per stylist membership; `appointments.staff_id` points here |
| `services` | Service | Duration 5–600 min, buffer 0–60 (Should), price, bookable on WhatsApp, active |
| `shifts` | Shift | Weekly: staff, branch, ISO weekday, start and end time |
| `customers` | Customer | `UNIQUE(org_id, phone_e164)`; digits-only E.164; WhatsApp opt-in time |
| `appointments` | Appointment | UTC times, status, source, price snapshot, cancel / mark / reschedule fields, the two exclusion constraints |
| `login_attempts` | (new) | Global: one row per sign-in attempt or customer lookup (`kind`), for the delay rules (audit B3) |
| `slot_tokens` | Slot token (PRD §9.5 rule 8) | One row per listed slot: searched_by, branch, staff, service, start, `expires_at = $real_now + 10 min`, `used_at`, `appointment_id` (set when used, audit R4); single use (audit A4) |
| `appointment_events` | AppointmentEvent | Append-only history; one row per state change, numbered by `seq` per appointment (audit R5); a move's optional note is stored here |
| `branch_hours`, `branch_closures`, `staff_absences` | BranchWeeklyHours, BranchClosure, Absence | Needed by checks 3–5 and the "working hours" screen |
| `style_notes`, `style_photos`, `photo_consents`, `reviews`, `message_log`, `chat_sessions`, `access_denied_log`, `session` | StyleRecord, StylePhoto, PhotoConsent, Review, MessageLog, ChatSession, AccessDeniedLog, (session store) | Shown in the ERD; photos, reviews and the chat are Tier D/E (PRD §17) |

**Two small refinements to the PRD model (no rule changes):** (1) User is split into `users` + `memberships` + `staff` to match the brief's table list (ADR-03). (2) Appointments keep only `rescheduled_from_id` (unique); "rescheduled to" is found by looking up the row that points back, so the two links can never disagree.

**Key indexes** (beyond primary and unique keys): `appointments (org_id, branch_id, start_at)` for the day view; the GiST index created by `no_stylist_overlap` also serves "this stylist's **active** bookings" (it is a partial index, so it only helps queries filtered on `status IN ('booked','completed')`); `appointments (org_id, customer_id, start_at)` for "my bookings" and the WhatsApp limit; `appointment_events (appointment_id, seq)` (unique; history is listed by `seq`, so events saved at the same frozen test time keep their order — audit R5); `shifts (staff_id, weekday)`; `branch_closures (branch_id, start_date)`; `session (expire)`.

---

## 8. Error mapping

| HTTP | When | Names |
|---|---|---|
| 400 | Request shape invalid (zod) | `VALIDATION_FAILED` *(new, proposed)* with `details.fields` |
| 401 | Not signed in / session ended | — |
| 403 | Same organization, not allowed | — (logged) |
| 404 | Not found or other organization | — (logged) |
| 409 | Conflicts | `STAFF_CONFLICT`, `CUSTOMER_CONFLICT` *(new, OQ-19)*, `INVALID_STATE_TRANSITION`, `DUPLICATE_PHONE`, `SHIFT_OVERLAP`, `REVIEW_ALREADY_SUBMITTED` |
| 422 | Scheduling / time / consent rules | PRD §12 list + `WHATSAPP_BOOKING_LIMIT` *(new, OQ-19)*, `STAFF_NOT_ASSIGNED_TO_BRANCH` *(new)*, `MOVE_AFTER_START` *(new, audit A1)* |
| 500 | Bug | Generic message; details only in the server log. A CHECK error (`23514`) means a rule was missed in the app layers, so it is a logged 500 on purpose. Database errors are mapped first: `23P01` and `23505` by constraint name; `40P01`/`40001` → `409`, **per operation**: `STAFF_CONFLICT` when booking or moving (§6.3), `INVALID_STATE_TRANSITION` for cancel, no-show and complete (§6.5) |

One error shape for everything: `{ "error": "<NAME>", "message": "<plain text>", "details": { … } }` (PRD §38.0). The five new names need founder approval (§12).

---

## 9. Security and privacy (prototype)

- **Fictional data only**, locally and online. The seed refuses to run on a database whose name lacks `dev`, `test` or `demo`; the demo also needs `--confirm-demo`.
- Secrets only in `.env` (git-ignored) and Vercel settings; none in the repository or documents.
- Passwords: bcrypt hashes only; never logged. Sign-in delay after 5 failures in 10 minutes, counted from the `login_attempts` table (Must online, SEC-15).
- Customer lookup by exact phone only, in the request body (never in URLs or logs); no "list all customers" endpoint.
- Money is labelled **booked value (not collected)** everywhere; there is no payment data.
- **WhatsApp (D10-R2, needs Razeen's OK, F10):** until the online milestone the code has no provider credentials and makes no outbound calls (AC-20). Then Meta's access token and app secret live only in `.env` and Vercel settings; messages go only to the up-to-5 team numbers registered on Meta's test number; the webhook route accepts only calls with a valid `X-Hub-Signature-256` signature, checked on the **raw** request body before JSON parsing, with a constant-time compare (audit S1); each Meta message id is handled once (`whatsapp_inbound`, audit S2); only numbers on the server's own allowed-senders list get an answer (audit S3); consenting team members' real numbers are stored in the demo database only and removed by re-seeding; raw message bodies are never logged. It is the one route exempt from the `Origin` check, because Meta calls it, not a browser.
- **JSON-only exception:** the photo upload route accepts `multipart/form-data` (PRD §38.6); the `Origin` check still applies (audit R7).

---

## 10. How to verify this design

**Run by the developer on 2026-11-20 on PostgreSQL 19.0** (docs/evidence/db-proof-2026-11-20.sql): steps 2, 3, 4 and the customer rule behaved as expected — output saved in docs/evidence/db-proof-2026-11-20.txt. Step 5 (two windows) was reported by the developer ("window B waited until A committed"); its output was not saved. Step 1 (diagram render) was done by the AI assistant (`docs/evidence/mermaid-render-round3-2026-11-20.md`).

These are **checks to run on Day 5**, not results. Record the real output in the daily report.

1. **Render the diagrams:** open `salon-erd.mmd` in the Mermaid Live Editor or VS Code's Mermaid preview → it draws without errors.
2. **Overlap guarantee:** in `psql` on `salon_dev`, create the extension and a minimal `appointments` table with `no_stylist_overlap`; insert ST2 14:30–15:15, then ST2 15:00–15:45 → expect `ERROR: conflicting key value violates exclusion constraint "no_stylist_overlap"` (SQLSTATE `23P01`). Then insert ST2 15:15–16:00 → succeeds (back-to-back).
3. **Tenant FK guarantee:** insert an appointment whose `org_id` is Demo Salon but whose `branch_id` belongs to Other Salon → expect a foreign-key error (`23503`).
4. **Cancelled frees the slot:** update the 14:30 row to `cancelled`, then insert ST2 14:30–15:15 for another customer → succeeds. (Corrected 2026-11-20: the earlier text booked 15:00–15:45, which would overlap step 2's 15:15–16:00 row and fail.)
5. **Two at once:** open two `psql` windows, `BEGIN` in both, insert the same stylist time in both, `COMMIT` both → exactly one succeeds (the second waits, then fails with `23P01`).

---

## 11. Findings while designing (to fix in the PRD, with Razeen's OK)

| # | Finding | Proposed fix |
|---|---|---|
| F1 | PRD §21.1 says the session "stores organization, role and branch list"; audit fix A5 changed this to `user_id` only | Update §21.1 wording |
| F2 | PRD §12 has no error name for malformed requests | Add `400 VALIDATION_FAILED` |
| F3 | OQ-19 default (approval reported, evidence pending) promised two error names | Add `409 CUSTOMER_CONFLICT`, `422 WHATSAPP_BOOKING_LIMIT` |
| F4 | No error for a shift at a branch the stylist has no access to | Add `422 STAFF_NOT_ASSIGNED_TO_BRANCH` |
| F5 | User split into `users` / `memberships` / `staff`; single `rescheduled_from_id` link | Note in PRD §7 as a physical-design refinement |
| F6 | PRD §8 forbids moving a started booking but names no error for it | Add `422 MOVE_AFTER_START` (audit A1) |
| F7 | Story AC-10.1 checks `rescheduled_to_id`, which F5 drops | Reword AC-10.1: "the new row has `rescheduled_from_id` = the old id, and the old row is `rescheduled`" |
| F8 | Day 4 adds small things the PRD does not have: upper limits on settings (late window 1–168 h, horizon 1–60 days, notice 0–240 min, buffer 0–60 min, service name 1–60 characters); `services.active`; `appointments.note`; `GET /api/setup/status`; `GET /api/absences`; the W2 rule "booking is switched on when setup steps 2–6 are done" | Approve or drop each one |
| F9 | Further changes from the audits, each to approve or drop: owner-set one-time password, `must_change_password` and `POST /api/auth/change-password` (PRD §38.4 says seed-only passwords); shifts saved per branch (`PUT /api/branches/:branchId/staff/:stylistId/shifts` instead of `POST/PUT /api/shifts`); `/api/slots` gains `branch_id` and answers `400/403`; `include_inactive` on the day view; three new Needs-action reasons (`outside_hours`, `outside_shift`, `no_branch_access`); unique branch names per salon; 12-character minimum password; deadlocks answered as `409`; moves are same-branch only; a moved booking is recorded as Desk; "WhatsApp bot" shown as creator; 12-hour idle session (PRD says "to be agreed"); 30 customer lookups per 10 minutes counted in `login_attempts`; `setup_complete` in `/api/auth/me`; changing a password ends that user's other sessions; a duplicate service name answers `409` without an error name; `details.already_booked`; `STAFF_NOT_ASSIGNED_TO_BRANCH` also used when moving a booking; `GET /api/shifts?stylist_id=`; the 15-minute grid answered as `400 VALIDATION_FAILED` after check 2 (audit R8) | Approve or drop each one |
| F10 | **Decisions made by the developer after the audits (2026-11-20):** **R-1** branch managers control their own branch completely (opening hours, closures, staff — receptionists and stylists only); services, prices, salon settings and creating branches stay owner-only (changes PRD §6). **DB-1** the laptop runs PostgreSQL 19 instead of 17 (same features for our design; Neon on the nearest version). **S-1** the demo salon has five branches: East (Eastville, Mon–Sat 09:00–19:00) and West (Westend, Tue–Sun 10:00–20:00) added with BM-East, BM-West, ST4, ST5 and rows E01–E03, W01–W02; North, Central and South rows and the §30.8 numbers unchanged (changes PRD §30). **D10-R2** WhatsApp becomes real through Meta's WhatsApp Cloud API free test number (team numbers only) instead of simulated only (changes PRD D10, §4, §13, AC-20). **C1** the simulator is for the owner and branch managers, locked to their own salon's number | Approve or change each one |

---

## 12. Founder sign-off requested (before any implementation)

Razeen, please approve, change or reject each item. **No feature code will be written until this is signed.**

- [ ] Wireframes W1–W12, including the mobile booking steps (`docs/design/salon-wireframes.md`)
- [ ] Stack kept as React + Vite + Express (JavaScript) instead of the brief's suggested Next.js + TypeScript (ADR-01)
- [ ] Authentication: email + password, server sessions in PostgreSQL, no password reset in the MVP (ADR-02)
- [ ] Table design and tenant isolation by `org_id` + composite foreign keys, no RLS in the MVP (ADR-03, ADR-04, ERD)
- [ ] Booking strategy: exclusion constraints for stylist and customer overlap, READ COMMITTED transactions (ADR-05, §6)
- [ ] API contracts (`salon-api-contracts.md`) including the five new error names (F2–F4, F6)
- [ ] PRD corrections and additions **F1–F10** (§11) — approve or drop each one
- [ ] Confirm whether you approve D8–D15 and the OQ defaults (the developer reported your approval on 2026-11-20)
- [ ] **The UI prototype made before this sign-off** (`salon-app/client`, fake data only, no back end): keep as a design preview / change / throw away

Signed: ______________________ (Razeen)   Date: __________

---

## 13. Architecture decision records (ADRs)

Each ADR has five one-line fields. **Status** for all: *Proposed on Day 4 (2026-11-20) — awaiting Razeen's sign-off* (§12), unless the line says otherwise.

### ADR-01 Keep React + Vite + Express (JavaScript), not Next.js + TypeScript
- **Status.** Proposed; builds on PRD D8 / OQ-8 (approval reported 2026-11-20, written evidence pending).
- **Context.** The Day 4 brief recommends Next.js + TypeScript; the developer knows basic React and JavaScript only and has six build days.
- **Decision.** Keep the PRD stack: React + Vite screens, Express server, JavaScript everywhere.
- **Alternatives.** Next.js + TypeScript (one framework, natural on Vercel, but two new technologies at once and PRD Part III rewritten); TypeScript only (adds a build step and new errors to learn now).
- **Consequences.** No compile-time types — covered by zod at the API boundary and by tests; revisit TypeScript after the MVP.

### ADR-02 Email + password with server-side sessions
- **Status.** Proposed.
- **Context.** Staff need to sign in; access must stop the moment the owner removes it; the online demo runs on Vercel, where server memory is not kept.
- **Decision.** `express-session` + `connect-pg-simple` (sessions in PostgreSQL) + `bcryptjs`; the session holds only `user_id`; `trust proxy` online; sign-in delay counted in `login_attempts`.
- **Alternatives.** Tokens (JWT) kept in the browser (hard to cancel, easy to store unsafely); a hosted sign-in service (another account and integration).
- **Consequences.** Removing access works on the next request; sign-out is real; one extra table for sign-in attempts.

### ADR-03 Split `users`, `memberships` and `staff`
- **Status.** Proposed.
- **Context.** The brief asks for `orgs`, `memberships`, `staff`; the PRD has one `User` entity with org and role.
- **Decision.** `users` = login; `memberships` = role in one organization; `staff` = bookable stylist. One membership per user in the MVP.
- **Alternatives.** One `users` table with org and role (simpler, but does not give the brief's tables and mixes login with tenancy).
- **Consequences.** One extra join per request; "one person in two salons" later only needs the one-membership rule lifted.

### ADR-04 Tenant isolation: `org_id` everywhere + composite foreign keys (no RLS yet)
- **Status.** Proposed.
- **Context.** Two salons share one database; a user must never see or link to the other salon's rows.
- **Decision.** `org_id` on every tenant table; `UNIQUE (org_id, id)` on parents; every reference is a composite FK `(org_id, x)`; every query filters by `org_id`; other organization → `404`.
- **Alternatives.** One database or schema per salon (heavy for a prototype); PostgreSQL row-level security (strong, but hard to debug with pooled connections).
- **Consequences.** The database refuses cross-salon links even if the app has a bug; reads still depend on the app, so the PRD §25 permission tests are mandatory; RLS becomes a pilot step.

### ADR-05 No double booking: PostgreSQL exclusion constraints
- **Status.** Proposed; requires `btree_gist` — enabled and shown working on the laptop (PostgreSQL 19, developer's run 2026-11-20, §10); on Neon **to be checked** when going online.
- **Context.** Two receptionists (or the desk and WhatsApp) can press Book for the same stylist at the same moment.
- **Decision.** `no_stylist_overlap` and `no_customer_overlap` constraints; app checks first for friendly messages; READ COMMITTED transactions; `23P01` mapped by constraint name, deadlocks mapped to `409`.
- **Alternatives.** App-only check (two requests can both pass); locking the stylist row on every booking (works, but every code path must remember it); SERIALIZABLE (needs retry logic).
- **Consequences.** Double booking is impossible across doors and branches; one database feature to learn.

### ADR-06 Final states never change; reschedule = new row; history only grows
- **Status.** Proposed; matches PRD §8 and D2.
- **Context.** Weekly numbers must be honest and every change explainable; staff make mistakes.
- **Decision.** `booked → completed | cancelled | no_show | rescheduled`; final states frozen; a move writes a new linked row; every change adds an `appointment_events` row; no deletes; moves only before the start.
- **Alternatives.** Edit the booking in place (loses history, breaks the weekly counts); allow deleting mistakes (no audit trail).
- **Consequences.** AC-04 and AC-07 are provable; a mistaken outcome is corrected with a note (OQ-20), not by editing.

### ADR-07 Store UTC, show branch-local time, control "now" in tests
- **Status.** Proposed.
- **Context.** Each branch has its own timezone; tests need a fixed "now".
- **Decision.** `timestamptz` (UTC) in the database; branch IANA timezone; Luxon for conversion; two times from the `clock` module, both passed into SQL: `$now` for booking rules (fixed by `APP_CLOCK` in tests) and `$real_now` for security windows (token expiry and use, sign-in counting, clean-up), never fixed. History is ordered by a per-booking sequence number, so a frozen test clock cannot shuffle it (audits M4, R5).
- **Alternatives.** Store local times (breaks when a branch is in another timezone); use the database's `now()` (tests cannot control it).
- **Consequences.** Correct times everywhere; repeatable tests; every rule query passes `$now` explicitly and every security window uses `$real_now`.

### ADR-08 Plain SQL and numbered migrations, no ORM
- **Status.** Proposed.
- **Context.** The key rules (exclusion constraints, composite keys) are PostgreSQL features; the developer is learning SQL.
- **Decision.** `pg` with parameterised SQL; migration files `001_…sql`, `002_…sql` run in order.
- **Alternatives.** An ORM such as Prisma or Sequelize (hides the SQL and needs workarounds for exclusion constraints); a query builder such as Knex (another layer to learn).
- **Consequences.** What runs is exactly what this document shows; more SQL is written by hand.

### ADR-09 Develop on the laptop, demo on Vercel + Neon
- **Status.** Proposed; builds on PRD D15 (approval reported 2026-11-20, written evidence pending).
- **Context.** Razeen wants the demo reachable from anywhere; the budget is zero.
- **Decision.** Development and tests local; online demo on Vercel (screens + Express as functions) and Neon PostgreSQL in Singapore, fictional data only, private demo logins.
- **Alternatives.** Render free plan (slow wake-up, database expires); laptop + tunnel (depends on the laptop being on); Cloudflare (no PostgreSQL).
- **Consequences.** Free and quick to wake; small server changes (export the app, `trust proxy`, sessions and sign-in attempts in the database); Vercel free-plan terms to confirm.

### ADR-10 Prices as numbers, always "booked value (not collected)"
- **Status.** Proposed.
- **Context.** The summary must never look like money actually received; there are no payments in the MVP.
- **Decision.** `numeric(10,2)` in the database, rupees as numbers in the API; copied to `price_at_booking`; labelled "booked value (not collected)".
- **Alternatives.** Integer paise (exact, but every screen must convert); no price at all (the summary would lose the booked value the PRD asks for).
- **Consequences.** Price edits never change past bookings; nobody can mistake the figure for revenue.

### ADR-11 Validate in three layers
- **Status.** Proposed.
- **Context.** Bad input, broken rules and two simultaneous requests are three different problems.
- **Decision.** zod at the API boundary (`400`) → `bookability` rules (`409` / `422`) → database constraints (the final guarantee).
- **Alternatives.** Database only (unfriendly errors); app only (races and bugs get through).
- **Consequences.** Clear messages for staff and a database that stays correct even if the first two layers have a bug.

---

## Appendix 1. Glossary (in salon terms)

| Term | What it means here | Salon story |
|---|---|---|
| Tenant / organization (`org_id`) | One salon company and all its data | Demo Salon Co. and Other Salon Ltd. share one building but have separate locked filing cabinets |
| Composite foreign key | A link that must match both the salon and the record | A booking card can only point to a stylist **from the same salon's** staff list |
| Exclusion constraint | A database rule that refuses overlapping time ranges | The appointment book itself refuses to write two clients into ST2's 15:15 slot |
| `'[)'` range | Start included, end not | 14:30–15:15 and 15:15–16:00 can sit back to back |
| `btree_gist` | The PostgreSQL add-on that makes the rule above possible | The special ruling on the appointment book's pages |
| Transaction | Several changes saved together, or none | Moving a booking crosses out the old line and writes the new one in one go |
| READ COMMITTED / SERIALIZABLE | How strictly the database isolates people working at the same time | We use the normal setting; the appointment book's rule already stops double booking |
| `FOR UPDATE` / `FOR NO KEY UPDATE` lock | "I'm editing this row, wait your turn" (the second kind still lets new bookings point at the row) | Two receptionists can't both cancel the same booking at once |
| `23P01`, `23505`, `40P01` | Database error codes: overlap, duplicate, deadlock | The book's "slot taken", "already on file" and "two people grabbed the same page" messages |
| Session / cookie | How the server remembers who is signed in | The staff badge the server checks at every door |
| `trust proxy` | Telling Express that Vercel handled HTTPS | Trusting the security guard at the building entrance |
| Slot token | A one-time ticket for a listed free slot | A numbered queue ticket: one use, for that slot only, expires in 10 minutes |
| RLS (row-level security) | A database feature that hides other tenants' rows automatically | An extra lock on each cabinet drawer — planned for a pilot, not now |
| E.164 | Phone number format `+919000000003` | One way of writing every number, so the same customer is always found |
| IANA timezone | Names like `Asia/Kolkata` | Each branch's wall clock |
| zod | A library that checks the shape of each request | The receptionist checking the form is filled in before taking it |
| ADR | Architecture decision record | A short note of why we chose something, so it can be changed later with full context |
| `$now` / `$real_now` | The rule clock (can be frozen for tests) and the real clock (never frozen) | A practice clock on the wall for training days, and the real clock that decides when a queue ticket expires |
| `23514`, `40001`, `25P02` | Database codes: a CHECK rule broke; two transactions clashed; "this transaction already failed, start again" | The book refusing a line that breaks its own rules; two people editing the same page; "start a new page" |
| Pooled link | A shared set of database connections (Neon's `-pooler` address) | A shared phone line with several handsets |
| HttpOnly / SameSite cookie | The sign-in badge can't be read by page scripts and isn't sent from other websites | A badge that only the door reader can see |
| `Origin` check / `415` | Only our own screens may send changes; only JSON is accepted | The desk only takes forms handed over at its own counter, on its own paper |
| GiST | The kind of database index behind the exclusion constraint | The page ruling that lets the book spot overlapping times |
| Migration | A numbered file that changes the database structure | A numbered instruction sheet for re-arranging the filing cabinets |
| ORM | A library that writes SQL for you (not used, ADR-08) | A secretary who rewrites your notes — we write them ourselves |
| helmet | Sets safe browser headers on every reply | The standard locks on every door |
| Vite / Tailwind | The tool that runs the screens / the styling library | The workshop and the paint |
| Luxon | Library for dates, times and timezones | The branch wall clocks, all set correctly |
| bcrypt | Turns a password into a one-way fingerprint | We keep a fingerprint of the key, never the key |
| Webhook | Meta calling our server when a customer sends a WhatsApp message | The front-desk phone ringing when a customer calls |
| Meta test number | A free WhatsApp business number from Meta that can message up to 5 registered numbers | A practice phone line that only rings team members |

## Appendix 2. Code legend

| Code | Meaning | Where |
|---|---|---|
| D1–D15 | Product decisions | PRD decision register; D8–D15 approval reported, evidence pending |
| OQ-x | Open questions with defaults | PRD §18, Appendix E |
| US-x / AC-x | User stories / acceptance criteria | Stories file / PRD §10 |
| BR-x | Business rules | PRD §23 |
| PT-x | Permission tests | PRD §25 |
| SC-x | Day 2 scenarios | PRD §17 |
| SEC-x | Security requirements | PRD §29.4 |
| A1–A10, B, C, D (PRD) | PRD audit fixes of 2026-11-20 | PRD Appendix F |
| A1–A4, B1–B17 (Day 4) | Day 4 design audit findings | `docs/design-audit-2026-11-20.md` |
| A1–A4, M1–M12 (Day 4) | Day 4 design audit round 2 findings | `docs/design-audit-2-2026-11-20.md` |
| C1, R1–R10 (Day 4) | Day 4 design audit round 3 findings | `docs/design-audit-3-2026-11-20.md` |
| R-1, S-1, D10-R2 | Developer decisions after the audits (roles, five branches, real WhatsApp via Meta) | `project-docs/decisions.md`, F10 |
| F1–F10 | PRD corrections and additions that need Razeen's decision | §11 above |
| W1–W12 | Wireframe screens | `docs/design/salon-wireframes.md` |
| O, BM, R, ST | Owner, Branch manager, Receptionist, Stylist | everywhere |

---

<!-- Part 4: API contracts — docs/architecture/salon-api-contracts.md -->

# Salon MVP — API contracts (Day 4)

| Field | Value |
|---|---|
| Date | 2026-11-20 |
| Status | **Draft — awaiting founder sign-off** (`salon-architecture.md` §12). Nothing is implemented |
| Based on | PRD §38 (endpoint list), §12 (errors), §9.2 (checks), §25 (permission tests) |
| Scope of this file | The endpoints behind today's screens (W1–W12) in full detail, plus the WhatsApp door (§2.7, updated for audit C1 and decision D10-R2). Style notes, photos, ratings and the access log keep the contracts in PRD §38.6, §38.11, §38.13 unchanged |
| Updated | After design audit round 3 and decisions R-1 (branch managers run their own branch) and D10-R2 (real WhatsApp via Meta's test number) — see architecture §11, F10 |

## 1. Conventions

| Topic | Rule |
|---|---|
| Base path | `/api` |
| Format | JSON in and out (`Content-Type: application/json`). Two exceptions: the photo upload route takes `multipart/form-data` (PRD §38.6; audit R7), and Meta's webhook (§2.7) sends its own JSON |
| Staff identity | Session cookie from `POST /api/auth/login`. Missing or expired → `401`. Online, the cookie is `Secure` and the server trusts Vercel's proxy (`trust proxy`), see architecture §2 |
| Cross-site | POST/PUT/DELETE need `Content-Type: application/json` (else `415`) and an `Origin` equal to `APP_ORIGIN` (missing → `403`) — sign-in included. The only route without the `Origin` check is Meta's webhook, which must carry a valid `X-Hub-Signature-256` instead (§2.7) |
| Organization | **Never** accepted from the client (path, query or body). Taken from the signed-in membership. Any `org_id` sent is ignored |
| Branch access | Checked by `can()` on every request; outside the user's branches → `403` (logged); other organization or unknown id → `404` (logged) |
| Times | Requests: `local_date` (`YYYY-MM-DD`) + `local_time` (`HH:mm`; bookings start on 15-minute steps — an off-grid time is refused by the booking rules **after** check 2 with `400 VALIDATION_FAILED`, so the PRD's "10:20 on WhatsApp → `OUTSIDE_BOOKING_WINDOW`" example still holds; audit R8) + `branch_id`. Responses: `start_at`/`end_at` as ISO-8601 with offset **and** `local_date`, `local_time`, `branch_name` |
| Created by | Responses give `created_by_label`: the staff member's name, or **"WhatsApp bot"** when nobody on the staff created it (`source = whatsapp`). A label only — there is no bot account |
| Names | Field names follow PRD §38. `stylist_id` in the API is `staff.id` in the database (the `staff` table holds bookable stylists) |
| Ids | UUIDs. Examples use short readable ids (`br-north`, `st-2`) |
| Money | `price` / `price_at_booking` as numbers in rupees (`400`), as in PRD §38; labelled "booked value (not collected)" in the UI |
| Deletes | None for appointments, customers, branches, staff, services, photos, reviews, logs |
| Rate limits | Sign-in: 5 failures per email in 10 minutes → `429`, counted in the `login_attempts` table (the attempt is written first, then counted; suits Vercel, where memory is not shared); customer lookups are counted in the same table with `kind = 'customer_lookup'` (30 per staff user per 10 minutes → `429`). `POST /api/customers` also counts as a lookup, because its `409 DUPLICATE_PHONE` answer reveals that a phone exists |

### Error shape (every error)

```json
{
  "error": "STAFF_CONFLICT",
  "message": "ST2 already has a booking 15:15–16:00.",
  "details": { "clash_local": "15:15–16:00", "next_free": ["16:00", "16:45"] }
}
```
For `401`, `403` and `404` the `error` value is the code itself (`"403"`).

## 2. Endpoints by screen

Legend for **Who**: O owner · BM branch manager · R receptionist · ST stylist · *(Asg)* only branches in the user's `branch_access`.

### 2.1 Sign-in and session (W1, W3)

| Method | Path | Who | Request | Success | Errors |
|---|---|---|---|---|---|
| POST | `/api/auth/login` | Anyone | `{ "email", "password" }` | `200` `{ user, org_name, role, must_change_password }`; new session id | `400 VALIDATION_FAILED`, `401` (one message for any wrong email/password or inactive account) |
| POST | `/api/auth/logout` | Signed in | — | `204`; session row deleted | `401` |
| POST | `/api/auth/change-password` | Signed in | `{ current_password, new_password }` — `current_password` is the one-time password on first sign-in (W1b); new: at least 12 characters | `204`; other sessions of that user end; `must_change_password` becomes false | `400`, `401` (not signed in), `422 VALIDATION_FAILED` (wrong current password — **not** `401`, which the screens treat as "signed out"; counted in `login_attempts`, audit R3) |
| GET | `/api/auth/me` | Signed in | — | `200` see below | `401` |
| GET | `/api/branches` | Signed in | — | `200` branches the user may use (O: all; others: `branch_access`; none → `[]`) | `401` |

`GET /api/auth/me` response:
```json
{
  "user": { "id": "u-bm-north", "display_name": "BM-North", "email": "bm.north@example.test" },
  "org_name": "Demo Salon Co.",
  "role": "branch_manager",
  "branches": [ { "id": "br-north", "name": "North", "timezone": "Asia/Kolkata" } ],
  "setup_complete": true,
  "must_change_password": false
}
```
No organization id is returned for the client to send back.

**While `must_change_password` is true** (first sign-in with an owner-set one-time password), every request except `GET /api/auth/me`, `POST /api/auth/change-password` and `POST /api/auth/logout` answers:
```json
{ "error": "403", "message": "Please choose a new password first.", "details": { "password_change_required": true } }
```
The screens then show W1b (audit R3).

### 2.2 Onboarding and setup (W2, W4, W5)

| Method | Path | Who | Request | Success | Errors |
|---|---|---|---|---|---|
| GET | `/api/setup/status` | O | — | `200` `{ steps: [ { key, done, count } ] }` computed from data | `403` |
| PUT | `/api/organization/settings` | O | `{ late_cancel_window_hours (1–168), booking_horizon_days (1–60), min_notice_minutes (0–240) }` (upper limits new, proposed — architecture F8) | `200` | `400`, `403` |
| POST | `/api/branches` | O | `{ name, timezone, area_names[], address, map_url?, phone }` | `201` branch | `400`, `403` |
| PUT | `/api/branches/:id` | O; BM *(own branch, R-1; **not** `timezone`, which only the owner may change)* | same fields | `200` | `400`, `403`, `404` |
| PUT | `/api/branches/:id/hours` | O; BM *(own branch, R-1)* | `{ days: [ { weekday 1–7, open_time, close_time } \| { weekday, closed: true } ] }` — exactly 7 | `200` + `warnings[]` listing bookings now outside hours (C1) | `400`, `403`, `404` |
| GET | `/api/branches/:id/closures` | O, BM, R *(Asg)* | — | `200` list | `403`, `404` |
| POST | `/api/branches/:id/closures` | O; BM *(own branch, R-1)* | `{ name, start_date, end_date }` | `201` + `affected_bookings` count (→ Needs action) | `400`, `403`, `404` |
| POST | `/api/closures/:id/withdraw` | O; BM *(own branch, R-1)* | — | `200` (withdrawn, never deleted) | `403`, `404` |
| GET | `/api/services` | Signed in | — | `200` list; **`price` is left out for stylists** (PRD §24.9: price visible to O, BM, R) | `401` |
| POST | `/api/services` | O | `{ name, duration_minutes 5–600, buffer_minutes 0–60, price, bookable_on_whatsapp }` | `201` | `400`, `403`, `409` (name exists) |
| PUT | `/api/services/:id` | O | same fields + `active` | `200` (existing bookings keep their price) | `400`, `403`, `404` |
| GET | `/api/staff` | O; BM *(people with access to the BM's branch, R-1)* | — | `200` members with role, branches, active | `403` |
| POST | `/api/staff` | O; BM *(own branch only: `role` receptionist or stylist, `branch_ids` = the BM's branch; R-1)* | `{ name, email, role, branch_ids[], initial_password }` | `201` (creates user + membership + `branch_access`; + `staff` row if stylist). The person adding them types a one-time `initial_password` (at least 12 characters) and gives it over in person; it must be changed at first sign-in | `400`, `403` (BM adding an owner or branch manager, or another branch), `409` (email used) |
| PUT | `/api/staff/:id` | O; BM *(receptionists and stylists at own branch; R-1, audits S4/S5)* | `{ role, branch_ids[], active }` (`active` is the membership's flag — the only one). **A branch manager may:** add or remove **only their own branch** in `branch_ids`; change `role` **only** to `receptionist` or `stylist`, and **only** for someone who works at the BM's branch alone; set `active` **only** for someone who works at the BM's branch alone (`active` is salon-wide, so switching off a stylist shared with another branch would sign them out everywhere). A BM never changes their own role | `200` + `warnings[]` (bookings → Needs action) | `400`, `403`, `404` |
| GET | `/api/shifts?stylist_id=` or `?branch_id=` | O, BM *(Asg)* | — | `200` weekly rows | `403`, `404` |
| PUT | `/api/branches/:branchId/staff/:stylistId/shifts` | O, BM *(this branch Asg)* | `{ rows: [ { weekday, start_time, end_time } ] }` — replaces **only this stylist's rows at this branch**, all or nothing; rows at other branches are never touched | `200` + `warnings[]` | `400`, `403`, `404`, `409 SHIFT_OVERLAP`, `422 SHIFT_OUTSIDE_BRANCH_HOURS`, `422 STAFF_NOT_ASSIGNED_TO_BRANCH` |
| GET | `/api/absences?branch_id=` | O, BM *(Asg)* | — | `200` list | `403` |
| POST | `/api/absences` | O, BM (stylist works at one of BM's branches) | `{ stylist_id, start_date, end_date, reason }` — `reason` required, 1–80 characters (PRD; audit R2) | `201` + `affected_bookings` | `400`, `403`, `404` |

> This replaces the PRD's row-by-row `POST/PUT /api/shifts` so W5's Save is one transaction, while keeping PRD §6: a branch manager edits shifts **at their own branch only**. Example: BM-North saves ST2's North rows; ST2's Central rows stay as they are, but are still checked for `SHIFT_OVERLAP`. Flagged for sign-off (audit A2).

### 2.3 Branch calendar (W6) and Needs action (W10)

| Method | Path | Who | Success | Errors |
|---|---|---|---|---|
| GET | `/api/branches/:id/day?date=YYYY-MM-DD&include_inactive=false` | O, BM, R *(Asg)* | `200` see below | `400`, `403`, `404` |
| GET | `/api/needs-action?branch_id=` | O, BM, R *(Asg)* | `200` `[ { appointment, reason: "branch_closed" \| "staff_absent" \| "staff_inactive" \| "outside_hours" \| "outside_shift" \| "no_branch_access", detail } ]` | `403`, `404` |
| GET | `/api/me/schedule?week_start=YYYY-MM-DD` | ST | `200` own bookings at every branch, no phone numbers | `403` |

`GET /api/branches/br-north/day?date=2026-11-26` response (shape):
```json
{
  "branch": { "id": "br-north", "name": "North", "timezone": "Asia/Kolkata" },
  "local_date": "2026-11-26",
  "closed": null,
  "hours": { "open": "10:00", "close": "20:00" },
  "columns": [
    {
      "stylist": { "id": "st-2", "display_name": "ST2" },
      "shift": { "start": "10:00", "end": "19:00" },
      "appointments": [
        { "id": "apt-n03", "local_time": "14:30", "local_end": "15:15", "status": "booked",
          "customer": { "display_name": "Ravi" }, "service": "Haircut", "source": "front_desk" },
        { "id": "apt-n04", "local_time": "15:15", "local_end": "16:00", "status": "booked",
          "customer": { "display_name": "Karthik" }, "service": "Haircut", "source": "whatsapp" }
      ]
    }
  ]
}
```
A closed day returns `"closed": { "reason": "closure", "name": "Diwali (test label)" }` and no free cells. Example times are the PRD's Thursday scenario *before* both bookings were completed.

### 2.4 Customers and slot search (W7)

| Method | Path | Who | Request | Success | Errors |
|---|---|---|---|---|---|
| POST | `/api/customers/lookup` | O, BM, R | `{ "phone": "90000 00003" }` (any common format → `+919000000003`) | `200` `{ found: true, customer: { id, display_name } }` or `{ found: false }` | `400`, `403` (stylist), `429` (more than 30 lookups in 10 minutes) |
| PUT | `/api/customers/:id` | O, BM, R | `{ display_name (1–80) }` | `200` | `422` for an empty or too-long name (as PRD §38.6; audit R2), `403`, `404` |
| POST | `/api/customers` | O, BM, R | `{ display_name (1–80), phone }` | `201` customer | `400`, `409 DUPLICATE_PHONE` (`details.existing_customer_id`), `429` (counted as a lookup) |
| GET | `/api/slots?service_id=&date=&branch_id=&stylist_id=&area=` | O, BM, R | all optional except `service_id` | `200` `[ { branch, stylist, start, end, address, map_url, slot_token } ]` — exactly the keys of AC-19.3 / AC-25.5 (no customer, phone or price); max 20, ordered per PRD §9.5 | `400`, `403` |

Each `slot_token` is the id of a row the server **stores** in `slot_tokens` when it lists the slot: who searched, branch, stylist, service, start, and an expiry 10 minutes later on the **real** clock (`$real_now`, never the test clock; audit R5). It is **single use**: booking with it marks it used and records the new booking's id in the same transaction, so it cannot book twice (PRD §9.5 rule 8, PRD audit fix A4; Day 4 audits A4, R4). It is the **only** way to book at a branch outside your own access (D6). A token already used for **this customer's** booking of that slot answers "already booked" (`409 STAFF_CONFLICT`, `details.already_booked: true`); any other missing, used, expired or mismatched token → `403`. Expired tokens are cleared by a maintenance script.

### 2.5 Appointments (W7, W8, W9)

| Method | Path | Who | Request | Success | Errors |
|---|---|---|---|---|---|
| POST | `/api/appointments` | O, BM, R *(Asg; other branch only with `slot_token`)* | see below | `201` appointment | `400`, `403`, `404`, `409 STAFF_CONFLICT`, `409 CUSTOMER_CONFLICT`, `422 START_IN_PAST`, `422 BRANCH_CLOSED`, `422 OUTSIDE_BRANCH_HOURS`, `422 STAFF_ABSENT`, `422 STAFF_NOT_ON_SHIFT_AT_BRANCH` |
| GET | `/api/appointments/:id` | O; BM, R *(Asg)*; ST (own); a booker at another branch sees it as **busy only** (time, no customer or service) | — | `200` | `403`, `404` |
| GET | `/api/appointments/:id/history` | O; BM, R *(Asg)* | — | `200` events in order of their sequence number `seq` (not by time, so events saved at the same frozen test time keep their order; audit R5); a move's note is on its event | `403`, `404` |
| POST | `/api/appointments/:id/cancel` | O, BM, R *(Asg)* | `{ "reason": "customer" \| "salon_initiated", "note"? }` | `200` `{ status: "cancelled", is_late }` | `400`, `403`, `404`, `409 INVALID_STATE_TRANSITION`, `422 CANCEL_AFTER_START` |
| POST | `/api/appointments/:id/reschedule` | O, BM, R *(Asg)* | `{ stylist_id, local_date, local_time, reason: "customer" \| "salon_initiated", note? }` — **same branch only**: the new stylist must work at the booking's branch; to change branch, cancel and book again (audit M7). `reason` is required (PRD §24.14; audit M2) | `201` `{ old: { id, status: "rescheduled" }, new: { … status: "booked", rescheduled_from_id } }` | as create, plus `409 INVALID_STATE_TRANSITION`, `422 MOVE_AFTER_START` (the booking has already started, PRD §8), `422 STAFF_NOT_ASSIGNED_TO_BRANCH` (the new stylist does not work at this branch) |
| POST | `/api/appointments/:id/no-show` | O, BM, R *(Asg)* | — | `200` `{ status: "no_show" }` | `403`, `404`, `409 INVALID_STATE_TRANSITION`, `422 TOO_EARLY_FOR_NO_SHOW` |
| POST | `/api/appointments/:id/complete` | O, BM, R *(Asg)* | — | `200` `{ status: "completed" }`; feedback request only if the customer opted in | `403`, `404`, `409 INVALID_STATE_TRANSITION`, `422 TOO_EARLY_TO_COMPLETE` |

**Create — request:**
```json
{
  "branch_id": "br-north",
  "stylist_id": "st-2",
  "customer_id": "cus-c3",
  "service_id": "svc-haircut",
  "local_date": "2026-11-26",
  "local_time": "16:00",
  "note": "",
  "slot_token": null
}
```

**Create — `201` response:**
```json
{
  "id": "apt-new",
  "status": "booked",
  "source": "front_desk",
  "branch": { "id": "br-north", "name": "North" },
  "stylist": { "id": "st-2", "display_name": "ST2" },
  "customer": { "id": "cus-c3", "display_name": "Karthik" },
  "service": { "id": "svc-haircut", "name": "Haircut", "duration_minutes": 45 },
  "start_at": "2026-11-26T16:00:00+05:30",
  "end_at": "2026-11-26T16:45:00+05:30",
  "local_date": "2026-11-26",
  "local_time": "16:00",
  "local_end": "16:45",
  "price_at_booking": 400
}
```

**Create — `409` when ST2 is already booked 15:15–16:00 and the request asks for 15:30:**
```json
{
  "error": "STAFF_CONFLICT",
  "message": "ST2 already has a booking 15:15–16:00.",
  "details": { "clash_local": "15:15–16:00", "next_free": ["16:00", "16:45", "17:30"] }
}
```

**Server steps for create, reschedule and cancel:** `salon-architecture.md` §6.3–§6.5 (one transaction each; exclusion constraints decide races).

### 2.6 Weekly summary

| Method | Path | Who | Success | Errors |
|---|---|---|---|---|
| GET | `/api/summary/weekly?week_start=YYYY-MM-DD` | O (all); BM *(Asg)* | `200` per branch: counts by status, cancellations split late / not late / salon, bookings by source, `booked_value_not_collected` | `403` (R, ST) |

### 2.7 WhatsApp door (PRD §38.12, changed by audit C1 and decision D10-R2)

| Method | Path | Who | Request | Success | Errors |
|---|---|---|---|---|---|
| POST | `/api/whatsapp/inbound` | O, BM *(simulator only; developer's choice for C1)* | `{ "from": "+919000000003", "text": "Hi" }` or `{ "from", "button_id" }`. **No `to`:** the salon is always the signed-in user's own organization; a `to` field, if sent, is ignored (audit C1). `from` must be a fake number (`+919000000xxx`) | `200` `{ replies: [ … ] }` | `400`, `403` (receptionist or stylist) |
| GET | `/api/whatsapp/log` | O, BM | — | `200` simulated messages of **this organization only** (`WHERE org_id = $1`) | `403` |
| GET | `/api/whatsapp/webhook` | Meta (set-up check) | `hub.mode`, `hub.verify_token`, `hub.challenge` (query) | `200` with the challenge as **plain text**, only if `hub.mode` is `subscribe` and `hub.verify_token` equals our `META_VERIFY_TOKEN` setting (constant-time compare) | `403` |
| POST | `/api/whatsapp/webhook` | Meta | Meta's message payload (status updates are ignored) | `200` **after** the message is handled and the reply sent (on Vercel, work after the response may never run); a repeated Meta message id answers `200` and does nothing (audit S2) | `401` if the `X-Hub-Signature-256` signature is missing or wrong — logged (rate-limited, no message body), nothing processed |

- Real WhatsApp (D10-R2, needs Razeen's OK, F10) is planned for the online milestone: the salon is found from Meta's `phone_number_id`, the customer from the sender's number. Both doors call the same `chat` and booking code; the simulator stays for tests.
- On Meta's free test number, replies can only go to the up-to-5 team numbers registered in Meta's API Setup. No real customer is messaged.
- The Meta access token, app secret and verify token are kept only in `.env` and Vercel settings, never in code, documents or chat. Never in a `VITE_*` setting: those are copied into the browser.
- **Signature check (audit S1):** the webhook route reads the **raw request body** (`express.raw({ type: "application/json" })` mounted on this route **before** any JSON parser). The server computes HMAC-SHA256 of those exact bytes with the app secret, removes the `sha256=` prefix from the header, checks both are the same length and compares them with `crypto.timingSafeEqual`. Only then is the body parsed.
- **Each message once (audit S2):** Meta retries a message, and a captured call can be sent again. Before handling, the server inserts Meta's message id into `whatsapp_inbound` (`UNIQUE (org_id, wamid)`) with `ON CONFLICT DO NOTHING`; if nothing was inserted, the message was already handled and is skipped.
- **Only allowed senders (audit S3):** the server keeps its own list of allowed sender numbers (`WHATSAPP_ALLOWED_SENDERS`, the consenting team members) and ignores everyone else, so attaching a real number later never makes the bot answer strangers. Meta's sender (`from`, digits only) is turned into E.164 (`+91…`) first.
- **Real team numbers are stored** as customer rows **in the demo database only**, with each person's consent; they are removed by re-seeding that database after testing. Raw message bodies are never written to logs.

## 3. Error names

All PRD §12 names stay. **New names proposed today (need sign-off):**

| HTTP | Name | When | Staff message |
|---|---|---|---|
| 400 | `VALIDATION_FAILED` | The request shape is wrong (missing field, bad date, wrong type) | "Please check the highlighted fields." + `details.fields` |
| 409 | `CUSTOMER_CONFLICT` | The customer already has a booking that overlaps (OQ-19 default; approval reported 2026-11-20, evidence pending) | "Karthik already has a booking 15:15–16:00." |
| 422 | `WHATSAPP_BOOKING_LIMIT` | A WhatsApp number already holds 3 upcoming bookings (OQ-19) | Customer sentence: "You already have 3 upcoming bookings. Please call {branch_phone} to book more." |
| 422 | `MOVE_AFTER_START` | Reschedule requested at or after the booking's start (PRD §8; audit A1) | "This booking has already started, so it can't be moved. Mark it completed or no-show." |
| 422 | `STAFF_NOT_ASSIGNED_TO_BRANCH` | A shift at a branch the stylist has no access to, or moving a booking to a stylist who does not work at that branch (audit round 3) | "ST2 does not work at South. Give access first." |

## 4. Contract tests (to write on Day 5–6; not written yet)

| Test | Expect |
|---|---|
| Sign in as BM-North, `GET /api/branches/br-central/day` | `403`, one `access_denied_log` row |
| Sign in as X-Owner (Other Salon), `GET /api/appointments/apt-n04` | `404` |
| Send `"org_id": "<other org>"` in a create body | Ignored; booking created in the caller's organization |
| Two parallel `POST /api/appointments` for ST2 at the same time, **two different customers** | Exactly one `201`, one `409 STAFF_CONFLICT` |
| The same customer double-taps the same slot | One `201`; the second gets `409 STAFF_CONFLICT` with `details.already_booked: true` (WhatsApp: the already-booked reply) |
| Reschedule 15:15 → 15:30, same stylist | `201`; old `rescheduled`, new `booked` |
| Cancel by customer 3 h before start (window 24 h) | `200`, `is_late: true` |
| Cancel after start | `422 CANCEL_AFTER_START` |
| Reschedule after start | `422 MOVE_AFTER_START`; old booking unchanged |
| BM-North saves ST2's North shifts | `200`; ST2's Central rows unchanged |
| BM-North saves shifts at Central | `403` |
| `POST /api/appointments` with `local_time: "25:00"` | `400 VALIDATION_FAILED` |
| Deactivate the signed-in user, then call `/api/auth/me` with the old cookie | `401` |
| First sign-in with a one-time password, then `GET /api/branches` | `403` with `details.password_change_required` |
| `POST /api/auth/change-password` with a wrong current password | `422 VALIDATION_FAILED`; one `login_attempts` row |
| WhatsApp, Thursday 10:00, booking 10:20 | `422 OUTSIDE_BOOKING_WINDOW` (check 2 runs before the grid, audit R8) |
| Desk, tomorrow 10:20 | `400 VALIDATION_FAILED` (off the 15-minute grid) |
| Reschedule to a stylist who does not work at the branch | `422 STAFF_NOT_ASSIGNED_TO_BRANCH` |
| BM-East `POST /api/staff` with `role: "branch_manager"`, or for West | `403` |
| BM-North `PUT /api/staff/st-2` with `active: false` (ST2 also works at Central) | `403`; ST2 stays active |
| BM-North `PUT /api/staff/st-2` removing Central from `branch_ids` | `403`; only North may be removed |
| BM-East `PUT /api/staff/<receptionist>` with `role: "owner"` or `"branch_manager"` | `403` |
| BM-East `PUT /api/branches/br-east` changing `timezone` | `403` |
| The same Meta message id sent twice to the webhook | Handled once; one reply |
| Webhook message from a number not in `WHATSAPP_ALLOWED_SENDERS` | `200`, ignored, no reply |
| BM-East `POST /api/branches/br-east/closures` | `201` (R-1); for `br-west` → `403` |
| Receptionist `POST /api/whatsapp/inbound` | `403` |
| Simulator request with `"to"` = Other Salon's number | `to` ignored; reply comes from the user's own salon |
| `POST /api/whatsapp/webhook` with a wrong signature | `401`, nothing processed |

---

<!-- Part 5: Entity relationship diagram (ERD) — docs/architecture/salon-erd.mmd -->

# Entity relationship diagram (ERD)

*Source file: `docs/architecture/salon-erd.mmd` (Mermaid). The `%%` lines are notes about keys, checks and indexes.*

```mermaid
%% Salon MVP — Entity relationship diagram (Day 4, 2026-11-20)
%% Status: DRAFT — awaiting founder sign-off (see salon-architecture.md §12). Not yet built.
%% Source: PRD day-03/docs/prd/salon-mvp-prd-v1.md §7 and §24; table names follow the Day 4 brief.
%% ---
%% KEY LEGEND: PK = primary key, FK = foreign key, UK = unique key.
%% ---
%% ISOLATION STRATEGY (salon-architecture.md §4, ADR-04)
%%  1. Every tenant table has org_id NOT NULL (only `users`, `login_attempts` and `session` are global).
%%  2. Parent tables have UNIQUE (org_id, id). EVERY reference from one tenant table to another uses a
%%     COMPOSITE foreign key, e.g. FOREIGN KEY (org_id, branch_id) REFERENCES branches (org_id, id),
%%     including who-did-it columns (created_by, cancelled_by, marked_by, updated_by, recorded_by …)
%%     -> memberships (org_id, id). The database refuses any link to another organization's row.
%%     Nullable columns are fine: a NULL skips the check (MATCH SIMPLE). Only users, login_attempts and session are global.
%%  3. org_id always comes from the signed-in membership, never from the request.
%%  4. Every query on a tenant table filters WHERE org_id = $1.
%% ---
%% CONFLICT PREVENTION (salon-architecture.md §6, ADR-05)
%%  appointments: EXCLUDE USING gist (staff_id WITH =, tstzrange(start_at, block_end_at,'[)') WITH &&)
%%                WHERE (status IN ('booked','completed'))           -- constraint no_stylist_overlap
%%  appointments: EXCLUDE USING gist (customer_id WITH =, tstzrange(start_at, end_at,'[)') WITH &&)
%%                WHERE (status IN ('booked','completed'))           -- constraint no_customer_overlap (OQ-19)
%%  Requires: CREATE EXTENSION btree_gist;
%% ---
%% CHECK CONSTRAINTS (main ones)
%%  appointments: end_at > start_at; block_end_at >= end_at;
%%                status IN ('booked','completed','cancelled','no_show','rescheduled');
%%                source IN ('front_desk','whatsapp'); cancel_reason IN ('customer','salon_initiated');
%%                reschedule_reason IN ('customer','salon_initiated'), NOT NULL when status = 'rescheduled';
%%                (status = 'cancelled') = (cancelled_at IS NOT NULL);
%%                (source = 'whatsapp') = (created_by IS NULL);
%%                (status IN ('no_show','completed')) = (marked_at IS NOT NULL)
%%  services:     duration_minutes BETWEEN 5 AND 600; buffer_minutes BETWEEN 0 AND 60; price >= 0
%%  shifts:       end_time > start_time; weekday BETWEEN 1 AND 7 (ISO)
%%  branch_hours: closed NOT NULL; CHECK (closed OR (open_time IS NOT NULL AND close_time IS NOT NULL
%%                AND close_time > open_time)); weekday BETWEEN 1 AND 7  -- no NULL hole (audit B5)
%%  closures/absences: end_date >= start_date
%%  memberships:  role IN ('owner','branch_manager','receptionist','stylist')
%%  customers:    phone_e164 ~ '^\+91[0-9]{10}$' (digits only, e.g. +919000000003; PRD §24.10, BR-067)
%% ---
%% INDEXES (beyond PK / UK / the GiST indexes created by the exclusion constraints)
%%  idx_appointments_branch_day   ON appointments (org_id, branch_id, start_at)      -- branch calendar
%%  idx_appointments_customer     ON appointments (org_id, customer_id, start_at)    -- my bookings, WhatsApp limit
%%  idx_appointments_booked       ON appointments (org_id, start_at) WHERE status = 'booked'  -- Needs action
%%  uq_events_seq                 UNIQUE appointment_events (appointment_id, seq)  -- history order (audit R5)
%%  idx_shifts_staff_day          ON shifts (staff_id, weekday)
%%  idx_shifts_branch_day         ON shifts (branch_id, weekday)
%%  idx_closures_branch           ON branch_closures (branch_id, start_date)
%%  idx_absences_staff            ON staff_absences (staff_id, start_date)
%%  idx_access_branch             ON branch_access (branch_id)
%%  idx_session_expire            ON session (expire)
%%  idx_login_attempts           ON login_attempts (kind, email_lower, at)          -- sign-in delay + lookups (audit round 3)
%%  idx_slot_tokens_expiry        ON slot_tokens (expires_at)                       -- clean-up script

erDiagram
    orgs {
        uuid id PK
        text name
        text default_timezone "IANA, e.g. Asia/Kolkata"
        int late_cancel_window_hours "default 24 (D4)"
        int booking_horizon_days "default 14 (OQ-10)"
        int min_notice_minutes "default 30 (OQ-11)"
        text whatsapp_number UK "salon WhatsApp number shown to customers (display)"
        text meta_phone_number_id UK "Meta Cloud API phone_number_id; finds the salon for a webhook call (D10-R2, audit D6); null until set up"
        timestamptz created_at
    }

    users {
        uuid id PK
        text email UK "stored lower-case; sign-in name"
        text password_hash "bcrypt"
        boolean must_change_password "true until first sign-in change"
        text display_name
        timestamptz created_at
    }

    memberships {
        uuid id PK
        uuid org_id FK "orgs.id; UK (org_id, id)"
        uuid user_id FK,UK "users.id; one org per user in MVP"
        text role "owner | branch_manager | receptionist | stylist"
        boolean active "the ONLY active flag for people: false = signed out on next request, and not bookable if a stylist"
        timestamptz created_at
    }

    branches {
        uuid id PK
        uuid org_id FK "orgs.id; UK (org_id, id); UK (org_id, name)"
        text name
        text timezone "IANA"
        text_array area_names "used by slot search"
        text address
        text map_url "optional"
        text phone "fictional in seed"
        timestamptz archived_at "archived, never deleted"
    }

    branch_access {
        uuid org_id FK "composite FKs below"
        uuid membership_id PK,FK "(org_id, membership_id) -> memberships"
        uuid branch_id PK,FK "(org_id, branch_id) -> branches"
        timestamptz granted_at
    }

    branch_hours {
        uuid org_id FK
        uuid branch_id PK,FK "(org_id, branch_id) -> branches"
        int weekday PK "ISO 1-7"
        time open_time
        time close_time
        boolean closed "NOT NULL"
    }

    branch_closures {
        uuid id PK
        uuid org_id FK
        uuid branch_id FK "(org_id, branch_id) -> branches"
        text name "e.g. Diwali (test label)"
        date start_date
        date end_date "inclusive"
        uuid created_by FK "(org_id, created_by) -> memberships"
        timestamptz withdrawn_at "withdrawn, never deleted"
    }

    staff {
        uuid id PK
        uuid org_id FK "UK (org_id, id)"
        uuid membership_id FK,UK "(org_id, membership_id) -> memberships; role = stylist"
        text display_name "e.g. ST2"
    }

    staff_absences {
        uuid id PK
        uuid org_id FK
        uuid staff_id FK "(org_id, staff_id) -> staff"
        date start_date
        date end_date "inclusive, whole days"
        text reason "optional, staff only"
        uuid created_by FK "(org_id, created_by) -> memberships"
    }

    services {
        uuid id PK
        uuid org_id FK "UK (org_id, id); UK (org_id, name)"
        text name
        int duration_minutes "5-600"
        int buffer_minutes "0-60, Should"
        numeric price "numeric(10,2); booked value, not revenue"
        boolean bookable_on_whatsapp
        boolean active
    }

    shifts {
        uuid id PK
        uuid org_id FK
        uuid staff_id FK "(org_id, staff_id) -> staff"
        uuid branch_id FK "(org_id, branch_id) -> branches; must be in branch_access"
        int weekday "ISO 1-7"
        time start_time
        time end_time "within branch hours; no overlap across branches"
    }

    customers {
        uuid id PK
        uuid org_id FK "UK (org_id, id); UK (org_id, phone_e164)"
        text display_name
        text phone_e164 "digits only, +919000000003"
        text created_via "front_desk | whatsapp"
        timestamptz whatsapp_opt_in_at "cleared by STOP"
        timestamptz created_at
    }

    appointments {
        uuid id PK
        uuid org_id FK "UK (org_id, id)"
        uuid branch_id FK "(org_id, branch_id) -> branches"
        uuid staff_id FK "(org_id, staff_id) -> staff; EXCLUDE no_stylist_overlap"
        uuid customer_id FK "(org_id, customer_id) -> customers; EXCLUDE no_customer_overlap"
        uuid service_id FK "(org_id, service_id) -> services"
        timestamptz start_at "UTC"
        timestamptz end_at "start + duration"
        timestamptz block_end_at "end + buffer"
        text status "booked | completed | cancelled | no_show | rescheduled"
        text source "front_desk | whatsapp"
        numeric price_at_booking "copied from service"
        uuid created_by FK "(org_id, created_by) -> memberships; null for WhatsApp, shown as WhatsApp bot"
        timestamptz created_at
        timestamptz cancelled_at
        uuid cancelled_by FK "(org_id, cancelled_by) -> memberships"
        text cancel_reason "customer | salon_initiated"
        boolean is_late "customer cancel inside window"
        uuid marked_by FK "(org_id, marked_by) -> memberships; no-show or completed"
        timestamptz marked_at
        uuid rescheduled_from_id FK,UK "(org_id, rescheduled_from_id) -> appointments"
        text reschedule_reason "customer | salon_initiated; required when moved"
        text note "staff only"
    }

    appointment_events {
        uuid id PK
        uuid org_id FK
        uuid appointment_id FK "(org_id, appointment_id) -> appointments"
        text from_status "null when created"
        text to_status
        text actor_type "staff | customer | system"
        uuid actor_membership_id FK "(org_id, actor_membership_id) -> memberships"
        uuid actor_customer_id FK "(org_id, actor_customer_id) -> customers"
        text note "a move's optional note is stored here"
        int seq "1, 2, 3... per appointment; history is listed by seq (audit R5)"
        timestamptz at "$now (the rule clock)"
    }

    style_notes {
        uuid id PK
        uuid org_id FK
        uuid customer_id FK "(org_id, customer_id) -> customers"
        int version "UK (customer_id, version); highest = current"
        text text "max 1000 characters"
        uuid updated_by FK "(org_id, updated_by) -> memberships"
        timestamptz updated_at
    }

    photo_consents {
        uuid id PK
        uuid org_id FK
        uuid customer_id FK "(org_id, customer_id) -> customers"
        timestamptz granted_at
        uuid recorded_by FK "(org_id, recorded_by) -> memberships"
        timestamptz withdrawn_at
    }

    style_photos {
        uuid id PK
        uuid org_id FK
        uuid customer_id FK "(org_id, customer_id) -> customers"
        uuid appointment_id FK "(org_id, appointment_id) -> appointments"
        text file_ref "sample images only in prototype"
        uuid uploaded_by FK "(org_id, uploaded_by) -> memberships"
        timestamptz uploaded_at
        timestamptz hidden_at "hidden, never deleted"
    }

    reviews {
        uuid id PK
        uuid org_id FK
        uuid appointment_id FK,UK "(org_id, appointment_id) -> appointments; one review per completed appointment"
        uuid customer_id FK "(org_id, customer_id) -> customers"
        uuid staff_id FK "(org_id, staff_id) -> staff"
        uuid branch_id FK "(org_id, branch_id) -> branches"
        int rating "1-5"
        text comment "max 500, optional"
        boolean public_consent "default false"
        timestamptz created_at
    }

    message_log {
        uuid id PK
        uuid org_id FK
        uuid customer_id FK "(org_id, customer_id) -> customers; nullable before the name is known"
        text sender_phone_e164
        uuid appointment_id FK "(org_id, appointment_id) -> appointments; nullable"
        text type "greeting | slot_list | confirmation | chat | ..."
        text channel "simulated"
        text body
        timestamptz at
    }

    whatsapp_inbound {
        uuid id PK
        uuid org_id FK "UK (org_id, wamid)"
        text wamid "Meta's message id; a repeat is skipped (audit S2)"
        timestamptz received_at "$real_now"
    }

    chat_sessions {
        uuid id PK
        uuid org_id FK "UK (org_id, sender_phone_e164)"
        text sender_phone_e164
        uuid customer_id FK "(org_id, customer_id) -> customers; nullable"
        text state "W-01 ... W-91"
        jsonb context
        timestamptz updated_at
    }

    access_denied_log {
        uuid id PK
        uuid org_id FK
        uuid user_id FK "nullable for customers"
        text sender_phone_e164 "customers only"
        text resource_type
        uuid resource_id
        int code "403 or 404"
        timestamptz at
    }

    slot_tokens {
        uuid id PK "the slot_token sent to the screen"
        uuid org_id FK "UK (org_id, id)"
        uuid searched_by FK "(org_id, searched_by) -> memberships"
        uuid branch_id FK "(org_id, branch_id) -> branches"
        uuid staff_id FK "(org_id, staff_id) -> staff"
        uuid service_id FK "(org_id, service_id) -> services"
        timestamptz start_at
        timestamptz expires_at "$real_now + 10 minutes (real clock, audit R5)"
        timestamptz used_at "$real_now when booked; single use"
        uuid appointment_id FK "(org_id, appointment_id) -> appointments; set when used (audit R4)"
    }

    login_attempts {
        uuid id PK
        text kind "sign_in | customer_lookup"
        text email_lower "global: sign-in happens before the org is known; for lookups, the staff user's email"
        text ip
        boolean succeeded
        timestamptz at "$real_now; index (kind, email_lower, at); the row is written before counting"
    }

    session {
        text sid PK "connect-pg-simple store"
        json sess "holds only user_id; created by the library SQL"
        timestamp expire "timestamp(6), as in connect-pg-simple table.sql; indexed"
    }

    orgs ||--o{ memberships : "has"
    users ||--|| memberships : "has one (MVP)"
    orgs ||--o{ branches : "has"
    memberships ||--o{ branch_access : "may use"
    branches ||--o{ branch_access : "is used by"
    branches ||--o{ branch_hours : "opens (7 rows once set up)"
    branches ||--o{ branch_closures : "closes on"
    memberships ||--o| staff : "is bookable as"
    staff ||--o{ staff_absences : "is absent"
    staff ||--o{ shifts : "works"
    branches ||--o{ shifts : "hosts"
    orgs ||--o{ services : "offers"
    orgs ||--o{ customers : "serves"
    branches ||--o{ appointments : "holds"
    staff ||--o{ appointments : "performs"
    customers ||--o{ appointments : "books"
    services ||--o{ appointments : "is booked as"
    appointments ||--o{ appointment_events : "history"
    appointments |o--o| appointments : "rescheduled from"
    customers ||--o{ style_notes : "versions"
    customers ||--o{ photo_consents : "grants"
    customers ||--o{ style_photos : "has"
    appointments ||--o| reviews : "rated in"
    customers ||--o{ message_log : "chats"
    orgs ||--o{ chat_sessions : "runs"
    orgs ||--o{ whatsapp_inbound : "received"
    orgs ||--o{ access_denied_log : "logs"
    memberships ||--o{ slot_tokens : "searched"
    branches ||--o{ slot_tokens : "offers"
    staff ||--o{ slot_tokens : "for stylist"
    services ||--o{ slot_tokens : "for service"
    appointments |o--o| slot_tokens : "booked with"
```
