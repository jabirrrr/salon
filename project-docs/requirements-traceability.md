# Requirements traceability

PRD requirement → milestone → planned test → what exists today → verified result. Source IDs come from the PRD (`day-03/docs/prd/salon-mvp-prd-v1.md`) and the user stories file; new IDs (`REQ-…`) cover decisions made after the PRD.

**How to read "Today":**
- **Prototype** = shown in the M1 clickable prototype with fake data. That is **not** the real implementation and is never counted as done.
- **DB proof** = the PostgreSQL rule was shown working in the developer's own `db-proof.sql` runs.
- **Result** = the status of the real milestone test: NOT RUN / PASS / FAIL / BLOCKED. Each milestone's `test.md` holds the detail.

## 1. User stories
| Req | Summary | Milestone | Planned test | Today | Result |
|---|---|---|---|---|---|
| US-01 | Owner sets up branches and hours | M3 (setup endpoints; PRD puts setup on Day 5 — placement to confirm when M3 is planned) | API §4 · AC-03 rows | Prototype: hours shown, closures added | NOT RUN |
| US-02 | Owner gives staff a role and branch list | M2 (sign-in, access) + M3 (staff screens) | M2 AUTH-1–9, AUTH-14 | Prototype: demo accounts per role | NOT RUN |
| US-03 | Manager sets a stylist's shift | M3 | API §4 shift tests | Prototype: shifts read-only | NOT RUN |
| US-04 | Receptionist books an appointment | M3 | AC-01 | Prototype: booking form | NOT RUN |
| US-05 | Bookings fit hours, closures, shifts, absences | M3 | AC-01 | Prototype: rules + check script (AI 31/31) | NOT RUN |
| US-06 | No stylist overlap at any branch | M2 (constraint) + M3 (rules) | M2 DB-T1, DB-T2, DB-T8 · AC-01 | **DB proof** | DB-T1/T2/T8 PASS (developer) · AC-01 NOT RUN |
| US-07 | Two users book the same slot at once | M2 + M3 | M2 DB-T5 · AC-02 | DB proof (two windows) | DB-T5 PASS — developer-reported, output not saved · AC-02 NOT RUN |
| US-08 | Walk-in "now"; past start refused; timezone | M3 | AC-01, boundary tests | Prototype: past times refused | NOT RUN |
| US-09 | Cancel with late flag, never delete | M4 | AC-04, AC-12 | Prototype | NOT RUN |
| US-10 | Reschedule as one linked change | M4 | AC-05 | Prototype: Move | NOT RUN |
| US-11 | No-show, complete, invalid transitions | M4 | AC-04 | Prototype (completed only after the end, audit U1) | NOT RUN |
| US-12 | Closure added after bookings exist | M4 | AC-06 | Prototype: Needs action | NOT RUN |
| US-13 | Stylist calls in sick | M4 | AC-06 | Prototype: absences | NOT RUN |
| US-14 | Manager cannot reach another branch or org | M2 | AC-03 · M2 AUTH-4–6 | Prototype: branch picker · **DB proof** (DB-T3, DB-T9 foreign keys) | DB-T3/DB-T9 PASS (developer) · AUTH-4–6 NOT RUN |
| US-15 | Stylist cannot change bookings | M2/M3 | AC-03 | Prototype: phone page read-only | NOT RUN |
| US-16 | Receptionist cannot change setup | M2/M3 | AC-03 | Prototype: menu by role | NOT RUN |
| US-17 | One customer per phone | M4 | AC-09 | Prototype: `DUPLICATE_PHONE` | NOT RUN |
| US-18 | Style record follows the customer | M5 | AC-19 (part) | Prototype: notes | NOT RUN |
| US-19 | Next free slot at any branch | M5 | AC-08, AC-17 (desk) | Prototype: simplified desk list | NOT RUN |
| US-20 | Stylist sees own schedule across branches | M5 | NFR-07 (375 px) | Prototype: phone page | NOT RUN |
| US-21 | Honest weekly summary | M5 | AC-07, AC-10 | Prototype: numbers match PRD §30.8 (AI check) | NOT RUN |
| US-22 | Branch day calendar | M3 | M3 tests (to plan) | Prototype: day view | NOT RUN |
| US-23 | Customer messages; regular greeted, new saved once | M6 | AC-16 | Prototype: simulator | NOT RUN |
| US-24 | WhatsApp booking, same rules as the desk | M6 | AC-13 | Prototype: simulator uses the same rule copy | NOT RUN |
| US-25 | Full branch → others today → tomorrow | M5 (search) + M6 | AC-17 | Prototype: §9.5 suggestions (audit U4, AI check) | NOT RUN |
| US-26 | Desk and WhatsApp book the same slot at once | M6 | AC-14 | — | NOT RUN |
| US-27 | A customer never sees another customer's data | M6 | AC-15 | Prototype: simulator log per salon (audit U3) | NOT RUN |
| US-28 | Stylist uses notes and consented photos | M5 (notes) + M7 (photos, Should) | AC-19 | Prototype: notes only | NOT RUN |
| US-29 | One-tap rating and thank-you | M7 (Should) | AC-18 | — | NOT RUN |
| US-30 | No feedback for visits that didn't happen | M7 (Should) | AC-18 | — | NOT RUN |
| US-31 | Ratings seen only by the right people | M7 (Should) | AC-21 | Prototype: hidden from receptionists | NOT RUN |
| US-32 | Closures and absences reach the WhatsApp door | M6 | AC-06, AC-13 | Prototype: simulator uses the same rules | NOT RUN |

