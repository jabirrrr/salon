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
