# Milestone 5 — Tests (weekly summary, desk slot search, stylist phone page)

Columns per protocol §16. Statuses: NOT RUN · PASS · FAIL · BLOCKED. **PASS needs saved output that says who ran it.**

**State on 2026-11-23: every test below is NOT RUN.** *Test name* quotes the `test("…")` title exactly.

> **Update 2026-11-23 (evening):** the developer ran all 68 automated tests on Neon and every one passed: `../evidence-merged-main-npm-test-developer-run-2026-11-23.txt` (also an AI run: `../evidence-merged-main-npm-test-ai-run-2026-11-23-after-F1-F4.txt`). Rows that name an automated test below can be set to PASS (AI run + developer run) by matching the test name in that file; the row statuses are **not yet updated** (QA task), and the manual rows are still NOT RUN.

**Reading the summary numbers:** PRD §30.8 is calculated at "now" = Mon 30 Nov 09:00, when A16 (Sun 29 Nov 17:00, Central) is still *booked*. The automated test runs after M4-A1 has marked A16 *completed*, so it expects Central **still booked 0, completed 7** instead of 1 and 6. On a **fresh seed** the screen must show the PRD's numbers exactly (M5-M1).

## A. Automated — `salon-app/tests/03-booking.test.js` and `02-auth-access.test.js`
| Test ID | Req ID | Description | Preconditions | Steps | Expected | Actual | Status | Evidence | Notes |
|---|---|---|---|---|---|---|---|---|---|
| M5-A1 | AC-07, US-21 | Test name: `AC-07: weekly summary from the database equals PRD §30.8` | Earlier tests in the file have run (A16 completed) | O1 reads `/api/summary/weekly?week_start=2026-11-23`; R-Central reads the same | Central `[0,7,2,1,2,1,3,16,13,3,4200]`, North `[0,3,0,0,0,1,0,4,2,2,1200]`, South `[0,1,0,0,0,0,0,1,1,0,400]` (still booked, completed, late, not late, salon, no-show, rescheduled, total, desk, WhatsApp, booked value); R-Central `403` | — | NOT RUN | — | East and West rows (S-1) are not checked by the test |
| M5-A2 | AC-10, US-21 | Test name: `AC-10: 'revenue' appears in no API field` | O1 | Read bootstrap + summary | No "revenue" | — | NOT RUN | — | Same test as M3-A6 |
| M5-A3 | PRD §13, §24.9, US-20 | Test name (`02-auth-access.test.js`): `Stylists never receive phone numbers or prices (PRD §13, §24.9)` | Fresh seed | ST1 reads `/api/bootstrap` | No customer phone, no price | — | NOT RUN | — | |

## B. Not covered by an automated test (gaps)
| Gap | Req ID | Note |
|---|---|---|
| Desk slot search has **no server endpoint**; the free-slot list is computed in the browser (`lib/rules.js` `findSlots`) from bootstrap data for the user's own branches | AC-08, AC-17 (desk), US-19 | Booking still goes through the server rules, so a wrong suggestion is refused, not saved. No unit or API test of the list order (§9.5) exists |
| Summary rows for East and West | REQ-DEC-S1 | Not in PRD §30.8; expected values below are hand-counted from the seed by the QA session (not run) |
| Summary for a branch manager (own branch only) | AC-03 | No test |
| Stylist page at 375 px | NFR-07, US-20 | Manual only (M5-M5) |

## C. Manual — screens on the real app (developer, this evening)
| Test ID | Req ID | Description | Preconditions | Steps | Expected | Actual | Status | Evidence | Notes |
|---|---|---|---|---|---|---|---|---|---|
| M5-M1 | AC-07, US-21 | Summary vs PRD §30.8 | **Fresh seed** (before any checklist step changes bookings); O1 | Open Summary, week 23–29 Nov 2026 | North 0/3/0/0/0/1/0/4, desk 2 / WhatsApp 2, ₹1,200 · Central 1/6/2/1/2/1/3/16, 13 / 3, ₹4,200 · South 0/1/0/0/0/0/0/1, 1 / 0, ₹400. East (hand-counted from the seed): completed 2 (E01, E02), total 2, desk 1 / WhatsApp 1, ₹2,200 (Haircut 400 + Colour 1,800). West: completed 1 (W01), total 1, desk 1 / 0, ₹400 | — | NOT RUN | — | Checklist 5.1. East/West values are the QA session's hand count, not from the PRD |
| M5-M2 | AC-10 | "Booked value (not collected)" wording | M5-M1 | Read the page; search it (Ctrl+F) for "revenue" | Label reads "Booked value (not collected)"; "revenue" not found | — | NOT RUN | — | Checklist 5.2 |
| M5-M3 | AC-08, US-19 | Desk free-slot list | R-Central, booking form, Haircut | Open the free-slot list for Central | Only times, stylist labels, branch; no customer names or phones of other bookings | — | NOT RUN | — | Checklist 2.4 |
| M5-M4 | AC-03 | Receptionist has no summary | R-Central | Look for Summary in the menu; open `/summary` by URL | Not in the menu; access denied | — | NOT RUN | — | Checklist 5.3 |
| M5-M5 | US-20, PRD §13 | Stylist phone page | ST2 signed in; browser at 375 px | Open My schedule; look at every booking | Own bookings at North and Central only; customer first names; **no phone numbers, no prices** | — | NOT RUN | — | Checklist 8. Branch phone (business number, C-PHONE) may appear — record whether it does |
