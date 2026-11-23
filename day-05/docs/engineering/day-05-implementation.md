# Day 5 implementation: Multi-Branch Salon MVP (server, database, screens)

> **DRAFT written by the AI assistant, 2026-11-23.** Mohamed: read it, correct anything that is not true, and sign off in your own words. Every result in this file says who ran it. An AI run is not your run.

| Field | Value |
|---|---|
| Date | 2026-11-23 (Monday) |
| Developer | Mohamed Jabir |
| Phase | Implementation (PRD Tiers A and B, plus weekly summary and desk slot search; stylist Complete and breaks added today) |
| Design it follows | Day 4: `day-04/docs/architecture/` (architecture, ERD, API contracts) |
| Where the code is | `salon-app/` (server in `salon-app/src`, screens in `salon-app/client/src`) |

## 0. Deliverables and where to find them

> In the submission zip, the project folder `salon-app/` is named `app/`, and the evidence files listed under `project-docs/` are copied into `docs/evidence/`.

| Deliverable | Where | State |
|---|---|---|
| Working scaffold (`src/`) | `salon-app/src` (server, 24 files, about 1,830 lines) and `salon-app/client/src` (screens, 27 files, about 3,370 lines) | Runs on the developer's laptop against a Neon database. Not deployed online |
| Database migrations | `salon-app/src/db/migrations/001_core.sql`, `002_customer_created_branch.sql`, `003_staff_breaks.sql`, `004_whatsapp.sql`; runner `src/db/migrate.js` | All four applied to the Neon database `salon_dev` (AI run) |
| Seed script | `salon-app/src/db/seed.js` (reads the PRD section 30 sample data plus the five-branch extension) | Loads 28 appointments, 5 demo branches, 3 demo customers (plus one in the other salon); run by the developer in the test suite (SEED-1 to SEED-3) |
| This document | `day-05/docs/engineering/day-05-implementation.md` | Draft |
| Daily report | `day-05/docs/daily-reports/day-05.md` | Draft, `[YOU]` parts to fill |
| Tests | `salon-app/tests/` (111 tests in 7 files) | Developer's own run: 93 pass, 0 fail (before the WhatsApp tests were merged). AI run on everything: 111 pass, 0 fail (evidence in section 8) |

## 1. How to run it (PowerShell)

Needs Node 20 or newer and a Neon database. Secrets live only in `salon-app/.env`, which is never committed (names are in `.env.example`: `DATABASE_URL`, `TEST_DATABASE_URL`, `SESSION_SECRET`, `APP_ORIGIN`, `PORT`, `APP_CLOCK`).

```powershell
cd "E:\webverse files\claude\salon\salon-app"
npm install
npm run reset     # drops the demo schema, applies all migrations, loads the seed (salon_dev only)
npm run dev       # server on http://localhost:3000 (watches src/ only)
```

```powershell
cd "E:\webverse files\claude\salon\salon-app\client"
npm install
npm run dev       # screens on http://localhost:5173 (forwards /api to the server on port 3000)
```

Open `http://localhost:5173`. Demo accounts use the test password written in `src/db/seed.js` (`DEMO_PASSWORD`, a test-only value). The demo clock is fixed to Sunday 29 Nov 2026, 18:00 IST (`APP_CLOCK`), so "past", "late" and "today" are repeatable.

Checks: `npm test` in `salon-app` (111 tests, about 6 to 10 minutes because the database is in the cloud); `npm run check` and `npm run build` in `salon-app/client` (40 checks).

## 2. What the scaffold contains

