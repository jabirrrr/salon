# Day 4 design audit — 2026-11-20

| Field | Value |
|---|---|
| Audited | `docs/design/salon-wireframes.md`, `docs/architecture/salon-architecture.md`, `salon-erd.mmd`, `salon-api-contracts.md`, `docs/daily-reports/day-04.md`, `scripts/check_day04_design.py` |
| Method | Three independent AI reviewers, read-only: (1) technical — SQL, transactions, sessions on Vercel/Neon; (2) consistency with the PRD, seed and user stories; (3) brief compliance, honesty, check-script strength. Key findings were then re-checked against the PRD text by the assistant |
| Status | **All findings (A, B, C, E) addressed on 2026-11-20** (see Fix record). Items needing Razeen's decision are listed as F1–F8 in the architecture document §11 |

**Why the check script (46/46) missed these:** most of its checks look for words being present, not for whether the design is right. Section E lists the weak checks.

**What is solid (reviewers agree):** both exclusion constraints are valid PostgreSQL 17 (btree_gist on uuid, `'[)'` ranges, partial `WHERE`); marking the old row `rescheduled` before inserting the new one works; cancel / no-show / complete are race-safe with `FOR UPDATE` + status re-check; READ COMMITTED is enough for the overlap guarantee; the core composite FKs (branch_access, staff, shifts, appointments, appointment_events) are valid; session design (only `user_id`, reload each request, regenerate at sign-in, one 401 message) is sound; UTC storage and the `is_late` formula match PRD §8; all 10 brief tables, 12 screens and the sign-off request are present.

---

## A. Critical — would break a PRD rule or fail when built — ✅ fixed 2026-11-20

| # | Finding | Where | Verified against | Fix |
|---|---|---|---|---|
| A1 | **A booking that has already started can be rescheduled.** §6.4 only checks `status = 'booked'`; W8 shows Reschedule whenever booked | arch §6.4, W8 | PRD §8 row `booked → rescheduled`: "`now < start_at`"; "Once an appointment has started, it cannot be cancelled or moved" | Check `now < old.start_at` after the lock (`422`; name to agree — PRD has none for moves); hide the button after start; add a contract test |
| A2 | **Shift "replace all" endpoint breaks branch managers.** `PUT /api/staff/:id/shifts` replaces every row and needs access to every row's branch, so BM-North can never save ST2's North shift (ST2 also works at Central) — or, if checked only on sent rows, would wipe Central's rows | API §2.2 | PRD §6 "edit a stylist's shift at a branch: BM (Asg)"; US-03 | Replace only the rows of **one branch** per request (`PUT /api/branches/:id/staff/:staffId/shifts`), or keep PRD's row-level endpoints |
| A3 | **Online sign-in would silently fail.** Cookie is `Secure` on Vercel but `trust proxy` is not in the design; Express then never sends the cookie | arch §2 | (PRD §39.10 troubleshooting mentions it; architecture does not) | Add `app.set('trust proxy', 1)` and `cookie.secure` from the environment |
| A4 | **Slot token changed without flagging.** Design: stateless HMAC with no searcher, no service, not single-use | API §2.4 | PRD §9.5 rule 8 (audit fix A4): "created and **stored** by the server (who searched, branch, stylist, start, service; valid 10 minutes, **single use**)" | Add a `slot_tokens` table (id, org, searched_by, branch, staff, service, start_at, expires_at, used_at) and consume it in the booking transaction |

## B. Major — ✅ fixed 2026-11-20

