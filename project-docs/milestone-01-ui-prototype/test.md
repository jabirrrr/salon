# Milestone 1 — Tests (UI prototype)

Columns per protocol §16. Statuses: NOT RUN · PASS · FAIL · BLOCKED. **PASS needs saved output that says who ran it.**

## A. Automatic: `npm run check` (31 checks)
Script: `salon-app/client/scripts/check-prototype.mjs`. Evidence for every PASS below: **AI run, 2026-11-21**, `evidence-ai-check-31-2026-11-21.txt`. The developer ran the first 18-check version on 2026-11-20 (18/18, full output in `validation-report.md`). The developer has **not** re-run the 31-check version.

| Test ID | Req ID | Description | Preconditions | Steps | Expected | Actual | Status | Evidence | Notes |
|---|---|---|---|---|---|---|---|---|---|
| A-01–03 | AC-07, US-21 | Weekly summary North / Central / South equals PRD §30.8 | Seed loaded in memory | `npm run check` | Same counts, sources and booked value | As expected | PASS (AI) | AI evidence file | Developer 18/18 run also covered these |
| A-04 | AC-07 | Central rating 4.5 from 2 | same | same | 4.5 / 2 | As expected | PASS (AI) | same | |
| A-05 | AC-06, US-12 | Needs action lists exactly B01 and B02 | same | same | B01, B02 | As expected | PASS (AI) | same | |
| A-06–15 | AC-01, US-05/06/08, §9.2 | Booking-rule examples: 403 other branch; closed; ends at closing; outside hours; past; not on shift; bridal on WhatsApp; WhatsApp notice; overlap; back-to-back | same | same | Each named result | As expected | PASS (AI) | same | Rules are a browser copy; the real rules are server-side (M3) |
| A-16–19 | REQ-DEC-S1, REQ-DEC-R1 | 5 branches; BM-East books East not Central; East closed Sunday; East/West rows don't clash | same | same | As named | As expected | PASS (AI) | same | |
| A-20–28 | Audit K2, U1–U4 | New ids never clash; Completed only after the end; no WhatsApp cancel; simulator log per salon; §9.5 suggestions (≤5, ≤2 per stylist, back-to-back, preferred-full ordering, all pass the rules) | same | same | As named | As expected | PASS (AI) | same | Added 2026-11-21 |
| A-29 | AC-08, NFR-01 | Slot search never returns Other Salon's branch | same | same | No `xmain` | As expected | PASS (AI) | same | |
| A-30 | AC-11 | Every phone in the fake range | same | same | All `+919000000xxx` | As expected | PASS (AI) | same | |
| A-32 | C-PHONE | Every branch has its own fake phone number, not used by any customer | same | same | As named | As expected | PASS (AI) | `evidence-ai-check-32-2026-11-23.txt` | Added 2026-11-23 |
| A-31 | AC-10 | No "revenue" in the seed | same | same | None | As expected | PASS (AI) | same | Seed only; a whole-repo search is AC-10's real test (later) |

## B. Manual walk-through (browser)
**The developer has not run these.** On 2026-11-20 the AI assistant clicked through similar steps while building, but saved no output, so that counts only as a note.

| Test ID | Req ID | Description | Preconditions | Steps | Expected | Actual | Status | Evidence | Notes |
|---|---|---|---|---|---|---|---|---|---|
| T1 | US-22 | Day view loads | `npm run dev` | Sign in as O1 | Central, Sun 29 Nov; ST1, ST2 columns; Karthik 10:00, Asha 12:00, Ravi 17:00 | — | NOT RUN | — | |
| T2 | US-11 | Mark completed after the end | T1 | Open Ravi 17:00 (ends 17:45) → Completed | State changes, toast, history line | — | NOT RUN | — | Clock is 18:00 |
| T3 | US-04 | Book | T1 | New booking → Asha → first free time → Book | Booking appears; toast | — | NOT RUN | — | |
| T4 | US-06 | Clash refused | T3 | New booking → Ravi, ST1, 18:15 | Red `STAFF_CONFLICT`, nothing saved | — | NOT RUN | — | |
| T5 | US-12 | Needs action | sign in as O1 | Open Needs action | Karthik and Ravi, Tue 1 Dec, "Branch closed: Diwali (test label)" | — | NOT RUN | — | |
| T6 | US-10 | Move needs a reason | T5 | Move Karthik without "Who asked?", then with "Customer" | `VALIDATION_FAILED`; then a new booking "Replaces B01"; list drops to 1 | — | NOT RUN | — | |
| T7 | US-21 | Weekly summary | O1 | Week 23–29 Nov | Same numbers as PRD §30.8 | — | NOT RUN | — | |
| T8 | US-24, US-25 | WhatsApp booking | O1 or a BM | Simulator as Karthik: Hi → Book an appointment → Haircut → Northtown | North has nothing within 2 hours on Sunday, so the nearest branches come first ("Northtown has no free time in the next 2 hours"); at most 2 per stylist; bridal not offered; tapping a time books it | — | NOT RUN | — | Updated for audit U4 |
| T9 | US-20 | Stylist page | 375 px | Sign in as ST2 | Own week, North + Central, no phone numbers, rating 5.0 from 2 | — | NOT RUN | — | |
| T10 | US-14 | No branch | — | Sign in as R-Empty | "You don't have access to any branch yet" (403) | — | NOT RUN | — | |
| T11 | AC-03, NFR-01 | Other salon | — | Sign in as X-Owner | Only X-Main and X-C1 | — | NOT RUN | — | |
| T12 | NFR-07 | Phone layout | 375 px | Day view | Stylist chips + agenda list; bottom bar with "More" | — | NOT RUN | — | |
| T13 | REQ-UI-PHONE | Phone box | O1 → Customers | Add customer; paste `+91 90000-00012`; try a non-test number; "Use a test number" | Formats to `90000 00012`; warning for non-test; button fills `90000 00004` (or next free) | — | NOT RUN | — | Developer said "it is good" (no output) |
| T14 | REQ-UI-TIME | 12 h / 24 h | any | Switch 12 h, open New booking | Times like 1:15 PM everywhere; picker shows both formats; past times greyed out | — | NOT RUN | — | |
| T15 | Audit U2 | No WhatsApp cancel | simulator | Hi → Change or cancel | "To change or cancel, please call or visit …"; nothing cancelled | — | NOT RUN | — | |

## C. Forecast scenarios (for when these screens use the real API in M3+)
Page refresh in the middle of a booking; double click on Book; slow network; a booking made by someone else appearing while the form is open; 375 px on every page; keyboard-only use of the day view (today mouse-only, issue I14).
