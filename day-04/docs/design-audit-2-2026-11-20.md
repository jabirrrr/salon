# Day 4 design audit — round 2 (2026-11-20)

| Field | Value |
|---|---|
| Audited | The Day 4 files after all round-1 fixes (`design-audit-2026-11-20.md`) |
| Method | Three read-only AI reviewers: (1) checked every round-1 fix; (2) fresh technical review; (3) fresh brief/honesty review. Reviewers 2 and 3 did **not** see round 1. Key findings re-checked against the files by the assistant |
| Check script | All three reviewers ran it: **62/62** — but most findings below are in places it does not look |
| Status | **M1–M12 and the minor list addressed on 2026-11-20** with the developer's approval (see Fix record) |

**Overall:** no critical defects. All three agree the core guarantees hold in PostgreSQL 17: both exclusion constraints, composite tenant keys (nullable ones too), reschedule order, `FOR NO KEY UPDATE`, single-use slot tokens, race-safe cancel/no-show/complete, new-customer `ON CONFLICT`, the session/login design on Vercel, and the late-flag formula. No cross-branch or cross-salon permission hole was found. Approval wording (D8–D15 "reported, evidence pending") is consistent everywhere. Of the round-1 items, most are fixed; A4, B3, B9, B10, B16, B17 are only partly fixed (folded into the list below).

---

## Major

| # | Finding | Where | Fix |
|---|---|---|---|
| M1 | **Sign-off list doesn't ask Razeen about F6–F8.** §12 says "PRD corrections F1–F5"; legend says "F1–F6"; report §4 still says "four new error names" and "replace all rows" shift saving; founder summary doesn't mention F1–F8 | arch §12, Appendix 2; report §4 | §12: "F1–F8, approve or drop each"; legend F1–F8; report §4 updated (5 names, per-branch shifts, F6–F8); founder summary names the 5 errors in plain words and mentions F1–F8 |
| M2 | **Reschedule reason optional in the API** (`reason?`) but required by the ERD CHECK, W9 and PRD §38.8 → the database refuses it and the user sees a 500 | API §2.5 | `reason` required (`customer` or `salon_initiated`) + optional `note`; map any CHECK error (`23514`) to a logged 500 on purpose |
| M3 | **Moving a WhatsApp booking would break the "who created it" CHECK** `(source='whatsapp') = (created_by IS NULL)`: §6.4 never says what `source`/`created_by` the new row gets | arch §6.4 | State it: the new row gets `source = 'front_desk'` and `created_by` = the staff member (PRD §30.7 does this); the weekly "by source" count follows the new row |
| M4 | **A fixed `APP_CLOCK` would freeze security windows:** slot tokens never expire, five failed logins lock an email forever | arch §6.5, §2 | Real clock for token expiry, `login_attempts` and clean-up; `APP_CLOCK` only for booking rules |
| M5 | **Laptop vs Neon differences:** a Windows PostgreSQL uses the PC's timezone; `pg` turns `date` columns into local-midnight times (closure 30 Nov becomes 29 Nov 18:30 UTC on an Indian laptop) and returns `numeric` as text | arch §6.7 | `ALTER DATABASE … SET timezone = 'UTC'` on both; `pg` type parsers for `date` (keep as text) and `numeric` (number) |
| M6 | **Inactive or archived records can still be booked:** checks 1–7 never test `staff.active`, `services.active` or `branches.archived_at` | arch §6.3, slot search | Treat them as not found (or `422`) in the load step and in slot search |
| M7 | **Reschedule has `slot_token?` but no `branch_id`** — cross-branch moves are half-specified | API §2.5, arch §6.4 | Decide: same-branch moves only (drop `slot_token`), or add `branch_id` + the token step + permission on the new branch |
| M8 | **Which overlap error appears is luck** when one customer double-taps the same stylist and time (both constraints break; PostgreSQL reports whichever it checks first) | arch §6.2–6.3 | Create `no_stylist_overlap` first; after any `23P01`, check whether this customer already holds that exact slot → "already booked"; tests use different customers |
| M9 | **PRD changes not listed in F1–F8:** owner-set initial password, `must_change_password`, `POST /api/auth/change-password` (PRD §38.4 says seed-only password); per-branch shift endpoint; new `/api/slots` parameter and errors; `include_inactive` on the day view; three new Needs-action reasons; `UNIQUE (org_id, name)` on branches; 12-character password minimum; deadlock → `STAFF_CONFLICT`; **`PUT /api/customers/:id` (PRD §38.6) dropped** | API, arch | Add F9 (list each for approve/drop); restore `PUT /api/customers/:id` |
| M10 | **Password flow has no screens and no server rule:** W4 has no initial-password field, W1 has no "change your password" state, and the server doesn't block other requests while `must_change_password` is true | W1, W4, arch §2 | Add the field and a W1b screen; server answers `403` to everything except `/me`, change-password and logout until changed |
| M11 | **Check script still too easy to fool:** the honesty scan treats any line with "no", "if", "before", "once", "AI assistant" or "Full output:" as safe ("I deployed the app, no errors." passes) and misses "approved", "signed off", "rendered", "works", "live"; phone-width check only looks at lines that are already 37 wide; reschedule-reason check skips the API; revenue check misses "sales"/"income" | script | Narrow the safe list to whole negations; add approval verbs; "Full output:" must be followed by a code block; measure every mobile frame; include the API in the reason check |
| M12 | **Two claims in the report have no saved evidence:** "rendered with Mermaid 11.4.1 … no errors" and "44/61 on the pre-audit files" | report §2, audit files | Save the render result and the 44/61 output as evidence files, or label both "AI-reported, not saved" |

## Minor

