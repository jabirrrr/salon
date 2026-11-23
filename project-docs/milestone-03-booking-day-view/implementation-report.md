# Milestone 3 — Implementation report

**Status 2026-11-23: code drafted by AI sessions, not yet merged and not yet run.** This file is written by the QA & docs session from what is in the repository at commit `8e2434d` (baseline). The Backend and Frontend sessions report their own changes to the coordinator; the coordinator adds them here after merging.

## What exists in the baseline (not verified by any run)
| Area | Files | Notes |
|---|---|---|
| Booking rules + create booking | `salon-app/src/services/booking.js`, `src/routes/data.js` (`POST /api/appointments`) | §9.2 order; error names as in the API contracts |
| One data call for the screens | `src/routes/data.js` (`GET /api/bootstrap`) | Change **CH-010**: returns the prototype's data shape instead of per-screen endpoints |
| Clock | `src/services/clock.js` | `APP_CLOCK` fixes "now" for tests and the demo (PRD §31.4) |
| Tests | `salon-app/tests/03-booking.test.js` | Mapped in `test.md` |
| Screens | `salon-app/client/` | Still the M1 prototype at baseline; the Frontend session switches them to the API today |

## Choices made
| Choice | Why | Recorded in |
|---|---|---|
| `GET /api/bootstrap` instead of per-screen endpoints | Finish today; the screens already read one data object | `../changelog.md` CH-010 |
| One test database per session | Parallel sessions must not wipe each other's data | CH-011 |

## Files changed today (to fill after merge)
| Session | Branch | Commits | Files |
|---|---|---|---|
| Backend | — | — | — |
| Frontend | — | — | — |
| Security | — | — | — |

## Problems hit
None recorded yet.