| # | Finding | Where | Fix |
|---|---|---|---|
| B1 | **Tenant FKs incomplete.** Single-column FKs on `created_by`, `cancelled_by`, `marked_by`, `actor_membership_id`, `updated_by`, `recorded_by`, `rescheduled_from_id`, `actor_customer_id`, and the FKs in `style_notes`, `photo_consents`, `style_photos`, `reviews`, `message_log`, `chat_sessions`. Contradicts ERD rule 2 / arch §4 layer 3 | ERD, arch §4 | Make each `(org_id, x) REFERENCES parent (org_id, id)`; nullable columns are fine (MATCH SIMPLE) |
| B2 | **Approval stated too strongly.** Headers say "reported approved", but other lines say "approved with D8/OQ-8", "OQ-19 default (approved)", "approved default"; the PRD register still says **Proposed**. Also arch §2 says the stack was "chosen on Day 4" (it was Day 3) | arch §2, §6.2, §11 F3; API §3; ADR-01 | Use "approval reported by the developer 2026-11-20 — written evidence pending" everywhere; fix "Day 4" → "Day 3" |
| B3 | **Sign-in rate limit can't work on Vercel** (memory is per instance) | arch §9, API §1 | Add `login_attempts` table (email_lower, ip, at; index (email_lower, at)); count the last 10 minutes in SQL |
| B4 | **Deadlock and unique errors unmapped.** Two reschedules swapping one stylist's times can deadlock (`40P01`) → 500. `23505` (duplicate phone, version clash) not mapped by name | arch §6, §8 | Map `40P01`/`40001` → `409 STAFF_CONFLICT` (or retry once); map `23505` by constraint name |
| B5 | `branch_hours` CHECK `closed OR close_time > open_time` passes when times are NULL | ERD | `closed NOT NULL` and `CHECK (closed OR (open_time IS NOT NULL AND close_time IS NOT NULL AND close_time > open_time))` |
| B6 | `is_late` uses `now` in SQL while "now comes from the clock module" — SQL `now()` would bypass `APP_CLOCK` | arch §6.5 | Pass `$now` from the clock; `cancelled_at = $now` |
| B7 | **Style-note permissions wrong** in the arch table: O/BM/R shown "—" | arch §5 | PRD §6: read O, BM, R, ST (own); write O, BM, ST (own) — split the row |
| B8 | **BM-North shown with access to Central** in W3 | W3 | Seed §30.3: BM-North = North only; use O1 or North only |
| B9 | **Reschedule reason made free text and optional** | W9, API, ERD | PRD §24.14: required, `customer` or `salon_initiated`; add CHECK; keep a separate free-text note |
| B10 | **Unflagged renames:** `stylist_id` → `staff_id` in requests, `name` → `display_name`, money as strings, `booked_value_not_collected` → `booked_value` | API | Keep PRD names in the API (`stylist_id` may map to `staff.id`), or list each in F5 for sign-off |
| B11 | **Slot search keys** miss address and map link | API §2.4 | AC-19.3 / AC-25.5: branch, stylist label, start, end, address, map link, slot token |
| B12 | **Seed hours wrong in examples:** W5 shows Central Mon open / Sun closed / 19:00; API day view North closes 19:00; W6 shades 19:00 as "closed" | W5, W6, API §2.3 | Seed §30.2: North and Central Tue–Sun 10:00–20:00, Monday closed; 19:00–20:00 is "off shift" for ST2 |
| B13 | **Mobile booking incomplete:** no new-customer step, no error state (slot taken, duplicate phone, no free times), no note field | W7 mobile | Add Step 1b "Not found → name → Create customer" and a Step 4 error frame with "Pick another time" |
| B14 | **ADRs lack per-ADR fields:** one blanket status; only ADR-01 has Context; ADR-06, 07, 08, 10, 11 have no Alternatives | arch §13 | Five one-line fields per ADR: Status / Context / Decision / Alternatives / Consequences |
| B15 | **Hard for the founder to read:** ~1,180 lines; jargon (GiST, tstzrange, 23P01, READ COMMITTED, composite FK, HMAC, RLS, E.164…) unexplained; codes without legend | all | One-page founder summary at the top of the architecture doc + salon-story glossary + code legend |
| B16 | `POST /api/staff` creates a login with **no way to set a password** (no reset in MVP) | API §2.2 | Owner sets a one-time initial password on creation, changed at first sign-in (or define a seed-only path) |
| B17 | **Check script too weak** (see E) | script | Strengthen as listed in E |

## C. Minor — ✅ addressed 2026-11-20

