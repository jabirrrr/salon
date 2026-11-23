# Salon MVP — Architecture (Day 4)

| Field | Value |
|---|---|
| Project | Multi-Branch Salon Management MVP (fictional "Demo Salon Co.") |
| Day / phase | Day 4 — Design & Architecture. No back-end code. **A clickable UI prototype with fake data exists** — made on 2026-11-20 at the developer's request, before your sign-off (see the founder summary and §12) |
| Date | 2026-11-20 |
| Based on | `day-03/docs/prd/salon-mvp-prd-v1.md` (content version 2.0): §7 entities, §8 states, §9.2 checks, §10 concurrency, §36–§39 stack proposal |
| Decision status | D1–D7 approved by Razeen on 2026-11-14. D8–D15 and the open-question defaults (OQ-2 to OQ-20): **approval reported by the developer on 2026-11-20, written evidence pending**. Until Razeen's reply is saved, the PRD register still shows them as Proposed |
| Status of this document | **Draft — founder sign-off required before implementation (§12).** Updated after design audit round 3 (`../design-audit-3-2026-11-20.md`) and the developer's decisions R-1, S-1, D10-R2 (see F10) |
| Companion files | `salon-erd.mmd` (ERD) · `salon-api-contracts.md` (API) · `../design/salon-wireframes.md` (screens) |


## Founder summary (one page)

**What this is.** The plan for *how* the salon app will be built.

**Please read first — what already exists.** On 2026-11-20, at the developer's request, the AI assistant made a **clickable UI prototype** (`salon-app/client`): the PRD's screens with fake data kept in the browser — no database, no server, nothing saved or sent. This happened **before your sign-off**, although §12 below says no feature code until you sign; we should have asked you first. Please decide in §12 whether it stays as a design preview, should change, or is thrown away. Its automatic checks were run by the AI assistant (docs/evidence/prototype-check-ai-31-2026-11-21.txt).

The developer also installed PostgreSQL 19 on the laptop (docs/evidence/postgres-install-2026-11-20.txt) and tried the database rules of §10 by hand (docs/evidence/db-proof-2026-11-20.txt). **No back-end code exists**; Milestone 2 starts only after you sign §12.

**The five things that matter:**
1. **No double booking, ever.** The database itself refuses to put two clients in one stylist's time slot — even if two receptionists press Book at the same second, or one books at the desk and another on WhatsApp. (§6)
2. **Salons can't see each other.** Every record carries its salon's id, and the database refuses any link between two salons' records. (§4)
3. **Staff see only their branches.** One permission check runs on every request; another branch gives "no access", another salon gives "not found". (§5)
4. **Nothing is silently changed or deleted.** Cancelled, no-show, completed and moved bookings stay in the history; a booking can't be moved once it has started; a closure never cancels bookings by itself — they go to "Needs action". (§6)
5. **Money is "booked value (not collected)"**, never revenue. There are no payments. (ADR-10)

**Stack in one line:** React screens, an Express server and a PostgreSQL database, built on the laptop and shown online on Vercel + Neon with fake data only. (§2)

**Since the audits (2026-11-20), three choices by the developer need your OK too (F10):** branch managers run their **own branch completely** (hours, closures, staff there); the demo salon has **five branches** (East and West added); and WhatsApp becomes **real through Meta's free test number**, sending only to team members' numbers.

**What we need from you:** the sign-off list in §12 — especially the stack (ADR-01), confirming whether you approve D8–D15, the PRD corrections and additions (nine groups, about 25 items, F1–F9) plus the new decisions (F10, §11), and five new error messages:
- `VALIDATION_FAILED` — "the form was filled in wrongly"
- `CUSTOMER_CONFLICT` — "this customer already has a booking at that time"
- `WHATSAPP_BOOKING_LIMIT` — "this WhatsApp number already has 3 upcoming bookings"
- `STAFF_NOT_ASSIGNED_TO_BRANCH` — "this stylist doesn't work at that branch"
- `MOVE_AFTER_START` — "a booking that has already started can't be moved"

**Words you'll meet:** see the glossary (Appendix 1) and the code legend (Appendix 2). §2's authentication details and §6.3–§6.7 are written for the developer; you can skip them.

---

## 1. Scope

**In:** one salon organization with several branches; staff with one role each and branch access; services; branch opening hours, stylist shifts, whole-day closures and absences; customers (one per phone number per organization); booking, rescheduling and cancellation with conflict prevention; branch calendar; Needs action list; weekly summary. The WhatsApp door uses the same booking core: simulated on the laptop, and real through Meta's WhatsApp Cloud API test number once the app is online (D10-R2, developer's choice of 2026-11-20, listed in F10).

**Out (brief exclusions):** POS and payments, inventory, payroll, subscriptions and self-service sign-up, marketplace, loyalty, franchise accounting, AI voice booking, installed mobile apps, commission formulas. Also out: messages to real customers and real customer data (PRD §4, §28). Real WhatsApp messages go only to the team members' numbers registered on Meta's test number (up to 5).

---

## 2. Stack and authentication (chosen)

| Layer | Choice | Why (short) |
|---|---|---|
| Screens | **React + Vite + Tailwind CSS + React Router** (JavaScript) | Developer knows React basics; one language everywhere (D8 / OQ-8, ADR-01) |
| Server | **Node.js LTS + Express** | Small, well documented, easy to debug line by line |
| Database | **PostgreSQL** — **19 on the laptop** (installed 2026-11-20, docs/evidence/postgres-install-2026-11-20.txt; the plan said 17, the developer kept 19: decision DB-1, in F10); **Neon** for the online demo (D15), on 19 if Neon offers it, else the nearest version | Exclusion constraints make double booking impossible at the database level (ADR-05) |
| Database access | `pg` with **plain SQL** and numbered migration files | Every query is visible; no ORM to learn (ADR-08) |
| Validation | **zod** schemas at the API boundary | One clear shape per request (ADR-11) |
| Time | **Luxon**, IANA timezones; timestamps stored as `timestamptz` (UTC) | Correct branch-local times (ADR-07) |
| **Authentication** | **Email + password; server-side sessions** with `express-session` and `connect-pg-simple` (sessions stored in PostgreSQL); passwords hashed with **bcryptjs** (cost 12) | No tokens in the browser, sign-out ends the session on the server, suits Vercel functions because nothing lives in server memory (ADR-02) |
| Security headers | **helmet**; JSON body limit 100 kB; sign-in rate limit | Standard protections |
| Tests | `node:test` + `supertest` (server); Vitest (screens, Should) | Built in / lightweight |
| Hosting | Laptop for development and tests; **Vercel + Neon** for the online demo, fictional data only (D15, ADR-09) | Free plans; fast wake-up |

**Brief note:** the Day 4 brief *recommends* Next.js + TypeScript. We keep the PRD stack (React + Express, JavaScript) — chosen by the developer on Day 3 (PRD D8 / OQ-8; approval reported by the developer on 2026-11-20, written evidence pending). ADR-01 records the reasons so Razeen can overrule it before any code exists.

### Authentication details

*For the developer — the founder can skip this table.*

