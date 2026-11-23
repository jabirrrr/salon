# Day 03 — Daily Report

| Field | Value |
|---|---|
| Date | 2026-11-16 (revised 2026-11-18 to 2026-11-19 after the founder's send-back) |
| Developer | Mohamed Jabir |
| Phase | PRD — write the testable salon MVP PRD |
| Status | **Revised; PRD v2 awaiting founder sign-off.** PRD, user stories and flowcharts written with AI assistance. The developer drew the process flowchart that PRD v2 is based on. The §6 check runs and answers, the §8 reflection and the §10 time log and self-score are the developer's own |

## 1. Summary
Wrote a build-ready PRD for the 10-day prototype and 22 user stories with Given/When/Then acceptance tests, built on the Day 1–2 research (K1–K9, SC-01–SC-30, D1–D7). The PRD covers the problem, owner persona, 2–10 branch positioning, goals and non-goals, roles and permissions, entities, the booking lifecycle, scheduling rules, concurrency, timezones, customer data, calendar views, acceptance criteria, success measures, a scope plan, and risks and open questions. **D1–D7 are all approved by Razeen.** **No interviews have taken place, and there is no app code yet.** All people, branches and customers are fictional.

**Revision (2026-11-18 to 2026-11-19).** Razeen sent Day 3 back asking for the flowchart and formatted documents. In the revision:
- **Flowcharts and formatted documents added:** an end-to-end flowchart, three process diagrams, and PDFs of every document.
- **Scope re-opened:** the developer named **WhatsApp booking by customers** and a **stylist app** as the product's core, and drew their own process flowchart. Together we turned it into a five-role flowchart (owner, branch manager, receptionist, customer on WhatsApp, stylist on phone), which the developer approved.
- **PRD v2 written from that flowchart.** Its main rule is **two doors, one set of rules:** WhatsApp bookings go through the same slot search and safety check as the front desk, so a stylist can never be double-booked. New decisions D10–D14 are **proposed, not approved**. At Razeen's request, PRD v2 was expanded to 80 pages with **Part II** (§21–§35, detailed specifications) and **Part III** (§36–§39, technical design: technology stack, architecture, API, project workflow).
- **Ten new user stories** (US-23 to US-32), giving 32 in total.
- **File names follow the brief:** the revised PRD is saved as `docs/prd/salon-mvp-prd-v1.md` and all 32 stories are in `docs/prd/salon-user-stories-and-acceptance.md`. The first submission is kept unchanged in `archive/`.

## 2. Deliverables
| File | Contents |
|---|---|
| **Required by the Day 3 brief** | |
| [docs/prd/salon-mvp-prd-v1.md](../prd/salon-mvp-prd-v1.md) | **The revised PRD** (document version 2.0, 86 pages as PDF), saved under the file name the brief requires. Part I §1–§20 requirements, including the WhatsApp door (§9.4), shared slot suggestions (§9.5), the Customer role in the permissions matrix (§6), D10–D14 (proposed), AC-01 to AC-21 and OQ-2 to OQ-16. Part II §21–§35 detailed specifications (screens and wireframes, WhatsApp script, 121 business rules, data dictionary, 92 permission tests, journeys, messages, privacy, security, seed data, test strategy, demo script, assumptions, competitors, roadmap). Part III §36–§39 technical design (technology stack, architecture with diagrams, API, workflow). Appendices: glossary, traceability, decision records, open-question briefing |
| [docs/prd/salon-user-stories-and-acceptance.md](../prd/salon-user-stories-and-acceptance.md) | **All 32 user stories** with Given/When/Then tests: US-01 to US-22 from the first submission, US-23 to US-32 added in the revision; story index; coverage of the 28 Must scenarios and of AC-13 to AC-21 |
| [docs/daily-reports/day-03.md](day-03.md) | This report |
| **Supporting files** | |
| [docs/formatted/](../formatted/salon-mvp-prd-v1.pdf) | PDFs: the PRD (86 pages, page numbers, no blank pages), the user stories, flowchart v2 (one page), this report |
| [docs/diagrams/](../diagrams/03-architecture.svg) | Figures used in the PRD and this report: flowchart v2 by role, booking checks, booking lifecycle, concurrency, system architecture, booking request flow, data model |
| [presentation/system-flowchart-v2.html](../../../presentation/system-flowchart-v2.html) | Clickable flowchart (outside the day folders): click any box for details; "Karthik on WhatsApp" walk-through (22 steps) |
| [scripts/check_prd_v2.py](../../scripts/check_prd_v2.py) · [scripts/check_day03_prd.py](../../scripts/check_day03_prd.py) | Re-runnable checks: 66 for the revised PRD and stories, 40 for the archived first submission (structure and consistency only) |
| [archive/](../../archive/prd/salon-mvp-prd-v1-first-submission.md) | **First submission, kept unchanged for comparison:** PRD version 1.0 (`salon-mvp-prd-v1-first-submission.md` and PDF) and flowchart v1 (PNG, SVG, PDF) |
| [docs/message-to-razeen-prd-v2.md](../message-to-razeen-prd-v2.md) | Draft message asking Razeen to review the revised PRD (not sent) |

### Flowcharts

**How the salon system would work: v2, five roles** (revision; based on the developer's own flowchart). One column per role: owner, branch manager, receptionist, customer on WhatsApp, stylist on phone. The front desk and WhatsApp are two doors into **one shared safety check**. Full-size: `day-03/docs/formatted/03-system-flowchart-v2.pdf`.

![How the salon system would work, v2](../diagrams/03-system-flowchart-v2.png)

**v1 system flow** (first submission): superseded by flowchart v2 above and moved to `day-03/archive/` (`archive/diagrams/03-system-flowchart.png`, `archive/formatted/03-system-flowchart.pdf`) for comparison.

**Booking flow** (PRD §9.2): every booking passes seven checks in order, then the database guarantee.

![Booking flow](../diagrams/03-booking-flow.svg)

**Booking status lifecycle** (PRD §8): every booking ends in exactly one final state.

![Booking status lifecycle](../diagrams/03-booking-lifecycle.svg)

**Two users booking the same slot** (PRD §10): the database accepts exactly one.

![Two users booking the same slot](../diagrams/03-concurrency.svg)

## 3. Acceptance conditions (goal vs actual)
| Condition | Status |
|---|---|
| At least 15 user stories, including 5 edge or unauthorized cases | Met: 22 stories; 13 contain edge or unauthorized cases, of which 5 are unauthorized (US-14, 15, 16, 18, 19) |
| Clear role/branch permissions matrix and booking state transitions | Met: PRD §6 (4 roles × 21 actions; `403` for same-org denial, `404` for other org) and §8 (transitions table with who, when, what is recorded, and the error) |
| Non-goals explicitly written and scope sized for days 5–10 | Met: PRD §4 (POS, payments and AI voice named first). §17 ranks the 28 Must scenarios into Tier A (15), B (9), C (4), with a day-by-day plan and a cut order |
| Founder review questions and checklist for PRD sign-off | Met: PRD §19, 7 questions and an 11-item checklist (unticked) |
| Concurrency behaviour for two users booking the same slot | Met: PRD §10, with a test plan (10 parallel requests × 50 runs, exactly 1 success) |
| Measurable acceptance criteria (review gate) | Met: AC-01 to AC-12, each a pass/fail test |
| Risks / open questions | Met: PRD §18 (9 risks, OQ-1 to OQ-8) |
| Founder sign-off on the PRD | **Not done:** message drafted, not yet sent |
| Choose the stack (Day 2 plan) | **Partly:** proposed, waiting for Razeen's OK (§7 item 3) |
| **Revision:** flowchart diagram (send-back reason) | Met: flowchart v2 by role (PNG, one-page PDF, clickable page) plus three process diagrams |
| **Revision:** formatted documents (send-back reason) | Met: PDFs of the revised PRD (86 pages), the user stories, flowchart v2 and this report |
| **Revision:** PRD v2 still meets the Day 3 conditions | Met: 32 stories (8 of the 10 new ones are edge or unauthorized); permissions matrix with 5 roles; same state transitions; non-goals still name POS and voice; 28 Must scenarios ranked; Day 4–10 plan; 8 founder questions and a 13-item checklist |
| **Revision:** PRD of at least 80 pages (founder's request) | Met: 80 pages of content with no blank pages (checked page by page); now 86 pages after the audit fixes and the online-demo section (checked with the page-gap script, which found no page under 75% full). An earlier 82-page version contained about 11 mostly blank pages caused by forced page breaks; those were removed and replaced with real content (Part III, decision records, worked examples) |
| **Revision:** technology and full detail (founder's request) | Met: Part III §36–§39 with architecture diagrams (Figures 5–7). The stack is still a **proposal** awaiting Razeen's OK (OQ-8) |
| **Revision:** founder approval of D10–D14 | **Not done:** message drafted, not yet sent |

## 4. Key findings
- **All decisions D1–D7 are approved** by Razeen. D1–D5 were approved on 2026-11-14 together with D6–D7 (reported by the developer on 2026-11-16). The PRD was first drafted with D1–D5 as "Assumed" and then updated. The Day 2 report still says "awaiting reply" because it was written before this was reported.
- **Two new proposals need approval:** D8 (PostgreSQL exclusion constraint to block double bookings) and D9 (HTTP status code for each error).
- **The database, not the app, must stop double bookings.** Two receptionists booking ST1 at 14:00 in the same second both pass the app's checks; only a database rule guarantees one wins (PRD §10).
- **Moving a booking is one all-or-nothing change.** The old booking becomes `rescheduled` and the new one is saved in the same transaction, so a failed move leaves the original untouched (PRD §10, US-10).
- **28 Must scenarios are ranked** so the safety core (no double booking, branch access, closed hours) is built first and is never cut (PRD §17).
- **Revision: the core is now "two doors, one set of rules".** Customers book on WhatsApp and staff at the front desk, through the same search and the same checks. A walk-in and a WhatsApp tap for the same slot in the same second still produce exactly one booking (PRD v2 §10, US-26).
- **Revision: v1 misquoted the brief.** v1 said the brief excludes WhatsApp self-booking. It doesn't: the brief excludes AI voice booking and installed mobile apps, among others. The v2 non-goals now say which items come from the brief and which are our own choice. The stylist "app" is therefore a phone web page (D14).
- **Revision: WhatsApp stays simulated** in the prototype. Real customer messaging needs Razeen's approval (mentor rule), so no real message is sent (AC-20).
- **Revision: writing the detailed sections exposed 10 gaps** in the PRD, for example who records photo consent and missing error codes. Nine were fixed in PRD v2 (listed in §23.13); one is a v1 mistake left in the submitted file.
- **Revision: a seed mismatch was found.** ST2 works at North only on Tuesday to Thursday, but some examples (including v1 US-19) used Saturday. v2 and the flowchart pages now use Thursday, and a check stops it coming back.
- **New rules added by the PRD** are marked *(new)* in it, for example `SHIFT_OVERLAP`, `CANCEL_AFTER_START` and `TOO_EARLY_TO_COMPLETE`. No approved Day 1–2 decision was changed. Buffers stay **Should** (default 0).

## 5. Validation performed
- Scripted checks (`check_day03_prd.py`, 40 checks): both PRD files exist; at least 15 stories, each with Given/When/Then; at least 5 edge/unauthorized stories; permissions matrix and transitions table present; all five states defined; concurrency, timezones, buffers, customer data, views and success measures present; non-goals name POS and voice; plan rows for Days 5–10; all 28 Must scenarios ranked; founder questions and unticked checklist present; D1–D7 marked approved with a date; no validation claims; "revenue" only in a warning; only fake phone numbers.
- The AI assistant also ran the script against a deliberately broken copy of the docs; it caught all 4 planted faults, so the checks can fail.
- These check structure and wording only, not whether the requirements are right for real salons.
- No code exists yet, so there are no automated app tests. No interviews have taken place.
- **Revision checks, run by the AI assistant on 2026-11-19 and then by the developer (66/66, full output in §6):**
  - `check_prd_v2.py`: **66/66** pass (now also checks sections 1–39, Part III marked as proposed, every branch address matches the seed, and Figures 1–7 are each embedded once). It covers sections 1–35; D1–D7 approved and D8–D14 proposed; non-goals; the 5-role permissions matrix; AC-01–AC-21 each defined once; all references resolve; all 28 Must scenarios ranked once; every error name listed in §12; links resolve; BR and PT numbering; US-23–US-32 with Given/When/Then; types agree; every new AC covered; no ST2-at-North on Fri–Mon; no receptionist at North; fake phone numbers only.
  - The script **recounts the 21 seed appointments** and matches the expected weekly summary in §30.8.
  - `check_day03_prd.py` still passes **40/40** on v1.
  - The clickable flowchart page was tested in the browser: every box opens, the story runs, and there are no page errors.
- **Independent audit (2026-11-20):** three separate AI reviewers read the PRD and stories (consistency; brief, testability and scope; technical and honesty). They found 10 critical issues — for example, two seed bookings for ST2 overlapped, so the Thursday WhatsApp example broke our own no-double-booking rule. All 10 were fixed the same day, and four new checks were added so these mistakes are caught automatically (`check_prd_v2.py` now has 70 checks; run by the AI assistant and then by the developer, 70/70, full output in §6). The remaining scope, missing-rule and clean-up items (B, C, D) were then also applied: the build plan is now in tiers with Day 4 as preparation, and three new open questions (OQ-18 to OQ-20) are listed for Razeen. Details in `docs/prd-audit-2026-11-20.md`.
- These checks found real mistakes during the revision, all fixed: a wrong reference (AC-27 instead of US-27), a miscount in the expected summary (North completed 2 → 3), and the ST2 Saturday examples.

## 6. My verification (developer completes)
- [x] Ran `check_day03_prd.py` myself from the repo root in PowerShell on 2026-11-16: `39/39 checks passed`.
- [x] Re-ran it on 2026-11-16 after D1–D5 were reported approved (the "Assumed" check was replaced by "D1-D7 marked Approved with a date" and "No decision left as Assumed"): all 40 lines PASS. Full output:
  ```
  PS E:\webverse files\claude\salon> python "E:/webverse files/claude/salon/scripts/check_day03_prd.py"
  [PASS] File exists: docs/prd/salon-mvp-prd-v1.md
  [PASS] File exists: docs/prd/salon-user-stories-and-acceptance.md
  [PASS] At least 15 user stories -> 22 found
  [PASS] Every story has Given/When/Then
  [PASS] At least 5 edge/unauthorized stories -> 13 (5 unauthorized)
  [PASS] Story index lists every story once -> 22 rows
  [PASS] Permissions matrix header
  [PASS] 403 and 404 rules stated
  [PASS] Transitions table
  [PASS] State `booked` in PRD
  [PASS] State `cancelled` in PRD
  [PASS] State `rescheduled` in PRD
  [PASS] State `no_show` in PRD
  [PASS] State `completed` in PRD
  [PASS] INVALID_STATE_TRANSITION defined
  [PASS] Concurrency section
  [PASS] Timezones section
  [PASS] Buffers
  [PASS] Shifts/closures/absences
  [PASS] Customer data section
  [PASS] Calendar views
  [PASS] Success measures
  [PASS] 2-10 branch positioning
  [PASS] Non-goals section
  [PASS] Non-goals name POS and voice
  [PASS] Plan row for Day 5
  [PASS] Plan row for Day 6
  [PASS] Plan row for Day 7
  [PASS] Plan row for Day 8
  [PASS] Plan row for Day 9
  [PASS] Plan row for Day 10
  [PASS] All Day 2 Must scenarios ranked in tiers -> 28 Must; missing: none
  [PASS] Founder review questions (>=5) -> 7
  [PASS] Sign-off checklist (>=8 boxes, unticked) -> 11
  [PASS] Risks and open questions
  [PASS] D1-D7 marked Approved with a date
  [PASS] No decision left as Assumed
  [PASS] No claims of validation or passing tests
  [PASS] 'revenue' only in a warning context
  [PASS] Only fake-range phone numbers

  40/40 checks passed
  ```
- [x] Explained why moving C1 from 11:00 to 11:15 with the same stylist is not a conflict (US-10, AC-10.3). In my words:

  **(a)** *"The original 11:00 booking changes from booked to rescheduled before the system saves the 11:15 replacement. The overlap rule in PRD §8 only counts booked and completed appointments, so the old row stays in C1's history and stops blocking ST1 within that transaction."*

  **(b)** *"If the system saved those changes separately, BM-Central could see 11:00 as free and book another customer before C1's replacement was saved. That new booking could block 11:15, leaving C1 without either appointment. In one transaction, the system commits the release and the replacement together, so there's no gap where another request can claim the slot just because the move is halfway done. If saving the replacement fails, the transaction rolls back and C1 keeps the original booking."*

  **(c)** *"AC-10.2 tests a move to a slot ST1 already has booked. It expects 409 STAFF_CONFLICT, verifies that C1's original appointment is still booked at Saturday 11:00, and checks that no replacement row was created."*

- [x] Explained why another organization's booking returns `404`, not `403` (US-14, D3). In my words:

  **(a)** *"If a guessed ID returns 403 while a nonexistent ID returns 404, the caller learns that the 403 ID belongs to a real booking they can't access. Returning the same 404 status and body in both cases removes that signal."*

  **(b)** *"The existence of a booking is itself private business information. Repeated guesses could let someone compile a list of valid booking IDs and track when new IDs start resolving, exposing activity across salons even if every response omits customer names and phone numbers."*

  **(c)** *"Under D3, Central is a branch within BM-North's own organization. A 403 tells BM-North that their branch assignment doesn't let them open Central's calendar, and the response includes no appointment data. The policy allows that permission signal within the organization while concealing booking existence across organizations."*

- [x] **Revision:** ran `check_prd_v2.py` myself from the repo root in PowerShell on 2026-11-19, after the files were aligned with the brief: **66/66 checks passed**. I ran it twice and both runs gave the same result. Full output of one run:
  ```
  PS E:\webverse files\claude\salon> python "E:/webverse files/claude/salon/day-03/scripts/check_prd_v2.py"
  [PASS] PRD v2 exists
  [PASS] Sections 1-39 present in order -> [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31, 32, 33, 34, 35, 36, 37, 38, 39]
  [PASS] Part I, II and III headings present
  [PASS] Part III marked as proposed (stack awaits OQ-8)
  [PASS] Every branch address matches the §30 seed
  [PASS] D1-D7 marked Approved with a date
  [PASS] D8-D14 marked Proposed (not approved)
  [PASS] No decision left as Assumed
  [PASS] Every D-number used is in the register
  [PASS] Non-goals still exclude POS/payments
  [PASS] Non-goals still exclude AI voice booking
  [PASS] Non-goals still exclude mobile apps
  [PASS] Non-goals still exclude inventory/payroll
  [PASS] Non-goals still exclude marketplace
  [PASS] Non-goals table no longer excludes 'WhatsApp self-booking'
  [PASS] Non-goals keep live WhatsApp out of the prototype
  [PASS] Non-goals table has a Source column
  [PASS] Permissions header has 5 roles incl. Customer
  [PASS] Every permissions row has 5 role cells
  [PASS] AC-01..AC-21 each defined once -> 21 defined; dupes: none
  [PASS] Every AC referenced is defined
  [PASS] Every OQ referenced is in the table
  [PASS] Stories US-01..US-32 found in the stories file -> 32
  [PASS] Planned stories US-23..US-32 listed -> ['US-23', 'US-24', 'US-25', 'US-26', 'US-27', 'US-28', 'US-29', 'US-30', 'US-31', 'US-32']
  [PASS] Every story referenced exists or is planned
  [PASS] All 28 Day 2 Must scenarios ranked exactly once -> missing: none; duplicates: none
  [PASS] Plan row for Day 4
  [PASS] Plan row for Day 5
  [PASS] Plan row for Day 6
  [PASS] Plan row for Day 7
  [PASS] Plan row for Day 8
  [PASS] Plan row for Day 9
  [PASS] Plan row for Day 10
  [PASS] Every error name used is in the §12 table
  [PASS] All local links and images resolve
  [PASS] Founder questions (>=5)
  [PASS] Sign-off checklist (>=10 boxes, none ticked) -> 38
  [PASS] Status says not yet approved
  [PASS] WhatsApp described as simulated
  [PASS] No claims of validation or passing tests
  [PASS] 'revenue' only in a warning context
  [PASS] Only fake-range phone numbers
  [PASS] Business rules BR-xxx unique and numbered without gaps -> 121 rules
  [PASS] Permission tests PT-xxx unique and numbered without gaps -> 92 tests
  [PASS] §23 gaps are recorded with their resolution
  [PASS] §30.8 summary matches a recount of the §30.7 seed rows
  [PASS] Feedback request count in §30.8 equals completed rows -> completed rows = 10
  [PASS] Figures 1-7 each embedded exactly once (incl. architecture 5-7) -> [1, 2, 3, 4, 5, 6, 7]
  [PASS] v2 stories file exists
  [PASS] Stories US-23..US-32 each written once -> ['US-23', 'US-24', 'US-25', 'US-26', 'US-27', 'US-28', 'US-29', 'US-30', 'US-31', 'US-32']
  [PASS] Every v2 story has Given/When/Then
  [PASS] Story index lists every v2 story
  [PASS] Story types agree: heading, index and PRD §15.3
  [PASS] At least 5 v2 edge/unauthorized stories -> 8
  [PASS] AC-13 covered by a v2 story
  [PASS] AC-14 covered by a v2 story
  [PASS] AC-15 covered by a v2 story
  [PASS] AC-16 covered by a v2 story
  [PASS] AC-17 covered by a v2 story
  [PASS] AC-18 covered by a v2 story
  [PASS] AC-19 covered by a v2 story
  [PASS] AC-20 covered by a v2 story
  [PASS] AC-21 covered by a v2 story
  [PASS] No test puts ST2 at North on Fri-Mon (seed: North Tue-Thu)
  [PASS] No receptionist at North is used (seed has none)
  [PASS] v2 stories use only fake-range phone numbers

  66/66 checks passed
  ```
- [x] **After the audit fixes:** ran `check_prd_v2.py` myself again in PowerShell on 2026-11-20: **70/70 checks passed** (4 checks were added during the audit, including one that no two seed bookings overlap for one stylist). Full output:
  ```
  PS E:\webverse files\claude\salon> cd "E:\webverse files\claude\salon\day-03"; $env:PYTHONIOENCODING="utf-8"; python scripts\check_prd_v2.py
  [PASS] PRD v2 exists
  [PASS] Sections 1-39 present in order -> [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31, 32, 33, 34, 35, 36, 37, 38, 39]
  [PASS] Part I, II and III headings present
  [PASS] Part III marked as proposed (stack awaits OQ-8)
  [PASS] Every branch address matches the §30 seed
  [PASS] D1-D7 marked Approved with a date
  [PASS] D8-D14 marked Proposed (not approved)
  [PASS] No decision left as Assumed
  [PASS] Every D-number used is in the register
  [PASS] Non-goals still exclude POS/payments
  [PASS] Non-goals still exclude AI voice booking
  [PASS] Non-goals still exclude mobile apps
  [PASS] Non-goals still exclude inventory/payroll
  [PASS] Non-goals still exclude marketplace
  [PASS] Non-goals table no longer excludes 'WhatsApp self-booking'
  [PASS] Non-goals keep live WhatsApp out of the prototype
  [PASS] Non-goals table has a Source column
  [PASS] Permissions header has 5 roles incl. Customer
  [PASS] Every permissions row has 5 role cells
  [PASS] AC-01..AC-21 each defined once -> 21 defined; dupes: none
  [PASS] Every AC referenced is defined
  [PASS] Every OQ referenced is in the table
  [PASS] Stories US-01..US-32 found in the stories file -> 32
  [PASS] Planned stories US-23..US-32 listed -> ['US-23', 'US-24', 'US-25', 'US-26', 'US-27', 'US-28', 'US-29', 'US-30', 'US-31', 'US-32']
  [PASS] Every story referenced exists or is planned
  [PASS] All 28 Day 2 Must scenarios ranked exactly once -> missing: none; duplicates: none
  [PASS] Plan row for Day 4
  [PASS] Plan row for Day 5
  [PASS] Plan row for Day 6
  [PASS] Plan row for Day 7
  [PASS] Plan row for Day 8
  [PASS] Plan row for Day 9
  [PASS] Plan row for Day 10
  [PASS] Every error name used is in the §12 table
  [PASS] All local links and images resolve
  [PASS] Founder questions (>=5)
  [PASS] Sign-off checklist (>=10 boxes, none ticked) -> 40
  [PASS] Status says not yet approved
  [PASS] WhatsApp described as simulated
  [PASS] No claims of validation or passing tests
  [PASS] 'revenue' only in a warning context
  [PASS] Only fake-range phone numbers
  [PASS] Business rules BR-xxx unique and numbered without gaps -> 121 rules
  [PASS] Permission tests PT-xxx unique and numbered without gaps -> 92 tests
  [PASS] §23 gaps are recorded with their resolution
  [PASS] §30.8 summary matches a recount of the §30.7 seed rows
  [PASS] Feedback request count in §30.8 equals completed rows -> completed rows = 10
  [PASS] No two active seed bookings overlap for one stylist (§30.7) -> 20 rows
  [PASS] Stored phone examples are digits-only E.164 (no '+91-' in JSON or the data dictionary)
  [PASS] No client-set via_search flag (slot token instead)
  [PASS] AC-19.3 and AC-25.5 list the same slot keys (incl. slot token)
  [PASS] Figures 1-7 each embedded exactly once (incl. architecture 5-7) -> [1, 2, 3, 4, 5, 6, 7]
  [PASS] v2 stories file exists
  [PASS] Stories US-23..US-32 each written once -> ['US-23', 'US-24', 'US-25', 'US-26', 'US-27', 'US-28', 'US-29', 'US-30', 'US-31', 'US-32']
  [PASS] Every v2 story has Given/When/Then
  [PASS] Story index lists every v2 story
  [PASS] Story types agree: heading, index and PRD §15.3
  [PASS] At least 5 v2 edge/unauthorized stories -> 8
  [PASS] AC-13 covered by a v2 story
  [PASS] AC-14 covered by a v2 story
  [PASS] AC-15 covered by a v2 story
  [PASS] AC-16 covered by a v2 story
  [PASS] AC-17 covered by a v2 story
  [PASS] AC-18 covered by a v2 story
  [PASS] AC-19 covered by a v2 story
  [PASS] AC-20 covered by a v2 story
  [PASS] AC-21 covered by a v2 story
  [PASS] No test puts ST2 at North on Fri-Mon (seed: North Tue-Thu)
  [PASS] No receptionist at North is used (seed has none)
  [PASS] v2 stories use only fake-range phone numbers

  70/70 checks passed
  ```

## 7. Blockers / open items
1. **PRD v2 sign-off** (PRD v2 §19), including D8–D15 and open questions OQ-2 to OQ-20. Message drafted (`day-03/docs/message-to-razeen-prd-v2.md`), not yet sent.
2. **Interviews are approved** by Razeen (reported 2026-11-16). Still to confirm before the first call: the consent wording (workflows doc §7.3), where notes are stored, and no recording unless the participant opts in. Zero interviews so far.
3. **Stack proposal needs Razeen's OK (D8, OQ-8):** Node.js + Express server, PostgreSQL (blocks double bookings), **React + Vite + Tailwind CSS** screens (the stylist page works in a phone browser). Built and tested on the laptop; Razeen said a live version would be better, so an **online demo on Vercel + Neon** (free plans, fictional data only, WhatsApp still simulated) is proposed as **D15** (PRD §36.18, §39.10). Razeen still has to confirm that "live" means this online demo and not real WhatsApp. Changed from plain HTML/CSS/JS on 2026-11-20 because the developer knows React basics; JavaScript is used everywhere. Details in PRD §36.
4. **Scope clarified in the revision:** the "one-click review" is a one-tap rating on WhatsApp after a completed visit (D13), and the "stylist app" is a phone web page (D14), because the brief excludes installed mobile apps. Both are in PRD v2 as **proposals** for Razeen.
5. **Real WhatsApp** (Meta business account, approved message templates, privacy notice) is not part of the prototype and needs Razeen's decision (PRD v2 §28, DEP-F).

## 8. Reflection (developer writes)
- What I learned: Moving C1 from 11:00 to 11:15 has to happen in one transaction so C1 keeps their original appointment until the new one is secured. If we release 11:00 first, someone else could book ST1 in the meantime and block the 11:15 move. With one transaction, either the move goes through or C1 still has their 11:00 appointment.
- What I'm unsure about: I'm unsure how much I can build in six days because I only know frontend. I'll be upfront with Razeen about that and build and test the core booking rules first.
- Decision I'd defend: D5 (a new closure never auto-cancels bookings), because auto-cancelling would lose customers. I'd also defend D6 (cross-branch slot search): if one branch is full, the customer would go to a different salon, and we'd lose that customer too.
  *(Review edit by the AI pair-programmer, at the developer's request: spelling fixed and wording tidied; the reasons are unchanged.)*

## 9. Day 4 plan
1. Send the revised PRD, the user stories and flowchart v2 to Razeen (draft message ready), with the stack proposal, D8–D15 (including the online demo) and the interview consent details; update the PRD with any reply.
2. If the stack is approved: install Node.js and PostgreSQL 17 (not installed on the laptop yet; checked 2026-11-20), start a Git repository for the project (`git init`), write the schema for PRD §7 including the no-overlap constraint, and the synthetic seed for Demo Salon Co. and Other Salon Ltd.
3. Set up sign-in that puts the organization and branch list into the session; check the seed contains only fake data (AC-11).

## 10. Time log and self-score
**Time:** about **12 hours** in total (developer's estimates; exact times per task were not recorded):
- **First submission (2026-11-16): about 5 hours.** Reviews took about 30 min; finding and fixing mistakes during the work took most of the time; learning took some of the time.
- **Revision (2026-11-18 to 2026-11-19): about 7 hours**, after the founder's send-back.

**Self-score:** 7/10 (developer's own score)