- Locks for the WhatsApp limit and shift save should be `FOR NO KEY UPDATE`, so they don't block appointment inserts (FK key-share locks).
- Session: `rolling: true` (idle expiry), `saveUninitialized: false`; use connect-pg-simple's own `session` table SQL; prune expired sessions by script (timer unreliable on serverless).
- CSRF: reject a **missing** `Origin` on POST/PUT/DELETE; allowed origin from an environment setting; return `415` for non-JSON; include login.
- Login timing: compare against a dummy bcrypt hash when the email is unknown.
- `slot_token` should not reuse `SESSION_SECRET` (moot if A4 stores tokens).
- Neon: pooled `-pooler` URL, small pool, no session-level `SET`; migrations on the direct URL.
- Time: reject non-existent local times (DST gaps) with a Luxon round-trip check; SQL weekday checks must use `start_at AT TIME ZONE branch.timezone`.
- The partial GiST index only helps queries filtered on active status — reword §7.
- Optional DB guarantees: shift overlap via `EXCLUDE … int4range(start_min, end_min)`; `(source = 'whatsapp') = (created_by IS NULL)`; new WhatsApp customer via `INSERT … ON CONFLICT DO NOTHING`.
- AC-10.1 asserts `rescheduled_to_id`, which F5 drops — reword the story or keep the column.
- Phone CHECK: ERD uses generic E.164; PRD §24.10 / BR-067 use `^\+91\d{10}$`.
- W4 "Service name 1–60 (PRD)" — not in PRD §24.9; and new upper limits (late window 1–168, horizon 1–60, notice 0–240, buffer 0–60) are unflagged.
- Closure name is "Diwali (test label)" in the seed, "Diwali (test)" in the design.
- W8 header says "Desk" while its history says WhatsApp (N04 is WhatsApp).
- W7 error shows a 15:15–16:00 clash for a 16:00 request (back-to-back is allowed); use 15:30 as in the API.
- Wireframe verification walk-through has R-Central cancelling at North (no access) and invents a booking.
- Unflagged additions: `services.active`, `appointments.note`, `GET /api/setup/status`, `GET /api/absences`, the W2 "booking switched on" gate; dropped: "booker at another branch sees busy only" on `GET /api/appointments/:id`.
- ERD `branches ||--|{ branch_hours` says "at least one", but a new branch has none until setup.
- Desktop wireframe boxes have ragged right edges (W3–W6).
- Report draft says "Done" for everything — "Drafted, awaiting sign-off" is more accurate. ADR-05 "checked on Day 5" reads as done → "to be checked on Day 5".
- Mermaid render: the assistant did render all three diagrams with Mermaid 11.4.1 in the browser this session (result: erd ok, arch0 ok, wf0 ok), but no evidence file was saved — save a screenshot, or rely on the developer's own Day 5 check.

## D. Reviewer claims adjusted on verification

| Claim | Adjustment |
|---|---|
| "Approval of D8–D15 treated as approved" was rated Critical | Lowered to Major (B2): the developer did report the approval on 2026-11-20; the problem is wording and missing evidence, not a broken rule |
| "The ERD has not been rendered" | It was rendered in this session (see Minor list); only the saved evidence is missing |

## E. Check-script weaknesses (B17) — ✅ fixed 2026-11-20

| Check | Problem | Fix |
|---|---|---|
| "No claim that anything was built or tested" | Skips the daily report and ERD; misses "has been", "ran", "rendered", "verified", "approved", "installed", "passed" | Scan all files; wider word list; allow lines that say "not" / "to be" |
| "org_id never accepted" | Passes if the two words appear anywhere | Look for the exact convention row |
| "Mobile booking layout" | Only checks two phrases | Require customer lookup, new customer, service, stylist, time, confirm and an error frame inside W7 mobile |
| "ADRs present" | Counts headings only | Require Status / Context / Decision / Alternatives / Consequences per ADR |
| Isolation / FK / index checks | Count markers, satisfied by one example | Check every `_id` column (except `id`) on tenant tables is described as `(org_id, …)` |
| Phone and "revenue" checks | Miss bare 10-digit numbers; `not` matches "note"; skip report and ERD | Tighten regexes; scan all files |
| Error names | Names inside wireframe boxes `(STAFF_CONFLICT)` not checked | Also match `\(([A-Z_]{6,})\)` |
| Seed values | Nothing checks hours, names or permissions against PRD §30/§6 | Add checks for branch hours, closure name, BM branches |
| Crash on missing heading | `.index()` raises instead of printing FAIL | Use `find()` and fail cleanly |