| Item | Rule |
|---|---|
| Sign-in | `POST /api/auth/login` with email and password. Email compared lower-case. Wrong email and wrong password give the **same** `401` message, and take the **same time**: for an unknown email the server still runs `bcrypt.compare` against a fixed dummy hash, so timing does not reveal which emails exist |
| Session id | Regenerated at sign-in (prevents session fixation) |
| Session contents | **Only `user_id`**. Organization, role, branch access and `active` are **reloaded from the database on every request**, so removing access works immediately (PRD audit fix A5) |
| Cookie | `HttpOnly`, `SameSite=Lax`, 12-hour **idle** expiry (`rolling: true`, so each request extends it; `saveUninitialized: false`, so visitors who never sign in get no session row). `Secure` is set from the environment: **true** on the online demo (HTTPS), **false** on the laptop (plain `http://localhost`) |
| Behind Vercel's proxy | Vercel handles HTTPS before the request reaches Express, so Express must be told to trust it: `app.set('trust proxy', 1)` in production. Without it Express thinks the request is not secure and **never sends the session cookie** — sign-in returns 200 but nobody stays signed in (audit A3) |
| Cross-site requests | Every POST, PUT and DELETE — **including sign-in and sign-out** — must send `Content-Type: application/json` (otherwise `415`) and an `Origin` header equal to the app's own address, taken from the `APP_ORIGIN` setting (a **missing** `Origin` is refused too, `403`). Vercel preview links have other addresses, so they are added to `APP_ORIGIN` only when used. On the laptop the screens run on Vite, so `APP_ORIGIN` is `http://localhost:5173`; automated tests send that `Origin` header |
| Session table | Created with `connect-pg-simple`'s own `table.sql` (column types exactly as the library expects). Its built-in 15-minute clean-up timer is unreliable on Vercel, so it is switched off (`pruneSessionInterval: false`) and expired sessions are removed by a small maintenance script, together with expired slot tokens and old sign-in attempts. The store is given the app's own pool; every transaction uses **one** client from `pool.connect()` (never `pool.query('BEGIN')`, which may use different connections) |
| Database connections | Locally: one small `pg` pool. Online: Neon's **pooled** link (`-pooler` in the address) for the app, with a small pool and no session-level settings (`SET`) or named prepared statements; the **direct** link only for migrations and the seed |
| Sign-out | Destroys the server session row |
| New staff | The owner sets a one-time password when adding someone (`POST /api/staff`) and hands it over in person; `must_change_password` forces a change at first sign-in: until it is changed, the server answers `403` (with `details.password_change_required`) to every request except `GET /api/auth/me`, `POST /api/auth/change-password` and sign-out (audit M10). The change-password screen (W1b) asks for the one-time password **and** the new one. A wrong one-time password answers `422 VALIDATION_FAILED` (not `401`, which the screens treat as "signed out") and is counted in `login_attempts`. The sign-in reply and `GET /api/auth/me` include `must_change_password` (audit R3). No email reset in the MVP (audit B16) |
| Sign-in delay | Every attempt is written to `login_attempts` **first**; then the server counts that email's failures in the last 10 minutes **including the new row** (real clock `$real_now`, never `APP_CLOCK`) **in SQL**; 5 or more → wait and `429`. Writing first means several parallel tries cannot all slip under the limit (audit round 3). Index `login_attempts (kind, email_lower, at)`. An in-memory counter would not work online, because each Vercel instance has its own memory (audit B3) |
| Customers | Never sign in. Identity comes from the WhatsApp sender number: Meta's `from` field for real WhatsApp, the chosen fake number in the simulator (PRD §5) |
| Not in the MVP | Password reset by email, two-factor sign-in, social sign-in (pilot items, PRD §34) |

---

## 3. Components

```mermaid
flowchart LR
  subgraph Browser
    UI["React screens<br/>desk · setup · calendar · stylist phone page · WhatsApp simulator"]
  end
  subgraph Server["Express server (one app)"]
    MW["Middleware<br/>helmet → JSON → session → loadContext"]
    RT["Routes + zod validation"]
    SV["Services<br/>permissions · bookability · booking · suggestions<br/>notes · summary · chat · clock"]
    RP["Scoped data access<br/>every query takes orgId"]
  end
  DB[("PostgreSQL<br/>tables · composite tenant FKs<br/>exclusion constraints · sessions")]
  UI -- "HTTPS JSON /api/*" --> MW --> RT --> SV --> RP --> DB
```

| Module (PRD §37.2) | Owns |
|---|---|
| `auth` | Sign-in, sign-out, session |
| `permissions` | `can(ctx, action, target)` — the **only** place that decides 403; writes `access_denied_log` |
| `clock` | Two times: **`$now`** for booking rules (fixed in tests and demos via `APP_CLOCK`) and **`$real_now`** for security windows — slot-token expiry and use, sign-in counting, clean-up — which is never fixed (audits M4, R5) |
| `bookability` | §9.2 checks 1–7 (+2a), in order, for both doors |
| `booking` | Create, reschedule, cancel, no-show, complete — each inside one transaction (§6) |
| `suggestions` | Free-slot search for the desk and WhatsApp (§9.5), skipping archived branches, inactive stylists and inactive services; stores a single-use `slot_token` row for each listed slot |
| `notes`, `summary`, `chat`, `feedback` | Style notes, weekly counts, chat steps, rating flow |
| `whatsapp` | Turns an incoming message into a `chat` step and sends the reply. Two plugs: the **simulator** (laptop, tests) and **Meta's Cloud API** (online, D10-R2). Neither has its own booking rules |

---

## 4. Tenant scoping (organization isolation)

Goal: a user of Demo Salon Co. can **never** read or change Other Salon Ltd.'s data, even by guessing ids.

| Layer | Rule | How to verify |
|---|---|---|
| 1. Identity | `org_id` comes **only** from the signed-in membership, or for the WhatsApp door from the salon's number **as known on the server**: in the simulator, the signed-in user's own organization — any `to` number sent by the browser is ignored (audit C1); for real WhatsApp, Meta's `phone_number_id`, accepted only after the webhook signature (`X-Hub-Signature-256`, checked with the app secret) is valid — otherwise `401`, logged. It is never read from the URL, query or body; any `org_id` sent is ignored | Send `org_id` of Other Salon in a body → response unchanged (PT tampering tests, PRD §25) |
| 2. Every query | Every data-access function takes `orgId` as its first argument, and every SQL statement on a tenant table has `WHERE org_id = $1` | Code search: every `FROM`/`UPDATE` on a tenant table has `org_id` (checklist item in review); X-Owner gets `404` for every Demo id (AC-03) |
| 3. Database keys | Every tenant table has `org_id NOT NULL`. Parent tables have `UNIQUE (org_id, id)`, and **every** reference between tenant tables uses **both columns**, e.g. `FOREIGN KEY (org_id, branch_id) REFERENCES branches (org_id, id)` — including the who-did-it columns (`created_by`, `cancelled_by`, `marked_by`, `updated_by` …), which point to `memberships (org_id, id)` (audit B1). The database therefore **refuses** an appointment whose branch, stylist, customer or service belongs to another organization — even if the app has a bug | SQL proof in §10, step 3 |
| 4. Not found vs forbidden | A record in another organization, or none at all → `404`. Same organization but outside the user's branches → `403`. Both are logged (D3) | PT tests in PRD §25 |
| 5. Customers | WhatsApp requests see only rows where `customer_id` = the sender's customer in that organization. Simulator: only the owner and branch managers may open it; the sender (`from`) must be a fake number (`+919000000xxx`); the message log is filtered by `org_id` (audit C1) | AC-15 / AC-16 |

