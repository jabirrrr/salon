# Milestone 4 — Booking states, history, Needs action, customers

| Field | Value |
|---|---|
| Planned | 2026-11-23 (folder created by the QA & docs session) |
| Asked by | Developer (decisions G-1, SCH-1: finish the MVP today) |
| Matches | PRD §17 **Day 7** (Tier B) and **Checkpoint 1** · PRD §8 state machine, §11 closures and absences, D7 one customer per phone · `../implementation.md` §6 row M4 · decisions R-1, R-1a |
| Code | Server: `salon-app/src/services/booking.js`, `src/routes/data.js` (cancel, no-show, complete, reschedule, history, customers, closures, absences). Screens: `client/src/components/AppointmentPanel.jsx`, `pages/NeedsAction.jsx`, `pages/Customers.jsx`, `pages/Hours.jsx`, `pages/Stylists.jsx` |
| Depends on | Milestone 3 |
| Status | **🟡 Code drafted, NOTHING RUN.** All tests NOT RUN |

## Objective
Every change to a booking follows the state rules and leaves history; nothing is deleted. A closure or absence added after bookings exist changes no booking — the affected bookings appear under **Needs action**. One customer per phone number in a salon.

## Scope (in)
1. Cancel (late flag from the 24-hour window), no-show and complete (only after the start / after the end), reschedule as one linked change (all-or-nothing).
2. History per booking (`GET /api/appointments/:id/history`, ordered by sequence number — decision R5).
3. Closures by owner or a branch manager at their own branch (R-1); absences, including for a stylist shared with another branch, **with a warning** that names the other branches and how many bookings will need action (R-1a).
4. Needs action screen listing bookings hit by a closure or absence.
5. Customers: one per phone in a salon (`DUPLICATE_PHONE`), fake numbers only.

## Scope (out — SCH-1)
Staff deactivation screen and staff/service editing screens (PRD Day 7 lists staff deactivation; cut today — see `issues.md` Q-4). WhatsApp effects of closures (US-32 WhatsApp part).

## Exit criteria (PRD Checkpoint 1: Tier A and B green)
| # | Criterion | Test(s) |
|---|---|---|
| 1 | AC-04: invalid transitions refused; valid ones write history | M4-A1 |
| 2 | AC-05: failed reschedule leaves the original unchanged | M4-A2 |
| 3 | AC-09: `DUPLICATE_PHONE`; non-test numbers refused | M4-A3 |
| 4 | AC-06: closure/absence changes 0 rows; affected bookings counted and listed under Needs action | M4-A4, M4-A5, M4-M5, M4-M6 |
| 5 | Developer's own run saved | validation report |