### Server (`salon-app/src`)
| File | Purpose |
|---|---|
| `server.js`, `app.js` | Start-up; security headers, Origin and JSON checks, 100 kB body limit, sessions in PostgreSQL, loads the user's context on every request, deny by default, 404 and error handler |
| `config.js` | Reads `.env`; uses the test database when `NODE_ENV=test` |
| `db/pool.js`, `db/migrate.js`, `db/seed.js`, `db/guard.js`, `db/create-db.js` | Connection pool and transactions; migration runner (`--reset` for the demo database); seed loader; allow-list so seed and reset can only touch `salon_dev`, `salon_test`, `salon_demo` or `salon_test_<name>` |
| `routes/auth.js` | Sign-in (lock-out, new session id), sign-out, who am I |
| `routes/data.js` | All other API routes (section 4) |
| `routes/whatsapp.js`, `services/whatsapp-*.js`, `db/link-whatsapp.js` | The WhatsApp door on Meta's free test number (WA-1): a webhook that checks Meta's signature on the raw body, one-time handling of each Meta message id, a chat engine that books through the same rules as the desk, and a sender. It answers only phones on an allow-list in `.env` and stays off (503) until its settings exist |
| `services/context.js` | Who is calling and which branches they may use; 404 for another salon, 403 for another branch; writes refusals to `access_denied_log` |
| `services/booking.js` | The booking rules in the order of PRD 9.2; create, cancel, no-show, complete, reschedule |
| `services/slots.js` | Desk free-slot search (uses the same rules) |
| `services/breaks.js` | Stylist breaks |
| `services/clock.js`, `lib/time.js`, `lib/errors.js` | Demo clock; time helpers; 17 error names with their messages and HTTP codes |
| `middleware/security.js` | No-store headers, clean 413 and 400 errors, sign-out cookie clearing, customer-lookup rate limit |

### Screens (`salon-app/client/src`)
`pages/` has Sign in, Day view, Needs action, Stylists, Customers, Hours and closures, Weekly summary, Staff and services, Access denied, and the stylist phone page (`pages/stylist/MySchedule.jsx`, `BreaksCard.jsx`). `components/` has the booking form (with "Suggest a slot for me"), the appointment panel, the shell with the account menu, and the phone input. `store.jsx` holds the data loaded from the server; `lib/rules.js` repeats the booking rules so the form can warn before the server answers (the server always decides). `pages/WhatsApp.jsx` is the earlier chat simulator and is not in the menu.

## 3. Database

Four migrations, applied in order by `npm run migrate`:

| Migration | Adds |
|---|---|
| `001_core.sql` | `btree_gist`; tables `orgs`, `users`, `memberships`, `branches`, `branch_hours`, `branch_access`, `staff`, `services`, `shifts`, `branch_closures`, `staff_absences`, `customers`, `appointments`, `appointment_events`, `login_attempts`, `access_denied_log`, `session` |
| `002_customer_created_branch.sql` | `customers.created_branch_id` (the branch that added the customer), so a new customer stays visible to that branch after a refresh |
| `003_staff_breaks.sql` | `staff_breaks` (time blocks a stylist reports) |
| `004_whatsapp.sql` | WhatsApp chat state, the message log (each Meta message id once) and the link between the salon and Meta's phone-number id |

Guarantees the database itself enforces (tested, section 8):
- **No double booking:** an exclusion constraint on `appointments` stops one stylist being booked twice (time range includes the buffer), and a second one stops one customer being in two chairs. Ranges are half-open, so back-to-back bookings are allowed. Only `booked` and `completed` rows take time.
- **Salons stay apart:** every tenant table has `org_id`, and links between tables are composite `(org_id, id)` foreign keys, so a row can't point at another salon's branch or customer.
- **Breaks can't overlap** for one stylist (`no_break_overlap`).
- **History:** `appointment_events` has a sequence number so order is never guessed from timestamps.
- Database time zone is UTC; the app converts to branch local time.

The seed script loads the PRD section 30 sample salon (Central, North, South) plus East and West, the demo staff for each role, one other salon for isolation tests, services, shifts, a closure, an absence and 28 appointments, all with fictional names and phone numbers in the range +91 90000 00xxx. One sample booking was moved: **N01 from 11:00 to 12:00**, because the PRD data put customer Asha in two chairs at once and the database refused it (decision DATA-1).

## 4. API (all under `/api`, JSON)