**Why not PostgreSQL row-level security (RLS) now?** RLS would add a second safety net, but it needs a per-request database setting (`SET LOCAL app.org_id`) on every pooled connection, and mistakes are hard for a beginner to debug. The composite foreign keys plus scoped queries plus permission tests cover the MVP. RLS is listed as a pilot hardening step (ADR-04).

---

## 5. Authorization

**Context loaded on every request** (`loadContext` middleware):
```text
ctx = { userId, membershipId, orgId, role, active, branchIds: Set, staffId (stylists only) }
```
If the membership is inactive or missing → session destroyed → `401`.

**One function decides:** `can(ctx, action, target)` returns allow / deny. Routes never compare roles themselves.

| Action group | Owner | Branch manager | Receptionist | Stylist |
|---|---|---|---|---|
| Organization settings, create or archive branches, services and prices (salon-wide) | ✔ | — | — | — |
| Own branch's details, opening hours and closures | ✔ | own branch (decision R-1); the branch timezone stays owner-only | — | — |
| Staff: add, change role or branches, deactivate | ✔ | own branch only; may add receptionists and stylists, never owners or branch managers (R-1). Role changes and switching someone off **only for people who work at the BM's branch alone**; for people shared with another branch, the BM can only remove their own branch (audits S4, S5) | — | — |
| Shifts and absences | ✔ | own branches | — | — |
| Branch calendar, booking, cancel, reschedule, no-show, complete | ✔ | own branches | own branches | — |
| Book at **another** branch (D6) | ✔ | only with a valid `slot_token` from the search | only with a valid `slot_token` | — |
| Customer lookup / create | ✔ | ✔ (org-wide, exact phone) | ✔ (org-wide, exact phone) | — |
| Own schedule (phone page) | — | — | — | ✔ |
| Read style notes and photos | ✔ | ✔ | ✔ | own customers |
| Write style notes, attach photos (consent required) | ✔ | ✔ | — | own customers |
| Weekly summary | ✔ all | own branches (OQ-4) | — | — |
| WhatsApp simulator (test tool) | ✔ | ✔ (own salon's number only; audit C1, developer's choice) | — | — |

"own branches" = the branch is in `ctx.branchIds` (rows in `branch_access`). Full matrix: PRD §6; test rows: PRD §25 (PT-001 to PT-092).

**Order inside a route:** validate input (zod) → load target **scoped by org** (missing → 404) → `can()` (denied → 403 + log) → run the service.

---

## 6. Booking strategy: validation, transactions and no-overlap

### 6.1 Three layers of protection

| Layer | Where | Catches | Example |
|---|---|---|---|
| 1. Shape | zod schema at the route | Missing or malformed fields — only impossible values; the 15-minute grid is a booking rule (audit R8) | `local_time` "25:99" → `400 VALIDATION_FAILED` |
| 2. Business rules | `bookability` service, checks in PRD §9.2 order | Past start, closed branch, outside hours, absent, not on shift, slot already taken | `BRANCH_CLOSED` with the closure name |
| 3. Database | CHECK constraints, unique keys, composite FKs, **exclusion constraints** | Anything layers 1–2 missed, **including two requests at the same moment** | Second of two simultaneous bookings → `23P01` → `409 STAFF_CONFLICT` |

Layer 2 gives a friendly early message; **layer 3 is the guarantee**.

### 6.2 The no-overlap constraints

```sql
CREATE EXTENSION IF NOT EXISTS btree_gist;

ALTER TABLE appointments
  ADD CONSTRAINT no_stylist_overlap
  EXCLUDE USING gist (
    staff_id WITH =,
    tstzrange(start_at, block_end_at, '[)') WITH &&
  ) WHERE (status IN ('booked', 'completed'));

-- created AFTER no_stylist_overlap (migration order), so a double tap normally reports the stylist rule first
-- OQ-19 default (approval reported 2026-11-20, evidence pending): no overlapping bookings for one customer
ALTER TABLE appointments
  ADD CONSTRAINT no_customer_overlap
  EXCLUDE USING gist (
    customer_id WITH =,
    tstzrange(start_at, end_at, '[)') WITH &&
  ) WHERE (status IN ('booked', 'completed'));
```

- `'[)'` means the start is included and the end is not, so **back-to-back bookings are allowed** (14:30–15:15 then 15:15–16:00).
- Only `booked` and `completed` occupy time; `cancelled`, `no_show` and `rescheduled` free the slot.
- The stylist rule uses `block_end_at` (end + buffer); the customer rule uses `end_at`.
- The constraint works across **all branches**, so a stylist who works at North and Central can never be in two places at once.

### 6.3 Create a booking (one transaction)

*§6.3–§6.7 are for the developer — the founder can skip them.*

```text
BEGIN                                    -- READ COMMITTED (PostgreSQL default)
  convert local date+time → UTC with the branch timezone; end_at, block_end_at
  load branch, staff, service, customer  -- all WHERE org_id = ctx.orgId (missing → 404);
                                         -- archived branch, inactive stylist (membership) or
                                         -- inactive service also count as missing (audit M6)
  can(ctx, 'book', branch)               -- own branch: allowed
  other branch: consume the slot token (PRD §9.5 rule 8: stored, single use):
     UPDATE slot_tokens SET used_at = $real_now               -- real clock (audit R5)
      WHERE id = $token AND org_id = $org AND searched_by = $membership
        AND used_at IS NULL AND expires_at > $real_now     -- real clock (audit M4)
        AND branch_id = $b AND staff_id = $s AND service_id = $svc AND start_at = $start
      RETURNING id                      -- no row: if the token was already used for THIS customer's
                                        --   booking (slot_tokens.appointment_id set) → "already booked";
                                        --   otherwise 403. If the booking fails later, ROLLBACK leaves it unused
  run checks 1, 2, 2a, then the 15-minute grid, then 3, 4, 5, 6, 7
                                         -- grid: start must be on :00/:15/:30/:45 branch-local, else
                                         --   400 VALIDATION_FAILED; it runs AFTER check 2 so PRD §9.2's
                                         --   "10:20 on WhatsApp → OUTSIDE_BOOKING_WINDOW" still holds (audit R8)
                                         -- first failure → 422/409, ROLLBACK
  [WhatsApp only] SELECT … FROM customers WHERE id = $c FOR NO KEY UPDATE
                  count upcoming WhatsApp bookings < 3 (OQ-19) else WHATSAPP_BOOKING_LIMIT
  INSERT INTO appointments (… status 'booked', price_at_booking = service.price) RETURNING id
  INSERT INTO appointment_events (from NULL → 'booked', actor, seq = 1)   -- seq orders history (audit R5)
  [slot token used] UPDATE slot_tokens SET appointment_id = <new id> WHERE id = $token   (audit R4)
COMMIT
on check 7 failure OR error 23P01 (audit R4):
  ROLLBACK first (a failed transaction cannot run more queries: 25P02), then in a NEW query:
  does this customer already hold a booking with this stylist at this start?
         yes → the second tap of a double tap: desk 409 STAFF_CONFLICT with details.already_booked,
               WhatsApp the already_booked reply (PRD US-26.3) — whichever check or constraint fired (audit M8)
  constraint no_stylist_overlap  → 409 STAFF_CONFLICT (+ next free times, computed after ROLLBACK)
  constraint no_customer_overlap → 409 CUSTOMER_CONFLICT
  any other 23P01                → 500 (a bug; logged)
on error 40P01 (deadlock) or 40001 (serialization) → 409 STAFF_CONFLICT; nothing was saved, the person tries another time
on error 23505 (unique key), mapped by constraint name:
  customers (org_id, phone_e164)   → 409 DUPLICATE_PHONE
  appointments rescheduled_from_id → 409 INVALID_STATE_TRANSITION (moved twice at once)
  style_notes (customer_id, version) → cannot happen: saving a note locks that customer row first
                                      (FOR NO KEY UPDATE) and takes the next version; if it ever does, logged 500
```

