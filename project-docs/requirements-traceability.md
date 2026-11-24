# Requirements traceability

PRD requirement → milestone → planned test → what exists today → verified result. Source IDs come from the PRD (`day-03/docs/prd/salon-mvp-prd-v1.md`) and the user stories file; new IDs (`REQ-…`) cover decisions made after the PRD.

**How to read "Today":**
- **Prototype** = shown in the M1 clickable prototype with fake data. That is **not** the real implementation and is never counted as done.
- **DB proof** = the PostgreSQL rule was shown working in the developer's own `db-proof.sql` runs.
- **Result** = the status of the real milestone test: NOT RUN / PASS / FAIL / BLOCKED. Each milestone's `test.md` holds the detail.
- **Test names (added 2026-11-23):** for today's scope (decision SCH-1) the *Planned test* column quotes the automated test titles in `salon-app/tests/01-database.test.js`, `02-auth-access.test.js` and `03-booking.test.js` exactly, with the row ID from the milestone's `test.md` (e.g. M3-A1). *manual M…-M…* rows are screen tests in the milestone's `test.md` and in `salon-app/tests/manual/evening-demo-checklist.md`. Milestone folders: M3 = `milestone-03-booking-day-view/`, M4 = `milestone-04-states-needs-action/`, M5 = `milestone-05-summary-search/`.
- **On 2026-11-23 none of these tests has been run against a database.** Every result for today's scope stays NOT RUN until the coordinator or the developer saves the output.