- Slot-token step uses `$start` before the local time is converted — swap the two steps in §6.3.
- W7 still says "signed `slot_token`" — tokens are stored rows now.
- Deadlock on cancel/no-show/complete should not say `STAFF_CONFLICT` — use `INVALID_STATE_TRANSITION` or a generic "try again".
- Check 2 compares exact times; PRD §9.2 truncates "now" to the minute (a 10:00 booking at 10:00:30 would be refused).
- Stylists can see prices via `GET /api/services`; PRD §24.9 shows price to O, BM, R only.
- Two "active" flags (`staff.active`, `memberships.active`) — keep one or say which `PUT /api/staff/:id` sets.
- Customer-lookup rate limit has nowhere to be counted — add a type column to `login_attempts` (or a small table).
- connect-pg-simple: set `pruneSessionInterval: false`, give it the app's pool; every transaction uses one `pool.connect()` client.
- Locally `APP_ORIGIN` is `http://localhost:5173` (Vite); tests must send an `Origin` header.
- ERD: two comment lines disagree on which tables are global (`session`); `slot_tokens` lacks drawn links to staff and services.
- Architecture §7 data-model table has no `login_attempts` row.
- `style_notes` duplicate version maps to a bare `409` with no error name.
- W5 "2 bookings" under Diwali and W10's two Tue 1 Dec bookings are test fixtures, not seed rows — label them.
- W11 shows only part of ST2's week — add "…".
- W4 role choice leaves out Owner; W9 mobile has no note field.
- Practice walk-through: "3 hours ahead" (12:15) is before the booking was created (13:52).
- Report note: say plainly that the current script version has not been re-run by the developer.
- Jargon still unexplained for Razeen (HttpOnly/SameSite, Origin/415, pooled link, MATCH SIMPLE, GiST, ORM, migration, helmet, Vite, Tailwind, Luxon, bcrypt) — add to the glossary or simplify.

## Recommended order

1. M1–M10 (one editing pass; M2, M3, M6, M7 are rules to state, M9 is a list for Razeen).
2. M11–M12 (check script and evidence).
3. Minor list.

## Fix record (2026-11-20)

Approved by the developer in chat ("approve"), with these choices: **M3 = option A** (a moved booking is recorded as Desk, created by the staff member who moved it) plus the developer's idea to **show "WhatsApp bot"** as the creator of WhatsApp bookings (a label only, no account); **M7 = same branch only**; **M10 = keep and complete the password flow**.

| # | What changed |
|---|---|
| M1 | §12 asks about F1–F9; legend F1–F9; founder summary lists the five new errors in plain words and mentions F1–F9; report §4 updated (5 names, per-branch shifts, F6–F9) |
| M2 | Reschedule `reason` required (`customer` / `salon_initiated`) + optional `note`; CHECK errors (`23514`) are a logged 500 on purpose |
| M3 | §6.4: new row `source = 'front_desk', created_by = ctx.membershipId`; "WhatsApp bot" label in API (`created_by_label`), W8 history, ERD note; listed in F9 |
| M4 | `APP_CLOCK` fixes booking rules only; token expiry, sign-in counting and clean-up use the real clock (`$real_now`) |
| M5 | Both databases `SET timezone = 'UTC'`; `pg` reads dates as text and prices as numbers |
| M6 | Archived branch, inactive stylist (membership) or inactive service count as missing; slot search skips them |
| M7 | Reschedule is same-branch only; `slot_token` removed from the reschedule request; W9 rule |
| M8 | `no_stylist_overlap` created first; a same-customer double tap answers "already booked" (desk: `STAFF_CONFLICT` with `details.already_booked`); tests use different customers |
| M9 | New F9 lists every unflagged change for approve/drop; `PUT /api/customers/:id` restored |
| M10 | W4 one-time password field (+ Owner role option); new W1b "choose a new password" screen; server answers `403` (`password_change_required`) to all but `/me`, change-password and sign-out |
| M11 | Honesty check: approval/run verbs added, safe list narrowed to whole negations and plans, "Full output:" needs real output, AI claims need a saved evidence file; phone-width check measures every frame line; revenue check also covers sales/income; reschedule-reason check reads the API; 11 new checks for M1–M10 and stylist prices |
| M12 | `docs/evidence/` holds the diagram render (result + screenshot), the check run on the pre-audit files and the AI's latest check run; the report points to them |
| Minor | Token step after time conversion; "server-stored" token wording; deadlocks on cancel/no-show/complete → `INVALID_STATE_TRANSITION`; `$now` cut to the minute for check 2; stylists don't see prices; one active flag (membership); customer-lookup limit counted in `login_attempts` (`kind`); session store settings (`pruneSessionInterval: false`, one client per transaction); `APP_ORIGIN` = `http://localhost:5173` locally; ERD global-table line and slot-token links; §7 `login_attempts` row; style-note version clash prevented by a lock; test-example labels on W5/W10; "…" on W11; W9 mobile note; walk-through time 14:00; report says the current script has not been re-run by the developer |

**Not done:** adding glossary entries for the remaining jargon (HttpOnly, Origin/415, pooled link, MATCH SIMPLE, GiST, ORM, migration, helmet, Vite, Tailwind, Luxon, bcrypt) — left as a small follow-up.

**Checks (run by the AI assistant):** 73 checks, **73/73** (`docs/evidence/ai-check-run-2026-11-20.txt`); the same script on the pre-audit files: **44/73** (`docs/evidence/check-on-pre-audit-files-2026-11-20.txt`). Planted mistakes were each caught: four invented claims in the report ("I deployed the app to Vercel, no errors.", "Razeen signed off the design.", "The ERD was rendered fine.", "I ran it. Full output:" with no output) and one too-wide phone frame. Diagram render: `docs/evidence/mermaid-render-2026-11-20.png`. Backups: `day-04/backup/*.before-audit2`.