**Why READ COMMITTED, not SERIALIZABLE?** The only race that can create a wrong booking is two inserts for the same stylist time, and the exclusion constraint already makes that impossible at any isolation level. SERIALIZABLE would add retry logic that a beginner must get right. Other races (for example, the owner adds a closure while a booking is being saved) are caught afterwards by the **Needs action** list, which is the PRD's design for closures anyway (D5).

**Why lock the customer row only for WhatsApp?** "At most 3 upcoming WhatsApp bookings" is a count, and a constraint cannot count. Locking that one customer row makes two quick taps from the same number wait for each other, so the count stays correct. The lock is `FOR NO KEY UPDATE`, not `FOR UPDATE`: it still lines up the two taps, but does not block a desk booking for the same customer (a plain `FOR UPDATE` would, because every appointment insert briefly locks the customer row through its foreign key).

### 6.4 Reschedule (one transaction)

```text
BEGIN
  SELECT * FROM appointments WHERE id = $id AND org_id = $org FOR UPDATE   -- 404 if none
  status must be 'booked'                                  -- else 409 INVALID_STATE_TRANSITION
  load the new stylist and the service exactly as in create: archived branch, inactive stylist
    (membership) or inactive service count as missing (audit R6)
  same branch only: the new stylist must have access to old.branch_id   -- else 422 STAFF_NOT_ASSIGNED_TO_BRANCH
                                                           --   (to change branch: cancel + book again; audit M7)
  $now < old.start_at                                      -- else 422 MOVE_AFTER_START (PRD §8: once started,
                                                           --   a booking cannot be moved; audit A1)
  run checks 1–7 for the new time, ignoring this appointment (exclude_appointment_id)
  UPDATE appointments SET status = 'rescheduled', reschedule_reason = $r WHERE id = $id
  INSERT new appointment (status 'booked', rescheduled_from_id = $id,
                          price_at_booking = old.price_at_booking,
                          source = 'front_desk', created_by = ctx.membershipId)
                          -- a person at the desk made the move, so the new row says so,
                          -- even when the old booking came from WhatsApp (audit M3, option A)
  INSERT two appointment_events (old: booked → rescheduled, next seq, with the move's optional note;
                                 new: NULL → booked, seq = 1)
COMMIT                                                     -- 23P01 → ROLLBACK: old stays booked
```
**Who the new row belongs to:** a move is always done by staff, so the new booking is `source = 'front_desk'` with the mover as `created_by`; the old row keeps its own source (e.g. WhatsApp), and the history shows both. The weekly "by source" count therefore counts a moved booking under Desk. On every screen, a booking with no staff creator is shown as **"WhatsApp bot"** — a display label only, not an account (developer's suggestion, listed in F9).

The **order matters**: the old row leaves the constraint (its status is no longer active) *before* the new row is inserted, so "move 15 minutes later with the same stylist" is not refused by its own old booking (audit fix A9).

### 6.5 Cancel, no-show, complete

```text
BEGIN
  SELECT * FROM appointments WHERE id = $id AND org_id = $org FOR UPDATE   -- 404 if none
  check status = 'booked' and the timing rule:
     cancel:   $now < start_at                else 422 CANCEL_AFTER_START
     no-show:  $now ≥ start_at                else 422 TOO_EARLY_FOR_NO_SHOW
     complete: $now ≥ end_at                  else 422 TOO_EARLY_TO_COMPLETE
  cancel only: is_late = reason = 'customer'
               AND start_at − $now < make_interval(hours => org.late_cancel_window_hours)
  UPDATE appointments SET status = …, cancelled_at / marked_at = $now, … WHERE id = $id
  INSERT appointment_events
COMMIT
```
`$now` is the time from the `clock` module, passed in as a parameter (fixed by `APP_CLOCK` in tests). `APP_CLOCK` fixes **booking rules only**; slot-token expiry, sign-in counting and clean-up always use the **real** clock (`$real_now`), otherwise a fixed clock would make tokens never expire and lock an email forever (audit M4); SQL's own `now()` is never used for a rule, so tests and the demo can control time (audit B6). If two of these changes deadlock (`40P01`), the answer is `409 INVALID_STATE_TRANSITION` ("please try again"), not `STAFF_CONFLICT`. `FOR UPDATE` makes a second simultaneous change wait; when it continues it sees the new status and returns `409 INVALID_STATE_TRANSITION` (PRD BR-051). "Now" always comes from the `clock` module, never from the browser.

### 6.6 Other rules that protect the calendar

| Rule | Mechanism |
|---|---|
| Shifts of one stylist must not overlap across branches (`SHIFT_OVERLAP`) | Shifts are saved **one branch at a time** (`PUT /api/branches/:branchId/staff/:stylistId/shifts`), so a branch manager only changes rows at their own branch (PRD §6; audit A2). The save locks that stylist's `staff` row with `FOR NO KEY UPDATE` (so bookings for that stylist are not held up), replaces only this branch's rows, and checks them against the stylist's rows at **all** branches, in one transaction |
| Two shifts of one stylist overlapping (database backstop) | *Optional, decide on Day 5:* store shift minutes and add `EXCLUDE USING gist (staff_id WITH =, weekday WITH =, int4range(start_min, end_min) WITH &&)`; the app check stays for the friendly message |
| Who created a booking matches its door | `CHECK ((source = 'whatsapp') = (created_by IS NULL))` |
| Two first messages from a new WhatsApp number at once | The customer is created with `INSERT … ON CONFLICT (org_id, phone_e164) DO NOTHING`, then read back, so only one record is ever made; the `chat_sessions` row is created the same way (`ON CONFLICT … DO NOTHING`) |
| A moved WhatsApp booking | The new row is Desk (§6.4), so it no longer counts toward the 3-upcoming-WhatsApp-bookings limit. Accepted: staff made the move |
| Edited hours/shifts/access leave bookings outside them | Saved with a warning; those bookings appear in Needs action (PRD C1). Bookings of an absent or deactivated stylist are shown in an **"Unassigned / needs action"** column on the day view, so they never vanish |
| Closures and absences over existing bookings | Never auto-cancel; Needs action (D5) |
| No deletes | No `DELETE` endpoint for appointments, customers, branches, staff, photos, reviews or logs (AC-12) |
| Double click on Book | Button disabled; if two requests still arrive, the second loses at the constraint → `409` |

### 6.7 Time handling

- Stored: `timestamptz` (UTC). Displayed: branch-local, using the branch's IANA timezone (`Asia/Kolkata` in the seed).
- Requests send `local_date` + `local_time` + `branch_id`; the server converts. Responses return ISO-8601 with offset plus local display fields.
- A local time that does not exist (a daylight-saving gap in some future branch's timezone) is refused, not silently shifted: the server converts with Luxon, converts back, and rejects the request (`400 VALIDATION_FAILED`) if the result differs. India has no daylight saving, so the seed is never affected.
- SQL that needs a branch's local weekday or date uses `start_at AT TIME ZONE branch.timezone`.
- **Both databases run in UTC.** A PostgreSQL set up on Windows takes the PC's timezone, so the first migration runs `ALTER DATABASE … SET timezone = 'UTC'` on the laptop and on Neon (a database setting, so it also works through Neon's pooled link) (audit M5). Each database has its own name (`salon_dev`, `salon_test`, `neondb`), so the migration builds the statement from `current_database()` in a small `DO` block; the setting only applies to **new** connections, so the script reconnects before seeding.
- **Library settings:** `pg` would turn a `date` column into a JavaScript time at local midnight (on an Indian laptop, closure 30 Nov would become 29 Nov 18:30 UTC). So dates are read as plain text (`2026-11-30`) and `numeric` prices are turned into numbers, the same on laptop and online (audit M5).
- The 15-minute grid is enforced by the booking rules (right after check 2, §6.3, audit R8), not by a database CHECK: a CHECK on UTC minutes would be wrong for a branch in a +05:45 timezone.
- For check 2 ("not in the past"), `$now` is cut to the minute, as PRD §9.2 says, so a 10:00 booking made at 10:00:30 is still allowed.
- Bookings use a 15-minute grid (§9.5). Weekdays use ISO numbering (Monday = 1 … Sunday = 7) in SQL (`ISODOW`) and Luxon.

---

## 7. Data model

Full diagram with keys, foreign keys and indexes: **`salon-erd.mmd`**. The brief's table names are used; this table maps them to the PRD entity names so nothing is lost.

| Table (brief / physical) | PRD entity (§7) | Notes |
|---|---|---|
| `orgs` | Organization | Settings: late-cancel window, booking horizon, minimum notice, salon WhatsApp number |
| `users` | User (identity part) | Email (unique, lower-case), password hash, display name. Not tenant-scoped: one person, one login |
| `memberships` | User (role part) | `user_id`, `org_id`, `role`, `active`. **One membership per user in the MVP** (`UNIQUE(user_id)`), so a user belongs to exactly one organization (ADR-03) |
| `branches` | Branch | Timezone, area names, address, map link, phone; archived, never deleted |
| `branch_access` | BranchAssignment | Which branches a membership may use. For stylists it also lists where they may have shifts |
| `staff` | User with role Stylist | The **bookable** person: one row per stylist membership; `appointments.staff_id` points here |
| `services` | Service | Duration 5–600 min, buffer 0–60 (Should), price, bookable on WhatsApp, active |
| `shifts` | Shift | Weekly: staff, branch, ISO weekday, start and end time |
| `customers` | Customer | `UNIQUE(org_id, phone_e164)`; digits-only E.164; WhatsApp opt-in time |
| `appointments` | Appointment | UTC times, status, source, price snapshot, cancel / mark / reschedule fields, the two exclusion constraints |
| `login_attempts` | (new) | Global: one row per sign-in attempt or customer lookup (`kind`), for the delay rules (audit B3) |
| `slot_tokens` | Slot token (PRD §9.5 rule 8) | One row per listed slot: searched_by, branch, staff, service, start, `expires_at = $real_now + 10 min`, `used_at`, `appointment_id` (set when used, audit R4); single use (audit A4) |
| `appointment_events` | AppointmentEvent | Append-only history; one row per state change, numbered by `seq` per appointment (audit R5); a move's optional note is stored here |
| `branch_hours`, `branch_closures`, `staff_absences` | BranchWeeklyHours, BranchClosure, Absence | Needed by checks 3–5 and the "working hours" screen |
| `style_notes`, `style_photos`, `photo_consents`, `reviews`, `message_log`, `chat_sessions`, `access_denied_log`, `session` | StyleRecord, StylePhoto, PhotoConsent, Review, MessageLog, ChatSession, AccessDeniedLog, (session store) | Shown in the ERD; photos, reviews and the chat are Tier D/E (PRD §17) |

**Two small refinements to the PRD model (no rule changes):** (1) User is split into `users` + `memberships` + `staff` to match the brief's table list (ADR-03). (2) Appointments keep only `rescheduled_from_id` (unique); "rescheduled to" is found by looking up the row that points back, so the two links can never disagree.

**Key indexes** (beyond primary and unique keys): `appointments (org_id, branch_id, start_at)` for the day view; the GiST index created by `no_stylist_overlap` also serves "this stylist's **active** bookings" (it is a partial index, so it only helps queries filtered on `status IN ('booked','completed')`); `appointments (org_id, customer_id, start_at)` for "my bookings" and the WhatsApp limit; `appointment_events (appointment_id, seq)` (unique; history is listed by `seq`, so events saved at the same frozen test time keep their order — audit R5); `shifts (staff_id, weekday)`; `branch_closures (branch_id, start_date)`; `session (expire)`.

---

## 8. Error mapping

| HTTP | When | Names |
|---|---|---|
| 400 | Request shape invalid (zod) | `VALIDATION_FAILED` *(new, proposed)* with `details.fields` |
| 401 | Not signed in / session ended | — |
| 403 | Same organization, not allowed | — (logged) |
| 404 | Not found or other organization | — (logged) |
| 409 | Conflicts | `STAFF_CONFLICT`, `CUSTOMER_CONFLICT` *(new, OQ-19)*, `INVALID_STATE_TRANSITION`, `DUPLICATE_PHONE`, `SHIFT_OVERLAP`, `REVIEW_ALREADY_SUBMITTED` |
| 422 | Scheduling / time / consent rules | PRD §12 list + `WHATSAPP_BOOKING_LIMIT` *(new, OQ-19)*, `STAFF_NOT_ASSIGNED_TO_BRANCH` *(new)*, `MOVE_AFTER_START` *(new, audit A1)* |
| 500 | Bug | Generic message; details only in the server log. A CHECK error (`23514`) means a rule was missed in the app layers, so it is a logged 500 on purpose. Database errors are mapped first: `23P01` and `23505` by constraint name; `40P01`/`40001` → `409`, **per operation**: `STAFF_CONFLICT` when booking or moving (§6.3), `INVALID_STATE_TRANSITION` for cancel, no-show and complete (§6.5) |

One error shape for everything: `{ "error": "<NAME>", "message": "<plain text>", "details": { … } }` (PRD §38.0). The five new names need founder approval (§12).

---

## 9. Security and privacy (prototype)

- **Fictional data only**, locally and online. The seed refuses to run on a database whose name lacks `dev`, `test` or `demo`; the demo also needs `--confirm-demo`.
- Secrets only in `.env` (git-ignored) and Vercel settings; none in the repository or documents.
- Passwords: bcrypt hashes only; never logged. Sign-in delay after 5 failures in 10 minutes, counted from the `login_attempts` table (Must online, SEC-15).
- Customer lookup by exact phone only, in the request body (never in URLs or logs); no "list all customers" endpoint.
- Money is labelled **booked value (not collected)** everywhere; there is no payment data.
- **WhatsApp (D10-R2, needs Razeen's OK, F10):** until the online milestone the code has no provider credentials and makes no outbound calls (AC-20). Then Meta's access token and app secret live only in `.env` and Vercel settings; messages go only to the up-to-5 team numbers registered on Meta's test number; the webhook route accepts only calls with a valid `X-Hub-Signature-256` signature, checked on the **raw** request body before JSON parsing, with a constant-time compare (audit S1); each Meta message id is handled once (`whatsapp_inbound`, audit S2); only numbers on the server's own allowed-senders list get an answer (audit S3); consenting team members' real numbers are stored in the demo database only and removed by re-seeding; raw message bodies are never logged. It is the one route exempt from the `Origin` check, because Meta calls it, not a browser.
- **JSON-only exception:** the photo upload route accepts `multipart/form-data` (PRD §38.6); the `Origin` check still applies (audit R7).

---

## 10. How to verify this design

**Run by the developer on 2026-11-20 on PostgreSQL 19.0** (docs/evidence/db-proof-2026-11-20.sql): steps 2, 3, 4 and the customer rule behaved as expected — output saved in docs/evidence/db-proof-2026-11-20.txt. Step 5 (two windows) was reported by the developer ("window B waited until A committed"); its output was not saved. Step 1 (diagram render) was done by the AI assistant (`docs/evidence/mermaid-render-round3-2026-11-20.md`).

These are **checks to run on Day 5**, not results. Record the real output in the daily report.

1. **Render the diagrams:** open `salon-erd.mmd` in the Mermaid Live Editor or VS Code's Mermaid preview → it draws without errors.
2. **Overlap guarantee:** in `psql` on `salon_dev`, create the extension and a minimal `appointments` table with `no_stylist_overlap`; insert ST2 14:30–15:15, then ST2 15:00–15:45 → expect `ERROR: conflicting key value violates exclusion constraint "no_stylist_overlap"` (SQLSTATE `23P01`). Then insert ST2 15:15–16:00 → succeeds (back-to-back).
3. **Tenant FK guarantee:** insert an appointment whose `org_id` is Demo Salon but whose `branch_id` belongs to Other Salon → expect a foreign-key error (`23503`).
4. **Cancelled frees the slot:** update the 14:30 row to `cancelled`, then insert ST2 14:30–15:15 for another customer → succeeds. (Corrected 2026-11-20: the earlier text booked 15:00–15:45, which would overlap step 2's 15:15–16:00 row and fail.)
5. **Two at once:** open two `psql` windows, `BEGIN` in both, insert the same stylist time in both, `COMMIT` both → exactly one succeeds (the second waits, then fails with `23P01`).

---

## 11. Findings while designing (to fix in the PRD, with Razeen's OK)

| # | Finding | Proposed fix |
|---|---|---|
| F1 | PRD §21.1 says the session "stores organization, role and branch list"; audit fix A5 changed this to `user_id` only | Update §21.1 wording |
| F2 | PRD §12 has no error name for malformed requests | Add `400 VALIDATION_FAILED` |
| F3 | OQ-19 default (approval reported, evidence pending) promised two error names | Add `409 CUSTOMER_CONFLICT`, `422 WHATSAPP_BOOKING_LIMIT` |
| F4 | No error for a shift at a branch the stylist has no access to | Add `422 STAFF_NOT_ASSIGNED_TO_BRANCH` |
| F5 | User split into `users` / `memberships` / `staff`; single `rescheduled_from_id` link | Note in PRD §7 as a physical-design refinement |
| F6 | PRD §8 forbids moving a started booking but names no error for it | Add `422 MOVE_AFTER_START` (audit A1) |
| F7 | Story AC-10.1 checks `rescheduled_to_id`, which F5 drops | Reword AC-10.1: "the new row has `rescheduled_from_id` = the old id, and the old row is `rescheduled`" |
| F8 | Day 4 adds small things the PRD does not have: upper limits on settings (late window 1–168 h, horizon 1–60 days, notice 0–240 min, buffer 0–60 min, service name 1–60 characters); `services.active`; `appointments.note`; `GET /api/setup/status`; `GET /api/absences`; the W2 rule "booking is switched on when setup steps 2–6 are done" | Approve or drop each one |
| F9 | Further changes from the audits, each to approve or drop: owner-set one-time password, `must_change_password` and `POST /api/auth/change-password` (PRD §38.4 says seed-only passwords); shifts saved per branch (`PUT /api/branches/:branchId/staff/:stylistId/shifts` instead of `POST/PUT /api/shifts`); `/api/slots` gains `branch_id` and answers `400/403`; `include_inactive` on the day view; three new Needs-action reasons (`outside_hours`, `outside_shift`, `no_branch_access`); unique branch names per salon; 12-character minimum password; deadlocks answered as `409`; moves are same-branch only; a moved booking is recorded as Desk; "WhatsApp bot" shown as creator; 12-hour idle session (PRD says "to be agreed"); 30 customer lookups per 10 minutes counted in `login_attempts`; `setup_complete` in `/api/auth/me`; changing a password ends that user's other sessions; a duplicate service name answers `409` without an error name; `details.already_booked`; `STAFF_NOT_ASSIGNED_TO_BRANCH` also used when moving a booking; `GET /api/shifts?stylist_id=`; the 15-minute grid answered as `400 VALIDATION_FAILED` after check 2 (audit R8) | Approve or drop each one |
| F10 | **Decisions made by the developer after the audits (2026-11-20):** **R-1** branch managers control their own branch completely (opening hours, closures, staff — receptionists and stylists only); services, prices, salon settings and creating branches stay owner-only (changes PRD §6). A branch manager may also record an absence for a stylist shared with another branch, after a warning that lists the other branch's affected bookings (R-1a, 2026-11-23). **DB-1** the laptop runs PostgreSQL 19 instead of 17 (same features for our design; Neon on the nearest version). **S-1** the demo salon has five branches: East (Eastville, Mon–Sat 09:00–19:00) and West (Westend, Tue–Sun 10:00–20:00) added with BM-East, BM-West, ST4, ST5 and rows E01–E03, W01–W02; North, Central and South rows and the §30.8 numbers unchanged (changes PRD §30). **D10-R2** WhatsApp becomes real through Meta's WhatsApp Cloud API free test number (team numbers only) instead of simulated only (changes PRD D10, §4, §13, AC-20). **C1** the simulator is for the owner and branch managers, locked to their own salon's number | Approve or change each one |

---

## 12. Founder sign-off requested (before any implementation)

Razeen, please approve, change or reject each item. **No feature code will be written until this is signed.**

- [ ] Wireframes W1–W12, including the mobile booking steps (`docs/design/salon-wireframes.md`)
- [ ] Stack kept as React + Vite + Express (JavaScript) instead of the brief's suggested Next.js + TypeScript (ADR-01)
- [ ] Authentication: email + password, server sessions in PostgreSQL, no password reset in the MVP (ADR-02)
- [ ] Table design and tenant isolation by `org_id` + composite foreign keys, no RLS in the MVP (ADR-03, ADR-04, ERD)
- [ ] Booking strategy: exclusion constraints for stylist and customer overlap, READ COMMITTED transactions (ADR-05, §6)
- [ ] API contracts (`salon-api-contracts.md`) including the five new error names (F2–F4, F6)
- [ ] PRD corrections and additions **F1–F10** (§11) — approve or drop each one
- [ ] Confirm whether you approve D8–D15 and the OQ defaults (the developer reported your approval on 2026-11-20)
- [ ] **The UI prototype made before this sign-off** (`salon-app/client`, fake data only, no back end): keep as a design preview / change / throw away

Signed: ______________________ (Razeen)   Date: __________

---

## 13. Architecture decision records (ADRs)

Each ADR has five one-line fields. **Status** for all: *Proposed on Day 4 (2026-11-20) — awaiting Razeen's sign-off* (§12), unless the line says otherwise.

### ADR-01 Keep React + Vite + Express (JavaScript), not Next.js + TypeScript
- **Status.** Proposed; builds on PRD D8 / OQ-8 (approval reported 2026-11-20, written evidence pending).
- **Context.** The Day 4 brief recommends Next.js + TypeScript; the developer knows basic React and JavaScript only and has six build days.
- **Decision.** Keep the PRD stack: React + Vite screens, Express server, JavaScript everywhere.
- **Alternatives.** Next.js + TypeScript (one framework, natural on Vercel, but two new technologies at once and PRD Part III rewritten); TypeScript only (adds a build step and new errors to learn now).
- **Consequences.** No compile-time types — covered by zod at the API boundary and by tests; revisit TypeScript after the MVP.

### ADR-02 Email + password with server-side sessions
- **Status.** Proposed.
- **Context.** Staff need to sign in; access must stop the moment the owner removes it; the online demo runs on Vercel, where server memory is not kept.
- **Decision.** `express-session` + `connect-pg-simple` (sessions in PostgreSQL) + `bcryptjs`; the session holds only `user_id`; `trust proxy` online; sign-in delay counted in `login_attempts`.
- **Alternatives.** Tokens (JWT) kept in the browser (hard to cancel, easy to store unsafely); a hosted sign-in service (another account and integration).
- **Consequences.** Removing access works on the next request; sign-out is real; one extra table for sign-in attempts.

### ADR-03 Split `users`, `memberships` and `staff`
- **Status.** Proposed.
- **Context.** The brief asks for `orgs`, `memberships`, `staff`; the PRD has one `User` entity with org and role.
- **Decision.** `users` = login; `memberships` = role in one organization; `staff` = bookable stylist. One membership per user in the MVP.
- **Alternatives.** One `users` table with org and role (simpler, but does not give the brief's tables and mixes login with tenancy).
- **Consequences.** One extra join per request; "one person in two salons" later only needs the one-membership rule lifted.

### ADR-04 Tenant isolation: `org_id` everywhere + composite foreign keys (no RLS yet)
- **Status.** Proposed.
- **Context.** Two salons share one database; a user must never see or link to the other salon's rows.
- **Decision.** `org_id` on every tenant table; `UNIQUE (org_id, id)` on parents; every reference is a composite FK `(org_id, x)`; every query filters by `org_id`; other organization → `404`.
- **Alternatives.** One database or schema per salon (heavy for a prototype); PostgreSQL row-level security (strong, but hard to debug with pooled connections).
- **Consequences.** The database refuses cross-salon links even if the app has a bug; reads still depend on the app, so the PRD §25 permission tests are mandatory; RLS becomes a pilot step.

### ADR-05 No double booking: PostgreSQL exclusion constraints
- **Status.** Proposed; requires `btree_gist` — enabled and shown working on the laptop (PostgreSQL 19, developer's run 2026-11-20, §10); on Neon **to be checked** when going online.
- **Context.** Two receptionists (or the desk and WhatsApp) can press Book for the same stylist at the same moment.
- **Decision.** `no_stylist_overlap` and `no_customer_overlap` constraints; app checks first for friendly messages; READ COMMITTED transactions; `23P01` mapped by constraint name, deadlocks mapped to `409`.
- **Alternatives.** App-only check (two requests can both pass); locking the stylist row on every booking (works, but every code path must remember it); SERIALIZABLE (needs retry logic).
- **Consequences.** Double booking is impossible across doors and branches; one database feature to learn.

### ADR-06 Final states never change; reschedule = new row; history only grows
- **Status.** Proposed; matches PRD §8 and D2.
- **Context.** Weekly numbers must be honest and every change explainable; staff make mistakes.
- **Decision.** `booked → completed | cancelled | no_show | rescheduled`; final states frozen; a move writes a new linked row; every change adds an `appointment_events` row; no deletes; moves only before the start.
- **Alternatives.** Edit the booking in place (loses history, breaks the weekly counts); allow deleting mistakes (no audit trail).
- **Consequences.** AC-04 and AC-07 are provable; a mistaken outcome is corrected with a note (OQ-20), not by editing.

### ADR-07 Store UTC, show branch-local time, control "now" in tests
- **Status.** Proposed.
- **Context.** Each branch has its own timezone; tests need a fixed "now".
- **Decision.** `timestamptz` (UTC) in the database; branch IANA timezone; Luxon for conversion; two times from the `clock` module, both passed into SQL: `$now` for booking rules (fixed by `APP_CLOCK` in tests) and `$real_now` for security windows (token expiry and use, sign-in counting, clean-up), never fixed. History is ordered by a per-booking sequence number, so a frozen test clock cannot shuffle it (audits M4, R5).
- **Alternatives.** Store local times (breaks when a branch is in another timezone); use the database's `now()` (tests cannot control it).
- **Consequences.** Correct times everywhere; repeatable tests; every rule query passes `$now` explicitly and every security window uses `$real_now`.

### ADR-08 Plain SQL and numbered migrations, no ORM
- **Status.** Proposed.
- **Context.** The key rules (exclusion constraints, composite keys) are PostgreSQL features; the developer is learning SQL.
- **Decision.** `pg` with parameterised SQL; migration files `001_…sql`, `002_…sql` run in order.
- **Alternatives.** An ORM such as Prisma or Sequelize (hides the SQL and needs workarounds for exclusion constraints); a query builder such as Knex (another layer to learn).
- **Consequences.** What runs is exactly what this document shows; more SQL is written by hand.

### ADR-09 Develop on the laptop, demo on Vercel + Neon
- **Status.** Proposed; builds on PRD D15 (approval reported 2026-11-20, written evidence pending).
- **Context.** Razeen wants the demo reachable from anywhere; the budget is zero.
- **Decision.** Development and tests local; online demo on Vercel (screens + Express as functions) and Neon PostgreSQL in Singapore, fictional data only, private demo logins.
- **Alternatives.** Render free plan (slow wake-up, database expires); laptop + tunnel (depends on the laptop being on); Cloudflare (no PostgreSQL).
- **Consequences.** Free and quick to wake; small server changes (export the app, `trust proxy`, sessions and sign-in attempts in the database); Vercel free-plan terms to confirm.

### ADR-10 Prices as numbers, always "booked value (not collected)"
- **Status.** Proposed.
- **Context.** The summary must never look like money actually received; there are no payments in the MVP.
- **Decision.** `numeric(10,2)` in the database, rupees as numbers in the API; copied to `price_at_booking`; labelled "booked value (not collected)".
- **Alternatives.** Integer paise (exact, but every screen must convert); no price at all (the summary would lose the booked value the PRD asks for).
- **Consequences.** Price edits never change past bookings; nobody can mistake the figure for revenue.

### ADR-11 Validate in three layers
- **Status.** Proposed.
- **Context.** Bad input, broken rules and two simultaneous requests are three different problems.
- **Decision.** zod at the API boundary (`400`) → `bookability` rules (`409` / `422`) → database constraints (the final guarantee).
- **Alternatives.** Database only (unfriendly errors); app only (races and bugs get through).
- **Consequences.** Clear messages for staff and a database that stays correct even if the first two layers have a bug.

---

## Appendix 1. Glossary (in salon terms)

| Term | What it means here | Salon story |
|---|---|---|
| Tenant / organization (`org_id`) | One salon company and all its data | Demo Salon Co. and Other Salon Ltd. share one building but have separate locked filing cabinets |
| Composite foreign key | A link that must match both the salon and the record | A booking card can only point to a stylist **from the same salon's** staff list |
| Exclusion constraint | A database rule that refuses overlapping time ranges | The appointment book itself refuses to write two clients into ST2's 15:15 slot |
| `'[)'` range | Start included, end not | 14:30–15:15 and 15:15–16:00 can sit back to back |
| `btree_gist` | The PostgreSQL add-on that makes the rule above possible | The special ruling on the appointment book's pages |
| Transaction | Several changes saved together, or none | Moving a booking crosses out the old line and writes the new one in one go |
| READ COMMITTED / SERIALIZABLE | How strictly the database isolates people working at the same time | We use the normal setting; the appointment book's rule already stops double booking |
| `FOR UPDATE` / `FOR NO KEY UPDATE` lock | "I'm editing this row, wait your turn" (the second kind still lets new bookings point at the row) | Two receptionists can't both cancel the same booking at once |
| `23P01`, `23505`, `40P01` | Database error codes: overlap, duplicate, deadlock | The book's "slot taken", "already on file" and "two people grabbed the same page" messages |
| Session / cookie | How the server remembers who is signed in | The staff badge the server checks at every door |
| `trust proxy` | Telling Express that Vercel handled HTTPS | Trusting the security guard at the building entrance |
| Slot token | A one-time ticket for a listed free slot | A numbered queue ticket: one use, for that slot only, expires in 10 minutes |
| RLS (row-level security) | A database feature that hides other tenants' rows automatically | An extra lock on each cabinet drawer — planned for a pilot, not now |
| E.164 | Phone number format `+919000000003` | One way of writing every number, so the same customer is always found |
| IANA timezone | Names like `Asia/Kolkata` | Each branch's wall clock |
| zod | A library that checks the shape of each request | The receptionist checking the form is filled in before taking it |
| ADR | Architecture decision record | A short note of why we chose something, so it can be changed later with full context |
| `$now` / `$real_now` | The rule clock (can be frozen for tests) and the real clock (never frozen) | A practice clock on the wall for training days, and the real clock that decides when a queue ticket expires |
| `23514`, `40001`, `25P02` | Database codes: a CHECK rule broke; two transactions clashed; "this transaction already failed, start again" | The book refusing a line that breaks its own rules; two people editing the same page; "start a new page" |
| Pooled link | A shared set of database connections (Neon's `-pooler` address) | A shared phone line with several handsets |
| HttpOnly / SameSite cookie | The sign-in badge can't be read by page scripts and isn't sent from other websites | A badge that only the door reader can see |
| `Origin` check / `415` | Only our own screens may send changes; only JSON is accepted | The desk only takes forms handed over at its own counter, on its own paper |
| GiST | The kind of database index behind the exclusion constraint | The page ruling that lets the book spot overlapping times |
| Migration | A numbered file that changes the database structure | A numbered instruction sheet for re-arranging the filing cabinets |
| ORM | A library that writes SQL for you (not used, ADR-08) | A secretary who rewrites your notes — we write them ourselves |
| helmet | Sets safe browser headers on every reply | The standard locks on every door |
| Vite / Tailwind | The tool that runs the screens / the styling library | The workshop and the paint |
| Luxon | Library for dates, times and timezones | The branch wall clocks, all set correctly |
| bcrypt | Turns a password into a one-way fingerprint | We keep a fingerprint of the key, never the key |
| Webhook | Meta calling our server when a customer sends a WhatsApp message | The front-desk phone ringing when a customer calls |
| Meta test number | A free WhatsApp business number from Meta that can message up to 5 registered numbers | A practice phone line that only rings team members |

## Appendix 2. Code legend

| Code | Meaning | Where |
|---|---|---|
| D1–D15 | Product decisions | PRD decision register; D8–D15 approval reported, evidence pending |
| OQ-x | Open questions with defaults | PRD §18, Appendix E |
| US-x / AC-x | User stories / acceptance criteria | Stories file / PRD §10 |
| BR-x | Business rules | PRD §23 |
| PT-x | Permission tests | PRD §25 |
| SC-x | Day 2 scenarios | PRD §17 |
| SEC-x | Security requirements | PRD §29.4 |
| A1–A10, B, C, D (PRD) | PRD audit fixes of 2026-11-20 | PRD Appendix F |
| A1–A4, B1–B17 (Day 4) | Day 4 design audit findings | `docs/design-audit-2026-11-20.md` |
| A1–A4, M1–M12 (Day 4) | Day 4 design audit round 2 findings | `docs/design-audit-2-2026-11-20.md` |
| C1, R1–R10 (Day 4) | Day 4 design audit round 3 findings | `docs/design-audit-3-2026-11-20.md` |
| R-1, S-1, D10-R2 | Developer decisions after the audits (roles, five branches, real WhatsApp via Meta) | `project-docs/decisions.md`, F10 |
| F1–F10 | PRD corrections and additions that need Razeen's decision | §11 above |
| W1–W12 | Wireframe screens | `docs/design/salon-wireframes.md` |
| O, BM, R, ST | Owner, Branch manager, Receptionist, Stylist | everywhere |