## 1. User stories
| Req | Summary | Milestone | Planned test | Today | Result |
|---|---|---|---|---|---|
| US-01 | Owner sets up branches and hours | M3 (setup endpoints; PRD puts setup on Day 5 — placement to confirm when M3 is planned) | API §4 · AC-03 rows — setup editing **out of today's scope** (SCH-1); closures covered in M4-A4 | Prototype: hours shown, closures added | NOT RUN |
| US-02 | Owner gives staff a role and branch list | M2 (sign-in) + M3 (sign-in per role, M3-M1) | `AUTH-4: branch list per role (deny by default)`, `AUTH-5: another salon's branch -> 404 (not found)`, `AUTH-6: same salon, not my branch -> 403, and the refusal is logged`, `AUTH-14: removed access works at once (no new sign-in needed)` · manual M3-M1, M3-M2 | Prototype: demo accounts per role | NOT RUN |
| US-03 | Manager sets a stylist's shift | M3 | API §4 shift tests — **out of today's scope** (SCH-1 cuts editing screens) | Prototype: shifts read-only | NOT RUN |
| US-04 | Receptionist books an appointment | M3 | M3-A1 `AC-01: each rule refuses with its exact name and saves nothing`, M3-A2 `Booking works, ends exactly at closing are fine, and a clash is refused` · manual M3-M3 | Prototype: booking form | NOT RUN |
| US-05 | Bookings fit hours, closures, shifts, absences | M3 | M3-A1 `AC-01: each rule refuses with its exact name and saves nothing` · manual M3-M5 | Prototype: rules + check script (AI 31/31) | NOT RUN |
| US-06 | No stylist overlap at any branch | M2 (constraint) + M3 | DB-T1/T2/T8 (`01-database.test.js`) · M3-A2 `Booking works, ends exactly at closing are fine, and a clash is refused`, M3-A3 `OQ-19: one customer cannot be in two chairs (CUSTOMER_CONFLICT)` · manual M3-M4 | **DB proof** | DB-T1/T2/T8 PASS (developer, `psql`, Milestone 2) · automated `01-database` versions, M3-A2, M3-A3 NOT RUN |
| US-07 | Two users book the same slot at once | M2 + M3 | `DB-T5 (automated): two connections book the same stylist time; exactly one wins` · M3-A4 `AC-02: 10 parallel requests for one slot -> exactly 1 success` | DB proof (two windows) | DB-T5 PASS — developer-reported, output not saved · automated DB-T5 and M3-A4 NOT RUN |
| US-08 | Walk-in "now"; past start refused; timezone | M3 | M3-A1 `AC-01: each rule refuses with its exact name and saves nothing` (past start) · walk-in "now" has no automated test (M3 issues Q-5) | Prototype: past times refused | NOT RUN |
| US-09 | Cancel with late flag, never delete | M4 | M4-A1 `AC-04: cancel (late flag), no-show and complete follow the state rules and write history` · `DB-T4: a cancelled booking frees the time` · manual M4-M1, M4-M2 | Prototype | NOT RUN |
| US-10 | Reschedule as one linked change | M4 | M4-A2 `AC-05: reschedule is all-or-nothing; a failed move leaves the original unchanged` · manual M4-M3 | Prototype: Move | NOT RUN |
| US-11 | No-show, complete, invalid transitions | M4 | M4-A1 `AC-04: cancel (late flag), no-show and complete follow the state rules and write history` · manual M4-M4 | Prototype (completed only after the end, audit U1) | NOT RUN |
| US-12 | Closure added after bookings exist | M4 | M4-A4 `AC-06 + R-1: a branch manager adds a closure at their own branch only; affected bookings are counted, none changed` · manual M4-M5 | Prototype: Needs action | NOT RUN |
| US-13 | Stylist calls in sick | M4 | M4-A5 `R-1a: a branch manager can record an absence for a shared stylist; other branches' bookings are reported` · manual M4-M6 | Prototype: absences | NOT RUN |
| US-14 | Manager cannot reach another branch or org | M2 + M3 | `AUTH-4: branch list per role (deny by default)`, `AUTH-5: another salon's branch -> 404 (not found)`, `AUTH-6: same salon, not my branch -> 403, and the refusal is logged`, M3-A5 `Stylists and other branches cannot book (403); other salon gets 404` · manual M3-M2 | Prototype: branch picker · **DB proof** (DB-T3, DB-T9 foreign keys) | DB-T3/DB-T9 PASS (developer) · AUTH-4–6 NOT RUN |
| US-15 | Stylist cannot change bookings | M2/M3 | M3-A5 `Stylists and other branches cannot book (403); other salon gets 404` · manual M3-M1 | Prototype: phone page read-only | NOT RUN |
| US-16 | Receptionist cannot change setup | M2/M3 | `AUTH-4: branch list per role (deny by default)`, `AUTH-5: another salon's branch -> 404 (not found)`, `AUTH-6: same salon, not my branch -> 403, and the refusal is logged` · manual M5-M4 | Prototype: menu by role | NOT RUN |
| US-17 | One customer per phone | M4 | M4-A3 `AC-09: one customer per phone in a salon (DUPLICATE_PHONE); fake numbers only` · `DB-T6: one customer in two chairs -> 23P01 no_customer_overlap` · manual M4-M7 | Prototype: `DUPLICATE_PHONE` | NOT RUN |
| US-18 | Style record follows the customer | M5 | AC-19 (part) | Prototype: notes | NOT RUN |
| US-19 | Next free slot at any branch | M5 (desk only today) | No automated test — desk free-slot list is in the browser (M5 issues Q-2) · manual M5-M3 | Prototype: simplified desk list | NOT RUN |
| US-20 | Stylist sees own schedule across branches | M5 | M5-A3 `Stylists never receive phone numbers or prices (PRD §13, §24.9)` · manual M5-M5 | Prototype: phone page | NOT RUN |
| US-21 | Honest weekly summary | M5 | M5-A1 `AC-07: weekly summary from the database equals PRD §30.8`, M3-A6/M5-A2 `AC-10: 'revenue' appears in no API field` · manual M5-M1, M5-M2 | Prototype: numbers match PRD §30.8 (AI check) | NOT RUN |
| US-22 | Branch day calendar | M3 | No automated test (screen) · manual M3-M3, M3-M8 | Prototype: day view | NOT RUN |
| US-23 | Customer messages; regular greeted, new saved once | M6 | AC-16 | Prototype: simulator | NOT RUN |
| US-24 | WhatsApp booking, same rules as the desk | M6 | AC-13 | Prototype: simulator uses the same rule copy | NOT RUN |
| US-25 | Full branch → others today → tomorrow | M5 (search) + M6 | AC-17 | Prototype: §9.5 suggestions (audit U4, AI check) | NOT RUN |
| US-26 | Desk and WhatsApp book the same slot at once | M6 | AC-14 | — | NOT RUN |
| US-27 | A customer never sees another customer's data | M6 | AC-15 | Prototype: simulator log per salon (audit U3) | NOT RUN |
| US-28 | Stylist uses notes and consented photos | M5 (notes) + PHO-1 demo (photos, 2026-11-24) | AC-19 · BR-075, BR-077–BR-080 · REQ-DEC-PHO1 · manual checklist §12 | Photos built by sessions as a demo with sample images only (PHO-1) | NOT RUN |
| US-29 | One-tap rating and thank-you | M7 (Should) | AC-18 | — | NOT RUN |
| US-30 | No feedback for visits that didn't happen | M7 (Should) | AC-18 | — | NOT RUN |
| US-31 | Ratings seen only by the right people | M7 (Should) | AC-21 | Prototype: hidden from receptionists | NOT RUN |
| US-32 | Closures and absences reach the WhatsApp door | M6 | AC-06, AC-13 | Prototype: simulator uses the same rules | NOT RUN |

