# Milestone 3 — Tests (booking engine, branch day view)

Columns per protocol §16. Statuses: NOT RUN · PASS · FAIL · BLOCKED. **PASS needs saved output that says who ran it.**

**State on 2026-11-23: every test below is NOT RUN.** The automated tests exist as code; none has been run against a database. The coordinator (and then the developer) fills in *Actual*, *Status* and *Evidence*.

> **Update 2026-11-23 (evening):** the developer ran all 68 automated tests on Neon and every one passed: `../evidence-merged-main-npm-test-developer-run-2026-11-23.txt` (also an AI run: `../evidence-merged-main-npm-test-ai-run-2026-11-23-after-F1-F4.txt`). Rows that name an automated test below can be set to PASS (AI run + developer run) by matching the test name in that file; the row statuses are **not yet updated** (QA task), and the manual rows are still NOT RUN.

**How the automated tests run:** from `salon-app/`, `npm test` (node:test + supertest) against the session's own test database (`salon_test_<name>`, change CH-011). Every file starts from a fresh seed (`freshDb`) and the demo clock **Sunday 29 Nov 2026, 18:00 IST** (`tests/helpers.js`). The **Test name** column quotes the `test("…")` title exactly, so a result line in the output can be matched to the row.

## A. Automated — `salon-app/tests/03-booking.test.js`
| Test ID | Req ID | Description | Preconditions | Steps | Expected | Actual | Status | Evidence | Notes |
|---|---|---|---|---|---|---|---|---|---|
| M3-A1 | AC-01, US-04, US-05, US-08, NFR-06 | Test name: `AC-01: each rule refuses with its exact name and saves nothing` | Fresh seed; O1 signed in; ST1 absence on 2026-12-04 inserted by the test | Book six invalid cases (past start 29 Nov 17:45; 11:10 off-grid; Central 1 Dec closure; South 19:30 colour past closing; ST1 absent 4 Dec; ST2 at Central on a Wednesday) | Errors in order: `START_IN_PAST`, `VALIDATION_FAILED`, `BRANCH_CLOSED`, `OUTSIDE_BRANCH_HOURS`, `STAFF_ABSENT`, `STAFF_NOT_ON_SHIFT_AT_BRANCH`; appointment count unchanged | — | NOT RUN | — | Grid check is `VALIDATION_FAILED` (decision R8 puts it inside the rules after check 2) |
| M3-A2 | US-04, US-06 | Test name: `Booking works, ends exactly at closing are fine, and a clash is refused` | M3-A1 | R-Central books ST1 Central 2 Dec 11:00; then Ravi at 11:30 with ST1; O1 books South colour 19:00 (ends 21:00 = closing) | `201`; then `409 STAFF_CONFLICT`; then `201` | — | NOT RUN | — | |
| M3-A3 | OQ-19, US-06 | Test name: `OQ-19: one customer cannot be in two chairs (CUSTOMER_CONFLICT)` | M3-A2 (Asha with ST1 11:00–11:45) | Book Asha with ST2 at North 11:15 the same day | `CUSTOMER_CONFLICT` | — | NOT RUN | — | |
| M3-A4 | AC-02, US-07, NFR-02 | Test name: `AC-02: 10 parallel requests for one slot -> exactly 1 success` | BM-Central signed in | 10 requests at once for ST1 Central 3 Dec 15:00 (customers C1–C3 rotating) | Exactly one `201`; overlap query returns 0 | — | NOT RUN | — | **Gap:** PRD AC-02 says 10 parallel × **50 runs**; the test does 1 run. Ask Backend to loop it, or record the gap in `issues.md` (Q-3) |
| M3-A5 | AC-03, US-14, US-15, PRD §6, D3 | Test name: `Stylists and other branches cannot book (403); other salon gets 404` | — | ST1 books; BM-North books at Central; X-Owner books at Central | `403`, `403`, `404` | — | NOT RUN | — | |
| M3-A6 | AC-10 | Test name: `AC-10: 'revenue' appears in no API field` | O1 signed in | Read `/api/bootstrap` and the weekly summary; search for "revenue" | Not found | — | NOT RUN | — | Also listed in M5 (summary part) |

