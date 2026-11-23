# Testing strategy

Builds on PRD §31 (test strategy) and the Day 4 architecture §10. Each milestone's `test.md` holds its concrete tests.

## Rules
1. **A test is PASS only with saved output** that says who ran it (developer or AI assistant) and when. "Should work" is not a result.
2. Statuses: **NOT RUN · PASS · FAIL · BLOCKED**. A milestone cannot pass its gate while a critical test is FAIL or BLOCKED.
3. The developer's own run is required for every milestone's key tests (internship brief). AI runs are labelled as AI runs.
4. Tests use fictional data only (PRD §30 + S-1) and the `salon_test` database; nothing is sent to real people except registered team numbers in M6.
5. Columns in every `test.md`: Test ID · Req ID · description · preconditions · steps · expected · actual · status · evidence · notes.

## Levels and tools
| Level | Tool | Used for | Milestones |
|---|---|---|---|
| Database rules | `psql` scripts (`db-proof.sql`) and automated DB tests | Exclusion constraints, foreign keys, CHECKs, concurrency (two connections) | M2 (done by the developer: T1–T9), M3–M4 |
| Unit | `node:test` | Pure rules: time conversion, late flag, phone format, §9.2 order, §9.5 ordering | M3–M5 |
| API / integration | `node:test` + `supertest` against `salon_test` | Every endpoint in the API contracts, errors and codes | M2–M6 |
| Permission (table-driven) | `node:test` | PRD §6 / PT-001–092, 403 vs 404, other salon → 404 (AC-03, AC-15) | M2 onward |
| Security | API tests + review | Session id change, `Origin`, JSON-only, lockout race, password rules, webhook signature, duplicate messages, allowed senders | M2, M6 |
| Concurrency / load | Parallel requests (10 × 50 runs) | AC-02, AC-14 | M3, M6 |
| Component / UI | Vitest (Should); prototype check script | Screens, 12h/24h, phone input | M1, M3+ |
| End-to-end / smoke | Browser walk-through (T1–T12 style), Day 10 demo script | Whole flows at 1440 px and 375 px | M1, M7 |
| Regression | Re-run all earlier test files every milestone | Nothing that passed may break | Every milestone |
| Accessibility | Keyboard-only and screen-reader checks; labels; state never by colour alone | Day view, forms, chat | M3, M7 |
| Documentation honesty | `day-04/scripts/check_day04_design.py` | No unproven claims; documents agree | Every documentation change |

## Forecast scenarios (protocol §17)
To be covered by the milestone that owns them:
| Scenario | Milestone |
|---|---|
| Two people (or desk + WhatsApp) book the same slot at the same second | M3, M6 |
| The same WhatsApp message delivered twice (Meta retry or replay) | M6 |
| Session expired or the user deactivated while a screen is open | M2 |
| Someone types another branch's or salon's URL or id | M2–M5 |
| Empty database (first run) and partly filled setup | M2, M3 |
| Slow or dropped connection while pressing Book | M3 |
| Page refresh in the middle of a move | M4 |
| More data: a full week at five branches | M5 |
| Provider down (Meta) or a changed payload | M6 |
| Phone width (375 px) on every screen | M1, M3–M5 |
| Invalid records in the seed | M2 (AC-11) |
