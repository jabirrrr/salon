# Milestone 6 — Tests (stylist completes own booking, stylist breaks)

Columns per protocol §16. Statuses: NOT RUN · PASS · FAIL · BLOCKED. **PASS needs saved output that says who ran it.**

**State on 2026-11-23: every test below is NOT RUN.** These are **planned** tests written by the QA & docs session from decisions STY-1 and BRK-1, while the Backend session writes the code. The automated test **names are not known yet**: when Backend's tests are merged, put each `test("…")` title in *Notes* so the output can be matched to the row. Exact error names other than `STAFF_ON_BREAK` are Backend's choice — record what they are.

Demo clock: **Sunday 29 Nov 2026, 18:00 IST.** Seed facts used below: A16 = Central, Sun 29 Nov 17:00–17:45, ST2, Ravi, *booked*; ST1 works at Central Tue–Sun 10:00–19:00.

## A. Automated (planned) — Backend's test file
### Stylist completes own booking (STY-1)
| Test ID | Req ID | Description | Preconditions | Steps | Expected | Actual | Status | Evidence | Notes |
|---|---|---|---|---|---|---|---|---|---|
| M6-A1 | REQ-DEC-STY1 | Own booking, after start → completed | Fresh seed; ST2 signed in | `POST /api/appointments/A16/complete` | `200`, status `completed`; history row by ST2 | — | NOT RUN | — | |
| M6-A2 | REQ-DEC-STY1 | Own booking, before start → refused | ST1 has a booking on Wed 2 Dec | ST1 completes it | Refused (too early); nothing changed | — | NOT RUN | — | |
| M6-A3 | REQ-DEC-STY1, AC-03 | Someone else's booking → refused | ST1 signed in | ST1 completes A16 (ST2's) | `403`; nothing changed; refusal logged | — | NOT RUN | — | |
| M6-A4 | REQ-DEC-STY1, US-15 | Cancel, no-show, move still desk-only | ST2 signed in | ST2 cancels / no-shows / reschedules A16 | `403` for each | — | NOT RUN | — | Security's IDOR-2 ("even their own") must be changed to allow only Complete — Security owns `04-security` |
| M6-A5 | AC-04 | Desk rule unchanged | R-Central; a Central booking that has started but not ended | Desk completes it | Refused (`TOO_EARLY_TO_COMPLETE`) | — | NOT RUN | — | STY-1: "the desk keeps complete only after the scheduled end" |

### Breaks (BRK-1)
| Test ID | Req ID | Description | Preconditions | Steps | Expected | Actual | Status | Evidence | Notes |
|---|---|---|---|---|---|---|---|---|---|
| M6-A6 | REQ-DEC-BRK1 | Valid break saved | ST1 signed in | `POST /api/breaks` Wed 2 Dec 13:00, 30 min | `201`; appears in bootstrap `breaks` | — | NOT RUN | — | |
| M6-A7 | REQ-DEC-BRK1 | Validations | ST1 | Start 13:10 (off grid); 10 min; 135 min; 18:45 for 30 min (past shift end 19:00); a day ST1 has no shift (Mon); a past time | Each refused with a validation error; nothing saved | — | NOT RUN | — | Record the exact error names |
| M6-A8 | REQ-DEC-BRK1, AC-03 | Who may add a break | — | ST1 adds a break for ST2; X-Owner adds one for ST1; (if allowed) BM-Central adds one for ST1 | ST1 for ST2 `403`; X-Owner `404`; BM per Backend's rule | — | NOT RUN | — | BRK-1 does not say whether desk roles may add breaks — confirm (issues Q-3) |
| M6-A9 | REQ-DEC-BRK1 | `STAFF_ON_BREAK` | M6-A6 | R-Central books ST1 Wed 2 Dec 13:15 | `STAFF_ON_BREAK`; 0 rows saved | — | NOT RUN | — | |
| M6-A10 | REQ-DEC-BRK1 | Back-to-back edges | M6-A6 (13:00–13:30) | Book ST1 12:15 Haircut (ends 13:00); book ST1 13:30 | Both `201` (break is `[start, end)`) | — | NOT RUN | — | |
| M6-A11 | REQ-DEC-BRK1, AC-06 | Break over an existing booking | ST1 booked Wed 2 Dec 15:00 | ST1 reports a break 15:00–15:30 | Break saved; booking still `booked`; response/Needs action shows it with a break reason | — | NOT RUN | — | |
| M6-A12 | REQ-DEC-BRK1, AC-17 | Slot search skips breaks | M6-A6 | `GET /api/slots` for ST1 Wed 2 Dec | No slot overlapping 13:00–13:30 | — | NOT RUN | — | |
| M6-A13 | REQ-DEC-BRK1, AC-03 | Bootstrap visibility | Breaks for ST1 and ST2 | Read bootstrap as O1, BM-Central, R-Central, ST1, BM-East, X-Owner | Desk of the branch sees the breaks there; ST1 sees own; BM-East none of Central's; X-Owner none; **over-limit flag only for O1 / BM**, not R-Central | — | NOT RUN | — | |
| M6-A14 | REQ-DEC-BRK1 | 90-minute flag, not a block | ST1 | Add breaks Wed 2 Dec totalling 105 min (e.g. 60 + 45) | All saved (`201`); the day is flagged `over_limit` (or Backend's field name) | — | NOT RUN | — | |
| M6-A15 | REQ-DEC-BRK1 | Withdraw frees the time | M6-A6 | Withdraw the break; book ST1 13:15 | Withdraw OK; booking `201` | — | NOT RUN | — | |
| M6-A16 | — | Regression | All earlier tests | `npm test` | Everything that passed before still passes | — | NOT RUN | — | |

## B. Manual — developer, on the real app (checklist §10)
| Test ID | Req ID | Description | Preconditions | Steps | Expected | Actual | Status | Evidence | Notes |
|---|---|---|---|---|---|---|---|---|---|
| M6-M1 | REQ-DEC-STY1 | Note then Mark as completed | Demo clock; fresh seed; **ST2** signed in (ST1 has no started, still-booked booking in the seed; ST2 has A16) | Write a note for Ravi on A16, save, press Mark as completed on A16; check ST1's page has no Complete button on future bookings | Note saved; booking completed; no Complete button on future bookings | — | NOT RUN | — | Checklist 10.1–10.3 |
| M6-M2 | REQ-DEC-BRK1 | Report a break | ST1 | Report 30 min Wed 2 Dec 13:00 | Saved; desk day view (R-Central) shows a Break block 13:00–13:30 in ST1's column | — | NOT RUN | — | Checklist 10.4–10.5 |
| M6-M3 | REQ-DEC-BRK1 | Booking into a break refused | M6-M2 | Desk books ST1 13:15 that day | Refused: "on a break" | — | NOT RUN | — | Checklist 10.6 |
| M6-M4 | REQ-DEC-BRK1 | Over 90 minutes | ST1 | Report more breaks that day totalling over 90 min | Saved; red "over the 90-minute limit" on the stylist page | — | NOT RUN | — | Checklist 10.7 |
| M6-M5 | REQ-DEC-BRK1 | Who sees "Over 90 min" | M6-M4 | Stylists card as O1, BM-Central, R-Central | Shown for O1 and BM-Central; **not** for R-Central | — | NOT RUN | — | Checklist 10.8–10.9 |
| M6-M6 | REQ-DEC-BRK1, AC-06 | Booking inside a break → Needs action | Desk booking for ST1 Wed 2 Dec 15:00 | ST1 reports a break 15:00–15:30 | Booking stays; listed in Needs action with a break reason | — | NOT RUN | — | Checklist 10.10–10.11 |