| Method and path | Who | What |
|---|---|---|
| `POST /auth/login`, `POST /auth/logout`, `GET /auth/me` | anyone / signed in | Sign in (5 wrong tries lock the email for 10 minutes), sign out, current user |
| `GET /bootstrap` | signed in | Everything the screens need, already limited to what this user may see |
| `GET /branches`, `GET /branches/:id` | signed in | The user's branches |
| `POST /appointments` | owner, branch manager, receptionist | Book (all rules checked) |
| `POST /appointments/:id/cancel`, `/no-show`, `/reschedule` | desk roles | State changes with history |
| `POST /appointments/:id/complete` | desk roles after the scheduled end; a stylist for their own booking once it has started (STY-1) | Complete |
| `GET /appointments/:id/history` | desk roles | Booking history |
| `GET /slots` | desk roles | Free-slot search |
| `POST /customers/lookup`, `POST /customers` | desk roles | Find a customer by exact phone (30 per 10 minutes), add one (fictional numbers only; duplicates refused) |
| `PUT /customers/:id/note` | owner, branch manager, the stylist who has that customer | Style note |
| `POST /branches/:id/closures`, `POST /closures/:id/withdraw` | owner, branch manager (own branch) | Closures; says how many bookings are affected |
| `POST /absences`, `POST /absences/:id/withdraw` | owner, branch manager | Absences; warns about other branches' bookings (R-1a) |
| `POST /breaks`, `POST /breaks/:id/withdraw` | stylist (own breaks) | Report or remove a break (BRK-1) |
| `PUT /services/:id` | owner | Service settings |
| `GET /summary/weekly` | owner, branch manager | Weekly numbers per branch, labelled "booked value (not collected)" |

Roles follow what the tests assert (files 02 to 06). The exact contract is `day-04/docs/architecture/salon-api-contracts.md`; today's differences are in section 7.

### Booking rules, in order (PRD 9.2)
1. Access to the branch (404 for another salon, 403 for another branch), 2. not in the past, then the 15-minute grid (`VALIDATION_FAILED`), 3. branch not closed (`BRANCH_CLOSED`), 4. inside opening hours (`OUTSIDE_BRANCH_HOURS`), 5. stylist not absent (`STAFF_ABSENT`), 6. stylist on shift at this branch (`STAFF_NOT_ON_SHIFT_AT_BRANCH`), 7. stylist not on a break (`STAFF_ON_BREAK`), 8. stylist free (`STAFF_CONFLICT`), 9. customer free (`CUSTOMER_CONFLICT`). The database constraints are the last line of defence if two requests arrive at the same second.

## 5. Security measures in place
- Passwords hashed with bcrypt; unknown emails take the same time and give the same message as wrong passwords.
- Server sessions in PostgreSQL; the cookie is HttpOnly and SameSite=Lax; a new session id at sign-in; the session stores only the user id, and the user's branches are reloaded on every request, so removed access works at once.
- Every change needs our own Origin and a JSON body; 100 kB limit; strict input schemas that refuse extra fields.
- Deny by default: no route works without a signed-in user; refusals are logged.
- A receptionist or branch manager only receives customers with a booking at, or added at, their branches; stylists never receive phone numbers or prices; absence reasons only reach the owner, the branch manager and the stylist themself.
- No secrets in the repository (a test checks that `.env` is not tracked). Only fictional data.
- Two AI security reviews: `project-docs/security-review.md`. Round 1 found 2 Medium and 2 Low problems (all fixed). Round 2 (stylist Complete and breaks) found no High or Medium.

## 6. Parallel work today
The main session coordinated five other sessions, each in its own git worktree and branch, each with its own Neon test database: **Backend**, **Frontend**, **Security**, **QA and docs**, and **WhatsApp**. File ownership is in `project-docs/parallel-work.md`. Each session reported its own test runs; the coordinator reviewed each branch's diff, checked ownership and secrets, merged, and ran the checks again. The repository has 73 commits at the time of writing: one baseline commit holding Days 1 to 4, then today's work.

## 7. Changes from the Day 4 design
| Change | Why |
|---|---|
| `GET /api/bootstrap` returns screen-shaped data (CH-010) | One request fills every screen |
| Neon (cloud PostgreSQL) instead of a laptop database (DB-2) | The laptop database was not set up; Neon was ready |
| `customers.created_branch_id` (migration 002) | A new customer vanished after a refresh once the privacy rule hid customers without bookings |
| Customer lookup by phone (`POST /customers/lookup`) | Needed once branch staff stopped receiving every customer |
| Stylist may Complete their own started booking (STY-1) | Developer request; reverses the earlier "stylists are read-only" |
| Stylist breaks, 90 minutes a day flagged not blocked (BRK-1) | Developer request; not in the PRD |
| Seed booking N01 moved to 12:00 (DATA-1) | The PRD data double-booked a customer |
| Lock-out starts at the 5th wrong password | Matches the architecture text |

Each has a row in `project-docs/changelog.md` and `project-docs/decisions.md`. STY-1 and BRK-1 need Razeen's confirmation.

