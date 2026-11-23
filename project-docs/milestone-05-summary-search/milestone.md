# Milestone 5 — Weekly summary, desk slot search, stylist phone page

| Field | Value |
|---|---|
| Planned | 2026-11-23 (folder created by the QA & docs session) |
| Asked by | Developer (decision SCH-1: today's MVP includes the weekly summary and the desk slot search) |
| Matches | PRD §17 **Day 8** (Tier C, partly) · §14 weekly summary, §30.8 hand-calculated table (AC-07), §9.5 slot search (desk side only), §13 / §24.9 stylist privacy · `../implementation.md` §6 row M5 |
| Code | Server: `src/routes/data.js` (`GET /api/summary/weekly`, `/api/bootstrap` for stylists). Screens: `client/src/pages/Summary.jsx`, `lib/summary.js`, `components/BookingModal.jsx` (free-slot list from `lib/rules.js` `findSlots`), `pages/stylist/MySchedule.jsx` |
| Depends on | Milestones 3 and 4 |
| Status | **🟡 Code drafted, NOTHING RUN.** All tests NOT RUN |

## Objective
The owner sees an honest weekly summary that matches PRD §30.8 cell for cell and never says "revenue". The front desk sees free slots for a service without seeing other customers' details. A stylist sees their own week on a phone, with no phone numbers and no prices.

## Scope (in)
1. `GET /api/summary/weekly?week_start=…` (owner and branch managers; receptionists `403`), with "Booked value (not collected)".
2. Desk free-slot list in the booking form (within the user's own branches).
3. Stylist phone page from `/api/bootstrap` (stylist view strips phones, prices and other staff emails).

## Scope (out — SCH-1 and PRD descoping order)
WhatsApp suggestions (§9.5 for the WhatsApp door, AC-17 WhatsApp side); "tomorrow" suggestions and area matching (descoping item 3); stylist note editing (descoping item 4); ratings and feedback (Should, AC-18, AC-21); slot tokens (§9.5 rule 8 — only needed for booking outside one's own branches).

## Exit criteria (PRD Checkpoint 2, reduced to today's scope)
| # | Criterion | Test(s) |
|---|---|---|
| 1 | AC-07: summary equals §30.8 | M5-A1, M5-M1 |
| 2 | AC-10: no "revenue" anywhere | M5-A2, M5-M2 |
| 3 | AC-08: slot list shows free/busy only | M5-M3 (manual only — see `issues.md` Q-2) |
| 4 | Stylist page: no phones, no prices | M5-A3, M5-M5 |
| 5 | Developer's own run saved | validation report |
