# Milestone 2 — Back end foundation: database, sign-in, access

| Field | Value |
|---|---|
| Planned | 2026-11-20 |
| Asked by | Developer, in chat: "yes plan milestone 2" |
| Matches | PRD §17 **Day 5 "access"** (Tier A) · Day 4 architecture §2–§5, §7, §10 · ERD `salon-erd.mmd` · API contracts §2.1 |
| Code | `salon-app/` (server at the root, per PRD §39.1; the Milestone 1 screens stay in `salon-app/client/`) |
| Status | **🔴 Not started: blocked by the gate below.** Note: Milestone 1's UI prototype was made before Razeen's sign-off; it is now disclosed to him (audit K1) |

## Why this is split
The whole back end is too big for one safe step. The PRD's own plan splits it by day, and each part ends with something you can run and check:

| Milestone | PRD day | What works at the end |
|---|---|---|
| **2 (this one)** | Day 5 | PostgreSQL holds all tables and the seed; the database itself refuses double bookings and cross-salon links; staff sign in and see only their branches |
| 3 | Day 6 | Booking engine (the §9.2 rules on the server), create a booking, branch day view; the Milestone 1 screens switch from fake data to the API |
| 4 | Day 7 | Cancel, no-show, complete, reschedule, history, Needs action |
| 5 | Day 8 | Slot search, weekly summary, style notes, stylist phone page |
| 6 | Day 9 | Online (Vercel + Neon) and **WhatsApp through Meta's test number** (D10-R2) |
| 7 | Day 10 | Stabilisation, Should items, Day 10 demo (see `../implementation.md`) |

## Gate: must be 🟢 before any code
| # | Item | Who | Why |
|---|---|---|---|
| G1 | **Razeen signs the Day 4 design** (architecture §12), or the developer reports his approval with evidence | Developer → Razeen | Our own architecture says "No feature code will be written until this is signed" |
| G2 | **Round-3 audit fixes applied** (`day-04/docs/design-audit-3-2026-11-20.md`), with three choices: C1 who may use the simulator · R5 history order (sequence number) · R8 where the 15-minute grid is checked. **Same pass also brings the Day 4 design up to date with decisions made since:** R-1 (branch managers control their own branch: hours, closures, staff), S-1 (five branches: East and West added to the seed), D10-R2 (real WhatsApp through Meta's test number; webhook signature check instead of the simulator's `to` number) | Developer decides, AI edits | R3 (password flow), R5 (a new column), R4 and R-1 change the tables, permissions and sign-in built in this milestone. **🟢 Done 2026-11-20** (choices: C1 owner + BM, R5 sequence number, R8 inside the rules; record in the audit-3 file; AI check run 86/86, not yet re-run by the developer) |
| G3 | **PostgreSQL installed** on the laptop, with `psql` working. Installed version is **19** (decision DB-1, kept by the developer); service `postgresql-x64-19` running (checked by the AI assistant; output saved 2026-11-21 in `evidence-git-and-service-ai-2026-11-21.txt`). **🟢 Done 2026-11-20 (developer's run):** `psql` 19.0 works, databases `salon_dev` and `salon_test` created, `btree_gist` enabled in `salon_dev` — output in `evidence-postgres-install-2026-11-20.txt` | Developer (AI guides) | The database guarantees are the core of this milestone |
| G4 | **Git** set up for `salon-app/` (and later a GitHub account, needed for Vercel) | Developer (AI guides) | Saves every step, so mistakes can be undone. **🟢 Repository created 2026-11-20 by the AI assistant** (`git init`, `.gitignore`, author name and email the developer gave, set for this project only; branch `main`; `.env`, `node_modules`, builds ignored — output in `evidence-git-and-service-ai-2026-11-21.txt`, email left out). GitHub account: jabirrrr. First commit: waiting for the developer's OK |

## Scope
**In:**
1. Project set-up: `package.json`, `.env.example` (names only), `src/server.js`, `src/db/pool.js`, `npm` scripts (`migrate`, `seed`, `dev`, `test`).
2. Numbered SQL migrations for every table in the ERD: orgs, users, memberships, branches, branch_access, staff, services, shifts, branch_hours, closures, absences, customers, appointments, appointment_events, session, login_attempts and the rest. Includes `btree_gist`, both exclusion constraints, composite `(org_id, id)` keys and the CHECKs.
3. Seed loader for PRD §30 (fictional data; refuses any database whose name lacks `dev`, `test` or `demo`).
4. Sign-in: `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`, `POST /api/auth/change-password`, `GET /api/branches`, `GET /api/branches/:id` (deny by default; 403 vs 404 per D3 — the single-branch endpoint is needed for tests AUTH-5 and AUTH-6, audit S6).
5. Server basics: sessions in PostgreSQL, Origin check, JSON only, helmet, sign-in delay and lock-out per architecture §2.
6. Tests with `node:test` + `supertest` against a `salon_test` database.

**Out:** booking endpoints, slot search, WhatsApp, the screens calling the API (Milestones 3–6), going online.

## Done when
- The five database checks of architecture §10 pass (see `test.md` DB-T1–DB-T9) and the output is saved.
- `npm test` passes, and the developer's own run is pasted into `validation-report.md`.
- Every PRD §30 seed row loads, and the seed checks (AC-11) pass.
- Nothing in the code or documents contains a real person's data or a secret.

## Requirements covered (protocol §15; detail in `../requirements-traceability.md`)
US-02 (sign-in, roles, branch access), US-06 and US-07 (database guarantees), US-14–US-16 (access refusals for this milestone's endpoints), AC-03 (sign-in and branch rows only), AC-11 (seed), NFR-01, NFR-02, NFR-05, SEC rows for sessions, passwords, lock-out and `Origin`, REQ-DEC-S1 (five-branch seed), REQ-DEC-R1 (access part), REQ-DEC-DB1.

## Components, APIs and database changes
| Kind | Items |
|---|---|
| Server modules (PRD §37.2) | `db/pool.js`, `db/migrations/*`, `db/seed/*`, `services/auth.js`, `services/permissions.js` (`can()` + `access_denied_log`), `services/clock.js` (`$now`, `$real_now`) |
| API (contracts §2.1) | `POST /api/auth/login`, `POST /api/auth/logout`, `POST /api/auth/change-password`, `GET /api/auth/me`, `GET /api/branches`, `GET /api/branches/:id` |
| Database | Every ERD table, `btree_gist`, both exclusion constraints, composite `(org_id, id)` keys, CHECKs, `session` table, `login_attempts`; database timezone UTC |
| Integrations | None (Meta, Neon, Vercel come in M6) |
| Assets | None required (fictional seed only); credentials: the developer's PostgreSQL password in `.env` |

## Risks and open questions
- Risks: RK-01 (sign-off delay), RK-02 (schedule), RK-05 (access leak), RK-06 (time rules), RK-16 (developer re-runs) — `../risk-register.md`.
- Open questions: G-1, G-2 (Razeen), SCH-1 (schedule), R-1a (BM absences, for M4) — `../decisions.md`. Issues: `issues.md`.

## Definition of done
Every test in `test.md` PASS with output saved and the developer's own run recorded; no open critical issue; `implementation-report.md` and `validation-report.md` written; traceability updated; gate 🟢 or 🟡 recorded in `validation-report.md`.