## 8. Tests and who ran them

| Test file | Tests | What it proves |
|---|---|---|
| `01-database.test.js` | 12 | Seed loads; database refuses double booking, cross-salon links, bad times; back-to-back allowed; UTC |
| `02-auth-access.test.js` | 13 | Sign-in, lock-out, session rules, branch access (403 and 404), stylists get no phones or prices |
| `03-booking.test.js` | 18 | Every booking rule with its exact error, the 10-requests race, cancel, no-show, complete, reschedule, one customer per phone, closures, absences, weekly summary equals the PRD, slot search, customer lookup, STY-1 |
| `04-security.test.js` | 27 | Cookies, forged sessions, origin and body checks, no leaks in errors, who can read or change what, rate limits |
| `05-breaks.test.js` | 11 | Break rules, `STAFF_ON_BREAK`, slot search, visibility, the 90-minute flag |
| `06-security-breaks.test.js` | 12 | Access and race tests for Complete and breaks |
| `07-whatsapp.test.js` | 18 | Signature check, duplicate messages, allow-list (strangers get no reply and nothing is stored), chat flow, race on one slot, WhatsApp-only booking rules, salon isolation, no secrets in answers (offline: Meta is replaced by a fake sender) |

| Run | By | Result | Evidence |
|---|---|---|---|
| `npm test` on code before the merges | Developer | 37 of 37 | `project-docs/milestone-02-database-signin-access/evidence-neon-npm-test-developer-run-2026-11-23.txt` |
| `npm test` after the security fixes | Developer | 68 of 68 | `project-docs/evidence-merged-main-npm-test-developer-run-2026-11-23.txt` |
| `npm test`, all six files | Developer | **93 of 93, 0 fail, 0 todo** | `project-docs/evidence-merged-main-npm-test-developer-run-2026-11-23-93.txt` |
| `npm test`, all seven files (111 tests) after the WhatsApp merge | AI assistant | **111 of 111, 0 fail, 0 todo** | `project-docs/evidence-merged-main-npm-test-ai-run-2026-11-23-after-whatsapp-111.txt` |
| Several earlier runs on each stage (37, 68 and 81 tests) | AI assistant | all pass | `project-docs/evidence-merged-main-npm-test-ai-run-*.txt`, `.../milestone-02-.../evidence-neon-npm-test-ai-run.txt` |
| Screen checks and build | AI assistant | 40 of 40, build passes | AI run; not saved as a file |
| Browser checks (sign in as owner, branch manager, receptionist, stylist; booking reached the database; customer lookup; break saved and removed; account menu; Customers and Stylists pages) | AI assistant | worked as expected | AI-reported, **output not saved** (one HTTP check is saved: `.../evidence-neon-e2e-ai-run.txt`) |
| Manual evening checklist, sections 1 and 5 (sign-in per role; weekly summary) and section 2 steps 2.1 to 2.5 (booking rules on the day view) | Developer | passed (developer-reported; 2.6 skipped) | `project-docs/milestone-03-booking-day-view/evidence-evening-checklist-2026-11-23-developer.md` (overall results only) |

## 9. Known limits and open items
- **Not done today:** WhatsApp has been built, merged and tested **offline only** (the WhatsApp session's run and my own AI run both pass 111 of 111; the developer's own run covers 93). It has **not been tried against real Meta**: the Meta console steps, the tunnel and the one-hour test are still to do, and it stays off until the settings are in `.env`. Also not done: online deployment and checklist sections 3, 4, 6, 7, 8 and 10.
- **No automated test for** `AUTH-9` (forced password change) and `AUTH-13` (change password); those features are not built.
- **Open Low findings** (`project-docs/security-review.md`): F5 (an empty-body POST gets 415), F8 (one bcrypt cost constant), F9 to F16 (missing max lengths, a break can be set years ahead, session and attempt clean-up), F17 (90 minutes is only a flag).
- **Neon free-plan terms** and Vercel's free-plan terms are not read yet (RK-11, RK-12).
- **Sign-in takes 6 to 8 seconds** because the password check goes to the database over the internet.
- **Razeen:** his replies on WhatsApp were "Work" and "Hmm" (saved as screenshots); the developer reads "Hmm" as yes. The approvals sheet lists what still needs a clear written answer.