## 2. Acceptance criteria (PRD §15.1)
| Req | Summary | Milestone | Automated / manual tests (2026-11-23) | Result |
|---|---|---|---|---|
| AC-01 | Invalid bookings refused with the exact error, 0 rows saved | M3 | M3-A1 `AC-01: each rule refuses with its exact name and saves nothing` | NOT RUN |
| AC-02 | 10 parallel desk requests × 50 runs → exactly 1 success | M3 | M3-A4 `AC-02: 10 parallel requests for one slot -> exactly 1 success` (1 run of 10; PRD asks × 50 — M3 issues Q-3) | NOT RUN (two-window DB check reported only) |
| AC-03 | Every §6 permission row; other org → 404 | M2 → M3 → M4 → M5 | `AUTH-4: branch list per role (deny by default)`, `AUTH-5: another salon's branch -> 404 (not found)`, `AUTH-6: same salon, not my branch -> 403, and the refusal is logged`, M3-A5 `Stylists and other branches cannot book (403); other salon gets 404`, `Other salon sees none of Demo Salon's data`; closure at another branch in M4-A4; summary 403 in M5-A1 | NOT RUN |
| AC-04 | Invalid transitions refused; every valid one writes history | M4 | M4-A1 `AC-04: cancel (late flag), no-show and complete follow the state rules and write history` | NOT RUN |
| AC-05 | Failed reschedule leaves the original unchanged | M4 | M4-A2 `AC-05: reschedule is all-or-nothing; a failed move leaves the original unchanged` | NOT RUN |
| AC-06 | Closure/absence changes 0 rows; affected bookings listed under Needs action | M4 | M4-A4 `AC-06 + R-1: a branch manager adds a closure at their own branch only; affected bookings are counted, none changed`, M4-A5 `R-1a: a branch manager can record an absence for a shared stylist; other branches' bookings are reported`; Needs action list manual only (M4-M5, M4-M6) | NOT RUN |
| AC-07 | Weekly summary equals the hand-calculated table | M5 | M5-A1 `AC-07: weekly summary from the database equals PRD §30.8` · manual M5-M1 | NOT RUN (prototype numbers match, AI check) |
| AC-08 | Slot search shows no other customer's data | M5 | No automated test (M5 issues Q-2) · manual M5-M3 | NOT RUN |
| AC-09 | Same phone twice in one org → `DUPLICATE_PHONE`; other org accepted | M4 | M4-A3 `AC-09: one customer per phone in a salon (DUPLICATE_PHONE); fake numbers only` | NOT RUN |
| AC-10 | "revenue" nowhere in UI, API or columns | Every milestone; M3, M5 | M3-A6/M5-A2 `AC-10: 'revenue' appears in no API field` · manual M5-M2 | NOT RUN (prototype: none found, AI grep) |
| AC-11 | Seed is fictional only | M2 | `SEED-1: seed loads PRD §30 + S-1 rows (28 appointments, 5 Demo branches, branch phones)`, `SEED-2: every phone (customers and branches) is in the fake range` | NOT RUN |
| AC-12 | No delete endpoints | M4 | Route review M4-M9 (no test) | NOT RUN |
| AC-13 | Same rules on the WhatsApp door | M6 | — | NOT RUN |
| AC-14 | Mixed-door concurrency | M6 | — | NOT RUN |
| AC-15 | Customer isolation | M6 | — | NOT RUN |
| AC-16 | New WhatsApp number → exactly one customer | M6 | — | NOT RUN |
| AC-17 | Suggestions follow §9.5 | M5 (desk, today: browser list only) + M6 (WhatsApp, cut) | No automated test | NOT RUN |
| AC-18 | One feedback request per completed visit; one rating | M7 (Should) | — | NOT RUN |
| AC-19 | Photo needs consent; withdrawal hides photos | PHO-1 demo (was M7 Should) | Planned: upload without consent → `PHOTO_CONSENT_REQUIRED` (or the session's error name); withdrawn consent hides photos and keeps the rows · manual checklist 12.4. **Check:** PHO-1's "withdraw" must hide, not delete (BR-078, AC-12) | NOT RUN |
| **AC-20** | **No real message leaves the machine** | M6 | — | ⚠ **Conflicts with D10-R2** (real WhatsApp to team numbers). Listed in F10 for Razeen; AC-20 must be reworded if he approves |
| AC-21 | Ratings visibility | M7 (Should) | — | NOT RUN |

## 3. Non-functional requirements (PRD §15.2)
| Req | Milestone(s) | Verified by | Result |
|---|---|---|---|
| NFR-01 Tenant isolation | M2 onward | AC-03, AC-15; DB-T3, DB-T9 | DB rule PASS (developer) · API NOT RUN |
| NFR-02 Data integrity | M2–M4 | AC-02, AC-05, AC-12, AC-14; DB-T1–T9 | DB rules PASS (developer; DB-T5 reported) · API NOT RUN |
| NFR-03 Privacy / minimisation | All | AC-08, AC-11, AC-19 | NOT RUN |
| NFR-04 Auditability | M3–M4, M6 | AC-03, AC-04, AC-20 | NOT RUN |
| NFR-05 Authentication | M2 | M2 AUTH-1–13 | NOT RUN |
| NFR-06 Time correctness | M3 | AC-01, boundary tests | NOT RUN |
| NFR-07 Usability (60 s walk-in, ≤ 6 taps, 375 px) | M3, M5, M6, M7 | Timed demo M7/M8 | NOT RUN |
| NFR-08 Environment (local; online only with D15) | M6 | Deploy check | NOT RUN |
| **NFR-09 No live messaging** | M6 | AC-20 | ⚠ Conflicts with D10-R2 — see AC-20 |
| NFR-10 Plain language for customers | M6 | AC-13 review | NOT RUN |

## 4. Large catalogues (traced by group)
| Catalogue | Size | Where traced | Note |
|---|---|---|---|
| BR-001–121 business rules (PRD §23) | 121 | Each BR row in the PRD names its section and story; it is covered through the story rows above. Each milestone's `test.md` lists the BR IDs it tests when the milestone is planned | Not yet expanded per milestone (M2 done in its own `test.md` by reference to §5–§6) |
| PT-001–092 permission tests (PRD §25) | 92 | AC-03 (table-driven): sign-in/branch rows in M2, the rest in the milestone that adds each endpoint | — |
| SEC-1–16 security (PRD §29.4) | 16 | M2 (sessions, passwords, lockout, Origin), M6 (online: HTTPS, secrets, webhook) | M2 AUTH-10–15 added after the audit |
| SC-01–30 Day 2 scenarios (PRD §17 tiers) | — | Through tiers A–E → M2–M7 | — |

## 5. Requirements from decisions after the PRD
| Req | Summary | Source | Milestone | Today | Result |
|---|---|---|---|---|---|
| REQ-DEC-R1 | Branch managers run their own branch; limits for shared staff and timezone | R-1, audit S4/S5 | M2 (access) + M3/M4 (endpoints) | Prototype: BM sees own-branch staff, services read-only · tests M4-A4 (closure own branch only), M3-A5 | NOT RUN · needs Razeen (F10) |
| REQ-DEC-R1a | Branch manager may record an absence for a shared stylist, with a warning naming the other branches and their affected bookings | R-1a | M4 | Test M4-A5 `R-1a: a branch manager can record an absence for a shared stylist; other branches' bookings are reported` · manual M4-M6 (warning on screen) | NOT RUN · listed for Razeen with R-1 (F10) |
| REQ-CH010 | One `GET /api/bootstrap` call returns screen-shaped data (instead of per-screen endpoints) | CH-010 | M3 | Tests `Other salon sees none of Demo Salon's data`, `Stylists never receive phone numbers or prices (PRD §13, §24.9)`, M3-A6 | NOT RUN |
| REQ-DEC-STY1 | A stylist may Complete their own booking once it has started; cancel, no-show and move stay desk-only | STY-1, CH-015 | M6 (`milestone-06-stylist-completion-breaks/`) | Built by the Backend and Frontend sessions (2026-11-23); planned tests M6-A1–A4, manual M6-M1 / checklist §10 | NOT RUN (until the developer runs them) · Razeen to confirm |
| REQ-DEC-BRK1 | Stylist breaks: picked in advance (15-minute grid, 15–120 min, inside the shift); `STAFF_ON_BREAK`; 90 min/day is a flag shown to owner and BM only; bookings inside a new break go to Needs action | BRK-1, CH-016 | M6 | Built by the Backend and Frontend sessions (2026-11-23); planned tests M6-A5–A14, manual M6-M2–M6 / checklist §10 | NOT RUN (until the developer runs them) · Razeen to confirm |
| REQ-CH017 | A customer added at a branch stays on that branch's screens, and only there (migration 002, `created_branch_id`); F1 privacy kept | CH-017, security F1 | M4 | Test `A customer added at a branch stays on that branch's screens (migration 002), and only there` (`03-booking.test.js`) | NOT RUN in this table (see the merged-main evidence files in `project-docs/` for AI/developer runs) |
| REQ-LOOKUP | Desk finds a customer by exact phone (`POST /api/customers/lookup`); stylist 403; non-fake number 400; other salon not found | API contracts §2.4, F1, CH-018 | M3, M4 | Test `Customer lookup (API contracts §2.4): found / not found by exact phone; stylist 403; non-fake 400` (`03-booking.test.js`) | NOT RUN in this table (see the merged-main evidence files) |
| REQ-DEC-DASH1 | Owner and branch-manager Dashboard: landing page after sign-in; today's bookings, on shift / on break, Needs action preview, next-up, breaks with "Over 90 min", 7-day strip; money only as "Booked value (not collected)"; no phones; receptionist and stylist refused | DASH-1, CH-019 | Screens (client only) | Being built by the Frontend session (2026-11-24). Automated: dashboard checks in `salon-app/client/scripts/check-prototype.mjs` — **none there yet** (checked 2026-11-24 on merged `main` `ec12217`); add their names here once Frontend adds them. Manual: checklist §11 (11.1–11.11) | NOT RUN · Razeen to confirm |
| REQ-DEC-PHO1 | Stylist photos of the finished style, **demo with sample images only**: stylist uploads on own started/completed booking with photo consent; owner, that branch's BM and the stylist see them, not receptionists; JPEG/PNG/WebP ≤ 2 MB; metadata stripped; git-ignored laptop folder; Dashboard "Recent styles" | PHO-1, CH-020, `photos-safety.md` | Screens + server | Built by the Backend and Frontend sessions (2026-11-24); automated test names to be added after merge; manual checklist §12 (12.1–12.10) | NOT RUN · Razeen to confirm before real use |
| BR-075 | A stylist reads notes and photos only for customers on their own schedule | PRD §23, D7, §13 | PHO-1 | Covered by REQ-DEC-PHO1 tests (to name); checklist 12.7 | NOT RUN |
| BR-077 | Upload only while the customer's photo consent is active (`PHOTO_CONSENT_REQUIRED`) | PRD §23, D12 | PHO-1 | Checklist 12.4 | NOT RUN |
| BR-078 | Consent withdrawn → that customer's photos hidden on every screen, kept, never deleted | PRD §23, D12, §13 | PHO-1 | **No consent-withdrawal screen yet** (`photos-safety.md`); to test once one exists | NOT RUN |
| BR-079 | Photos are an internal style reference only; public use needs separate consent | PRD §23, §7, §13 | PHO-1 | Review: no public addresses for photo files (`photos-safety.md`) | NOT RUN |
| BR-080 | Customer withdraws consent by replying "STOP PHOTOS" (OQ-15) | PRD §23, OQ-15 | — (WhatsApp door not wired for this) | Not built | NOT RUN |
| REQ-DEC-S1 | Five demo branches (East, West) | S-1 | M2 (SEED-1) | Prototype seed | NOT RUN · needs Razeen (F10) |
| REQ-DEC-D10R2 | WhatsApp via Meta's test number, team numbers only, signed and de-duplicated webhook | D10-R2, audit S1–S3 | M6 | Meta test app set up by the developer; not connected | NOT RUN · needs Razeen (F10) |
| REQ-DEC-DB1 | PostgreSQL 19 locally; Neon on the nearest version | DB-1 | M2, M6 | Installed (developer evidence) | Install PASS (developer) |
| REQ-UI-PHONE | Phone box: fixed +91, automatic spacing, test numbers only | M1-2 | M1 → reused in M3/M4 | Prototype | Developer said "it is good" (no test output) |
| REQ-UI-TIME | 12 h / 24 h switch; pickers show both | M1-3 | M1 → reused in M3+ | Prototype | NOT RUN (developer) |
