# Milestone 4 — Tests (states, history, Needs action, customers)

Columns per protocol §16. Statuses: NOT RUN · PASS · FAIL · BLOCKED. **PASS needs saved output that says who ran it.**

**State on 2026-11-23: every test below is NOT RUN.** Demo clock in the tests: **Sunday 29 Nov 2026, 18:00 IST**. Tests in `03-booking.test.js` run in file order on one seed, so a later test can see an earlier test's bookings (noted where it matters). *Test name* quotes the `test("…")` title exactly.

> **Update 2026-11-23 (evening):** the developer ran all 68 automated tests on Neon and every one passed: `../evidence-merged-main-npm-test-developer-run-2026-11-23.txt` (also an AI run: `../evidence-merged-main-npm-test-ai-run-2026-11-23-after-F1-F4.txt`). Rows that name an automated test below can be set to PASS (AI run + developer run) by matching the test name in that file; the row statuses are **not yet updated** (QA task), and the manual rows are still NOT RUN.

## A. Automated — `salon-app/tests/03-booking.test.js`
| Test ID | Req ID | Description | Preconditions | Steps | Expected | Actual | Status | Evidence | Notes |
|---|---|---|---|---|---|---|---|---|---|
| M4-A1 | AC-04, US-09, US-11, NFR-04 | Test name: `AC-04: cancel (late flag), no-show and complete follow the state rules and write history` | O1 signed in | Book South Mon 30 Nov 11:00 and cancel (customer); cancel again; read history; complete A16 (Sun 17:00–17:45); book 2 Dec 14:00 and try no-show, complete, then cancel (salon) | First cancel `200`, `is_late: true` (17 h before); second cancel `INVALID_STATE_TRANSITION`; history `booked → cancelled`; A16 `completed`; future booking `TOO_EARLY_FOR_NO_SHOW`, `TOO_EARLY_TO_COMPLETE`; salon cancel `is_late: false` | — | NOT RUN | — | Changes A16 to completed → M5-A1 expects Central still booked 0 / completed 7 |
| M4-A2 | AC-05, US-10 | Test name: `AC-05: reschedule is all-or-nothing; a failed move leaves the original unchanged` | O1 | Book 5 Dec 12:00; move to 12:15; move the new one to 1 Dec (closed); move to ST4 (East only); move A15 (completed) | `201` with `rescheduled_from_id`; `BRANCH_CLOSED` and row byte-for-byte unchanged; `STAFF_NOT_ASSIGNED_TO_BRANCH`; `INVALID_STATE_TRANSITION` | — | NOT RUN | — | |
| M4-A3 | AC-09, US-17, AC-11 | Test name: `AC-09: one customer per phone in a salon (DUPLICATE_PHONE); fake numbers only` | R-Central | Add "Someone" with Karthik's number; add Meena `+91 90000-00020`; add `98765 43210` | `DUPLICATE_PHONE` naming C3; `201`; `VALIDATION_FAILED` | — | NOT RUN | — | "Other salon accepts the same number" (AC-09 second half) is covered only by the seed (X-C1 shares Asha's number) — no API test |
| M4-A4 | AC-06, US-12, REQ-DEC-R1 | Test name: `AC-06 + R-1: a branch manager adds a closure at their own branch only; affected bookings are counted, none changed` | BM-Central | Add closure Central 2 Dec; count booked rows; try a closure at North | `201`, `affected_bookings ≥ 1`; booked count unchanged; North `403` | — | NOT RUN | — | Screen side (Needs action list) is M4-M5 |
| M4-A5 | AC-06, US-13, R-1a | Test name: `R-1a: a branch manager can record an absence for a shared stylist; other branches' bookings are reported` | O1 books ST2 Central Fri 4 Dec 12:00 | BM-North records ST2 absent 4 Dec | `201`; `affected_bookings` includes Central with n ≥ 1 | — | NOT RUN | — | The **warning before saving** is a screen step (M4-M6) |