## Recommended order

1. Fix **A1–A4** (rules and the online sign-in).
2. Fix **B1–B16** (one editing pass; B2 and B10 are wording/naming).
3. Strengthen the check script (E) so these mistakes are caught next time.
4. Then send the Day 4 pack to Razeen for sign-off.

## Fix record (2026-11-20)

| # | What changed | Files |
|---|---|---|
| A1 | Reschedule checks `$now < old.start_at` after the lock; new error `422 MOVE_AFTER_START` (5th new name, finding F6); W8 shows Reschedule only before the start; W9 rule added; contract test added | architecture §6.4, §8, §11, §12; API §2.5, §3, §4; wireframes W8, W9 |
| A2 | Shifts saved per branch: `PUT /api/branches/:branchId/staff/:staffId/shifts` replaces only that branch's rows; other branches read only but still checked for `SHIFT_OVERLAP`; W5 redrawn; two contract tests added | API §2.2, §4; architecture §6.6; wireframes W5 |
| A3 | `trust proxy` and environment-based `Secure` cookie added to the authentication table | architecture §2; API §1 |
| A4 | New `slot_tokens` table (searched_by, branch, staff, service, start, expires_at, used_at); the booking transaction consumes the token with `UPDATE … WHERE used_at IS NULL AND expires_at > $now … RETURNING`; rollback leaves it unused | ERD; architecture §3, §6.3, §7; API §2.4 |

**Checks after the fixes (run by the AI assistant, not yet by the developer):** `check_day04_design.py` now has 51 checks (5 new ones for A1–A4) — **51/51 passed**. The new A1 and A3 checks were run against the pre-fix architecture file and correctly fail there. The ERD (now with `slot_tokens`) and both flowcharts were re-rendered with Mermaid 11.4.1 in the browser: all three drew without errors. Backups of the pre-fix files: `day-04/backup/*.before-audit-critical`.

### Major fixes (2026-11-20)

| # | What changed |
|---|---|
| B1 | All 21 single-column references in the ERD are now composite `(org_id, x)` foreign keys (who-did-it columns → `memberships (org_id, id)`); isolation rule 2 and architecture §4 say so |
| B2 | Approval wording everywhere: "approval reported by the developer on 2026-11-20, written evidence pending"; stack chosen on **Day 3** |
| B3 | New global `login_attempts` table; sign-in delay counted in SQL (works on Vercel) |
| B4 | `40P01`/`40001` → `409 STAFF_CONFLICT`; `23505` mapped by constraint name |
| B5 | `branch_hours`: `closed NOT NULL` and a CHECK without the NULL hole |
| B6 | Cancel / no-show / complete use `$now` from the clock module, never SQL `now()` |
| B7 | Permissions table: separate rows for own schedule, reading and writing style notes (as PRD §6) |
| B8 | W3 example is the owner (all branches); BM-North sees North only |
| B9 | Reschedule reason is required `customer` or `salon_initiated`, with a separate note (W9, API, ERD CHECK) |
| B10 | API uses PRD §38 names: `stylist_id`, `name`, money as numbers, `booked_value_not_collected`; a convention row explains `stylist_id` = `staff.id` |
| B11 | Slot search returns exactly the AC-19.3 keys (branch, stylist, start, end, address, map_url, slot_token) |
| B12 | Seed hours: North and Central Tue–Sun 10:00–20:00, Monday closed (W5, W6, API); closure name "Diwali (test label)" |
| B13 | Mobile booking: new-customer step, duplicate phone, slot just taken, no free times, note field, booked-value label |
| B14 | All 11 ADRs rewritten with Status / Context / Decision / Alternatives / Consequences |
| B15 | One-page founder summary at the top of the architecture document; glossary in salon terms; code legend |
| B16 | Owner sets a one-time password for new staff; `must_change_password`; `POST /api/auth/change-password` |
| B17 | Check script: 61 checks. Rewritten: honesty scan over all files incl. the report and ERD; exact org_id convention row; full mobile booking parts; ADR fields; composite FK on every reference; phone and "revenue" patterns over all files; error names inside wireframe boxes; seed hours, closure name, BM-North branches, reschedule reason, slot keys; no crash when a heading is missing |

