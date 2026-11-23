# Milestone 3 — Booking engine and branch day view

| Field | Value |
|---|---|
| Planned | 2026-11-23 (folder created by the QA & docs session) |
| Asked by | Developer: Razeen wants the MVP finished today (decisions G-1 "build now" and SCH-1) |
| Matches | PRD §17 **Day 6** (Tier A) · PRD §9.2 booking rules, §10 concurrency · Day 4 API contracts (create booking) · `../implementation.md` §6 row M3 |
| Code | Server: `salon-app/src/routes/data.js`, `src/services/booking.js`, `src/services/context.js` (Backend session). Screens: `salon-app/client/src/pages/DayView.jsx`, `components/BookingModal.jsx`, `components/PhoneInput.jsx`, `store.jsx` (Frontend session) |
| Depends on | Milestone 2 (database, seed, sign-in, branch access) — being finished today in the same parallel run |
| Status | **🟡 Code drafted, NOTHING RUN.** No test in this folder has been run against a database yet. The coordinator fills in results after merging |

## Objective
A front-desk user signs in, sees their branch's day, books an appointment, and the server refuses every booking that breaks a §9.2 rule — with the exact error name and nothing saved. Two people booking the same slot at the same moment: exactly one wins.

## Scope (in)
1. `POST /api/appointments` running the §9.2 rules in order (past start, 15-minute grid, branch closed, branch hours, stylist absent, stylist not on shift at that branch, stylist clash, customer clash).
2. `GET /api/bootstrap` — one call that returns the data the screens already use, in the prototype's shape (change **CH-010**, instead of the per-screen endpoints in the Day 4 API contracts).
3. Branch day view and booking form switched from the prototype's fake data to the API.
4. Role limits on booking: stylists and other branches' staff get `403`; another salon gets `404` (PRD §6, D3).
5. Phone input (+91, spacing, test numbers only — M1-2) and the 12 h / 24 h switch (M1-3) kept in the real screens.

## Scope (out — decision SCH-1)
WhatsApp door, online deploy, Should items, staff/service editing screens, setup screens that change hours or shifts.

## Exit criteria
| # | Criterion | Test(s) in `test.md` |
|---|---|---|
| 1 | AC-01: every rule refuses with its exact name; 0 rows saved | M3-A1 |
| 2 | Valid booking saved; ending exactly at closing allowed; clash refused `STAFF_CONFLICT` | M3-A2 |
| 3 | AC-02: 10 parallel requests → exactly 1 success, 0 overlaps (PRD asks × 50 runs — see note in `test.md`) | M3-A4 |
| 4 | Access: stylist / other branch `403`, other salon `404`; R-Empty sees no branch | M3-A5, M3-A8, M3-M1, M3-M2 |
| 5 | Booking visible on the day view after saving (screen) | M3-M3 |
| 6 | Developer's own run of `npm test` saved with date and name (internship brief) | validation report |

## Owners today
| Part | Session |
|---|---|
| Server, tests `01`–`03` | Backend |
| Screens on the API | Frontend |
| Middleware, `04-security` tests | Security |
| This folder, traceability, manual checklist | QA & docs |
| Merge, final run | Coordinator, then the developer |