## B. Automated — earlier files that this milestone relies on
| Test ID | Req ID | Description | Preconditions | Steps | Expected | Actual | Status | Evidence | Notes |
|---|---|---|---|---|---|---|---|---|---|
| M3-A7 | US-06, NFR-02 | `01-database.test.js`: `DB-T1: one stylist, overlapping times -> 23P01 no_stylist_overlap`, `DB-T2: back-to-back is allowed`, `DB-T8: the buffer blocks the stylist, not the customer`, `DB-T5 (automated): two connections book the same stylist time; exactly one wins` | Fresh seed | Run file | Each test passes | — | NOT RUN | — | The database is the final guarantee behind M3-A2/A4. Earlier `psql` runs by the developer (DB-T1–T9) are in Milestone 2 and are a different run |
| M3-A8 | AC-03, US-14, US-16 | `02-auth-access.test.js`: `AUTH-4: branch list per role (deny by default)`, `AUTH-5: another salon's branch -> 404 (not found)`, `AUTH-6: same salon, not my branch -> 403, and the refusal is logged` | Fresh seed | Run file | Each test passes | — | NOT RUN | — | Covers R-Empty (no branches) in AUTH-4 if Backend kept that row — check the output |
| M3-A9 | NFR-01, US-27 | `02-auth-access.test.js`: `Other salon sees none of Demo Salon's data` | Fresh seed | Run file | Passes | — | NOT RUN | — | Covers `/api/bootstrap` for X-Owner |
| M3-A10 | PRD §13, §24.9 | `02-auth-access.test.js`: `Stylists never receive phone numbers or prices (PRD §13, §24.9)` | Fresh seed | Run file | Passes | — | NOT RUN | — | Bootstrap for stylists (also M5 stylist page) |
| M3-A11 | — | Security session's `tests/04-security*` | Security branch merged | Run file | All pass | — | NOT RUN | — | Owned by the Security session; listed here so the full run is not forgotten |

## C. Manual — screens on the real app (developer, this evening)
Steps match `salon-app/tests/manual/evening-demo-checklist.md`; the checklist step numbers are in *Notes*.

| Test ID | Req ID | Description | Preconditions | Steps | Expected | Actual | Status | Evidence | Notes |
|---|---|---|---|---|---|---|---|---|---|
| M3-M1 | US-02, AC-03 | Sign in per role | Server + client running on `salon_dev`, fresh seed | Sign in as O1, BM-Central, R-Central, ST1, then sign out | Each lands on its own home; menu matches the role; stylist lands on the phone page | — | NOT RUN | — | Checklist 1.1–1.4 |
| M3-M2 | AC-03, US-14 | R-Empty and X-Owner | as M3-M1 | Sign in as R-Empty; then as X-Owner | R-Empty: "no branch" message, no data; X-Owner: only X-Main, no Demo names | — | NOT RUN | — | Checklist 1.5–1.6 |
| M3-M3 | US-04, US-22 | Book from the day view | R-Central signed in | Central, Wed 2 Dec; book Haircut ST1 11:00 for Asha | Booking appears at 11:00 in ST1's column, marked Desk; survives a page refresh (it is in the database) | — | NOT RUN | — | Checklist 2.1 |
| M3-M4 | US-06 | Clash refused on screen | M3-M3 | Book ST1 11:30 for Ravi | Plain-language "stylist is busy" message; nothing new on the day view | — | NOT RUN | — | Checklist 2.2 |
| M3-M5 | US-05, AC-01 | Closed day refused on screen | R-Central | Try Central, Tue 1 Dec | "Branch closed" message (Diwali test label) | — | NOT RUN | — | Checklist 2.3 |
| M3-M6 | REQ-UI-PHONE | Phone input | New-customer form | Type `9000000020`, then a non-test number | Shown as `+91 90000 00020`; non-test number refused | — | NOT RUN | — | Checklist 6 |
| M3-M7 | REQ-UI-TIME | 12 h / 24 h | Any screen with times | Switch the setting | Every time on day view, form and summary changes format; booking saved at the same time | — | NOT RUN | — | Checklist 7 |
| M3-M8 | NFR-07 | Day view at 375 px | Browser dev tools | Open the day view at phone width | Usable, no horizontal page scroll | — | NOT RUN | — | |