## 2. Acceptance criteria (PRD §15.1)
| Req | Summary | Milestone | Result |
|---|---|---|---|
| AC-01 | Invalid bookings refused with the exact error, 0 rows saved | M3 | NOT RUN |
| AC-02 | 10 parallel desk requests × 50 runs → exactly 1 success | M3 | NOT RUN (two-window DB check reported only) |
| AC-03 | Every §6 permission row; other org → 404 | M2 (sign-in/branches) → M3–M5 (each screen's endpoints) | NOT RUN |
| AC-04 | Invalid transitions refused; every valid one writes history | M4 | NOT RUN |
| AC-05 | Failed reschedule leaves the original unchanged | M4 | NOT RUN |
| AC-06 | Closure/absence changes 0 rows; affected bookings listed under Needs action | M4 | NOT RUN |
| AC-07 | Weekly summary equals the hand-calculated table | M5 | NOT RUN (prototype numbers match, AI check) |
| AC-08 | Slot search shows no other customer's data | M5 | NOT RUN |
| AC-09 | Same phone twice in one org → `DUPLICATE_PHONE`; other org accepted | M4 | NOT RUN |
| AC-10 | "revenue" nowhere in UI, API or columns | Every milestone (script) | NOT RUN (prototype: none found, AI grep) |
| AC-11 | Seed is fictional only | M2 (SEED-1, SEED-2) | NOT RUN |
| AC-12 | No delete endpoints | M3–M5 (route review) | NOT RUN |
| AC-13 | Same rules on the WhatsApp door | M6 | NOT RUN |
| AC-14 | Mixed-door concurrency | M6 | NOT RUN |
| AC-15 | Customer isolation | M6 | NOT RUN |
| AC-16 | New WhatsApp number → exactly one customer | M6 | NOT RUN |
| AC-17 | Suggestions follow §9.5 | M5 (desk) + M6 (WhatsApp) | NOT RUN |
| AC-18 | One feedback request per completed visit; one rating | M7 (Should) | NOT RUN |
| AC-19 | Photo needs consent; withdrawal hides photos | M7 (Should) | NOT RUN |
| **AC-20** | **No real message leaves the machine** | M6 | ⚠ **Conflicts with D10-R2** (real WhatsApp to team numbers). Listed in F10 for Razeen; AC-20 must be reworded if he approves |
| AC-21 | Ratings visibility | M7 (Should) | NOT RUN |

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
| REQ-DEC-R1 | Branch managers run their own branch; limits for shared staff and timezone | R-1, audit S4/S5 | M2 (access) + M3/M4 (endpoints) | Prototype: BM sees own-branch staff, services read-only | NOT RUN · needs Razeen (F10) |
| REQ-DEC-S1 | Five demo branches (East, West) | S-1 | M2 (SEED-1) | Prototype seed | NOT RUN · needs Razeen (F10) |
| REQ-DEC-D10R2 | WhatsApp via Meta's test number, team numbers only, signed and de-duplicated webhook | D10-R2, audit S1–S3 | M6 | Meta test app set up by the developer; not connected | NOT RUN · needs Razeen (F10) |
| REQ-DEC-DB1 | PostgreSQL 19 locally; Neon on the nearest version | DB-1 | M2, M6 | Installed (developer evidence) | Install PASS (developer) |
| REQ-UI-PHONE | Phone box: fixed +91, automatic spacing, test numbers only | M1-2 | M1 → reused in M3/M4 | Prototype | Developer said "it is good" (no test output) |
| REQ-UI-TIME | 12 h / 24 h switch; pickers show both | M1-3 | M1 → reused in M3+ | Prototype | NOT RUN (developer) |