## B. Automated — earlier files
| Test ID | Req ID | Description | Preconditions | Steps | Expected | Actual | Status | Evidence | Notes |
|---|---|---|---|---|---|---|---|---|---|
| M4-A6 | US-09 | `01-database.test.js`: `DB-T4: a cancelled booking frees the time` | Fresh seed | Run file | Passes | — | NOT RUN | — | |
| M4-A7 | US-17, OQ-19 | `01-database.test.js`: `DB-T6: one customer in two chairs -> 23P01 no_customer_overlap` | Fresh seed | Run file | Passes | — | NOT RUN | — | |
| M4-A8 | AUTH, US-02 | `02-auth-access.test.js`: `AUTH-14: removed access works at once (no new sign-in needed)` | Fresh seed | Run file | Passes | — | NOT RUN | — | Closest test to staff deactivation; no deactivation screen today |

## C. Not covered by an automated test (gaps to know about)
| Gap | Req ID | Why it matters | Covered manually by |
|---|---|---|---|
| Needs action **list** contents (which bookings, the WhatsApp mark) | AC-06 | AC-06 says the bookings are *listed*, not only counted | M4-M5 |
| Withdrawing a closure or absence (`/closures/:id/withdraw`, `/absences/:id/withdraw`) | US-12, US-13 | Endpoints exist; no test | — (ask Backend) |
| AC-12 "no delete endpoints" | AC-12 | Route review; no test file | M4-M9 (route list review) |
| History shown on screen | US-09 | API tested in M4-A1 only | M4-M3 |

## D. Manual — screens on the real app (developer, this evening)
| Test ID | Req ID | Description | Preconditions | Steps | Expected | Actual | Status | Evidence | Notes |
|---|---|---|---|---|---|---|---|---|---|
| M4-M1 | AC-04, US-09 | Cancel, late | Fresh seed; O1 | Book South Mon 30 Nov 11:00; cancel as customer | Shown as cancelled **late**; still visible (not deleted) | — | NOT RUN | — | Checklist 3.1 |
| M4-M2 | AC-04, US-09 | Cancel, not late | O1 | Book South Thu 3 Dec 12:00 (more than 24 h ahead); cancel as customer | Cancelled **not late** | — | NOT RUN | — | Checklist 3.2 |
| M4-M3 | AC-05, US-10 | Move | O1 | Move a booking 15 minutes later | Old one "rescheduled", new one linked; history shows both | — | NOT RUN | — | Checklist 3.3 |
| M4-M4 | AC-04, US-11 | No-show / complete timing | Demo clock Sun 29 Nov 18:00 | Try complete on a future booking; complete A16 (17:00–17:45) | Future: refused with "too early"; A16 completed | — | NOT RUN | — | Checklist 3.4–3.5 |
| M4-M5 | AC-06, US-12 | Closure → Needs action | BM-Central | Add a closure on Central Wed 2 Dec | Bookings that day stay booked and appear under Needs action, with source shown | — | NOT RUN | — | Checklist 4.1 |
| M4-M6 | AC-06, R-1a | Absence warning, shared stylist | BM-North; a Central booking for ST2 on Fri 4 Dec | Record ST2 absent 4 Dec | **Before saving**: warning names Central and the number of bookings; after saving, the booking is in Central's Needs action | — | NOT RUN | — | Checklist 4.2 |
| M4-M7 | AC-09 | Duplicate phone on screen | R-Central | Add a customer with `90000 00003` | Message names the existing customer (Karthik) | — | NOT RUN | — | Checklist 6.3 |
| M4-M8 | AC-03 | Closure at another branch | BM-North | Try to add a closure for Central | Not offered, or refused | — | NOT RUN | — | Checklist 4.3 |
| M4-M9 | AC-12 | No delete endpoints | — | Read the route list in `src/routes/*.js` | No `DELETE` routes; changes are state changes | — | NOT RUN | — | Code review, not a run |