**Checks after the major fixes (run by the AI assistant, not yet by the developer):** `check_day04_design.py` **61/61 passed**. The same script run against the pre-audit files (backups `*.before-audit-critical`) gives **44/61**, so the new checks catch the old mistakes. The ERD (now with `login_attempts`) and both flowcharts were re-rendered with Mermaid 11.4.1 in the browser: all three drew without errors. Backups of the files before the major fixes: `day-04/backup/*.before-audit-major`.

### Minor fixes (2026-11-20)

| Minor item | What changed |
|---|---|
| Locks | WhatsApp-limit and shift-save locks are `FOR NO KEY UPDATE` (they no longer hold up bookings); explained in §6.3 and the glossary |
| Sessions | `rolling: true`, `saveUninitialized: false`; session table from connect-pg-simple's own SQL (`timestamp(6)`); clean-up by a maintenance script |
| Cross-site requests | JSON required (else `415`), `Origin` must equal `APP_ORIGIN` and a missing one is refused, sign-in included (architecture §2, API §1) |
| Login timing | Dummy bcrypt compare for unknown emails |
| Slot token secret | Resolved by A4: tokens are stored rows, not signed strings |
| Neon connections | Pooled link for the app, small pool, no session `SET`; direct link for migrations (architecture §2) |
| Time | Non-existent local times refused (Luxon round-trip); SQL uses `AT TIME ZONE branch.timezone`; 15-minute grid enforced in the app only (§6.7) |
| GiST wording | §7 says the partial index helps only queries on active bookings |
| Extra guarantees | CHECK `(source = 'whatsapp') = (created_by IS NULL)` and `marked_at` CHECK in the ERD; new WhatsApp customer via `INSERT … ON CONFLICT DO NOTHING`; shift-overlap exclusion constraint listed as optional, decide on Day 5 (§6.6) |
| AC-10.1 | New finding F7: reword the story (it checks the dropped `rescheduled_to_id`) — needs Razeen's OK, the Day 3 stories file is not edited here |
| Phone CHECK | `^\+91[0-9]{10}$`, as PRD §24.10 / BR-067 |
| Unflagged limits and additions | New finding F8 lists them for approval; W4 and API mark them "new, proposed" |
| Closure name | Done in B12 |
| W8 source | Header now "North · WhatsApp" (N04) |
| W7 example | Request at 15:30 (clashes with 15:15–16:00); back-to-back 16:00 would be allowed |
| Walk-through | Uses seed people and permissions: BM-North cancels Karthik's N04 for the customer; notes it is a practice run |
| "Busy only" | `GET /api/appointments/:id` row says a booker at another branch sees busy only |
| ERD cardinality | `branches ||--o{ branch_hours` (none until set up) |
| Ragged boxes | All wireframe boxes straightened (5 lines; 2 shortened by hand); new check "Wireframe boxes are straight" |
| Report wording | "Done" → "Drafted, awaiting sign-off" |
| Mermaid evidence | Re-rendered after each fix batch; results recorded in this file |

**Checks after the minor fixes (run by the AI assistant, not yet by the developer):** `check_day04_design.py` now has **62 checks — 62/62 passed**. The new box check fails on the pre-minor wireframes, as it should. ERD and both flowcharts re-rendered with Mermaid 11.4.1: all three drew without errors. Backups: `day-04/backup/*.before-audit-minor`.
