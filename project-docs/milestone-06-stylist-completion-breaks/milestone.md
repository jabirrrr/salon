# Milestone 6 — Stylist completes own booking, stylist breaks

| Field | Value |
|---|---|
| Planned | 2026-11-23 evening (folder created by the QA & docs session at the coordinator's request) |
| Asked by | Developer — decisions **STY-1** and **BRK-1** (`../decisions.md`) |
| Matches | Not in the PRD. Changes PRD §13 / US-15 (stylists read-only) → CH-015; new feature → CH-016 |
| Code | Backend session: `staff_breaks` table (migration 003), `POST /api/breaks`, withdraw, `breaks` in `/api/bootstrap`, rule `STAFF_ON_BREAK`, stylist Complete. Frontend session: stylist "Mark as completed", break form, Break blocks on the desk day view, "Over 90 min" on the Stylists card |
| Depends on | Milestones 3–5 |
| Status | **🟡 Being built by the Backend and Frontend sessions; NOTHING RUN.** All tests NOT RUN |

**Numbering note:** `../implementation.md` §6 used "M6" for *Online + WhatsApp door*, which SCH-1 cut today. This folder takes the number 06 at the coordinator's request; the online/WhatsApp work keeps its row in the roadmap and needs a new number if it is planned later.

## Objective
1. **STY-1:** a stylist can mark **their own** booking Completed **once it has started** (after writing the style note). Cancel, no-show and move stay desk-only. The desk keeps its rule: complete only after the scheduled end.
2. **BRK-1:** a stylist reports a break in advance — start on the 15-minute grid, 15 to 120 minutes, inside their shift. While on a break the stylist cannot be booked (`STAFF_ON_BREAK`). More than **90 minutes in a day is allowed but flagged** in red for the owner and branch manager (not the receptionist). Bookings already inside a new break are not changed; they appear in **Needs action**.

## Scope (in)
- `POST /api/appointments/:id/complete` for stylists (own, started).
- `staff_breaks` (migration 003), `POST /api/breaks`, break withdraw, `breaks` in bootstrap, `STAFF_ON_BREAK` in the booking rules and in slot search.
- Screens: stylist page (Mark as completed, Report a break, own breaks with the 90-minute warning); desk day view (Break blocks); Stylists card ("Over 90 min", owner/BM only); Needs action (break reason).

## Scope (out)
Live start/stop break buttons (alternative not chosen in BRK-1); blocking breaks over 90 minutes; stylist cancel/no-show/move.

## Exit criteria
| # | Criterion | Test(s) in `test.md` |
|---|---|---|
| 1 | Stylist completes own started booking; refused before start and for someone else's; cancel/no-show/move still refused | M6-A1–A5, M6-M1 |
| 2 | Break validations and who may add a break | M6-A6–A8 |
| 3 | `STAFF_ON_BREAK`, back-to-back edges, slot search skips breaks | M6-A9, M6-A10, M6-A12, M6-M3 |
| 4 | Existing bookings unchanged and listed in Needs action | M6-A11, M6-M6 |
| 5 | Visibility and the 90-minute flag | M6-A13, M6-A14, M6-M4, M6-M5 |
| 6 | Developer's own run saved | validation report |
