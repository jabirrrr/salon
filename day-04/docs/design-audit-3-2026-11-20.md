# Day 4 design audit — round 3 (2026-11-20)

| Field | Value |
|---|---|
| Audited | The Day 4 files after the round-2 fixes (`design-audit-2-2026-11-20.md`) |
| Method | Three read-only AI reviewers: (1) checked every round-2 fix in every file; (2) fresh technical review; (3) fresh brief/honesty review. (2) and (3) did not see earlier audits. Disputed points re-checked by the assistant against the files |
| Check script | All three ran it: **73/73** — the findings below are outside what it checks |
| Status | **C1, R1–R10 and the minor list addressed on 2026-11-20** with the developer's choices (see Fix record) |

**What held up (all reviewers):** every brief requirement and acceptance condition is met; evidence files exist and match the report; D8–D15 wording is consistent; both exclusion constraints, composite tenant keys, reschedule order, lock choices, single-use tokens, the two-clock idea, the late flag, ISO weekdays and the Vercel/Neon setup are correct. Most round-2 fixes are complete; M4, M6, M10, M11 and two minor items are partly done (folded in below).

**Assistant's own error found:** in round 2 the assistant labelled the two Tue 1 Dec Needs-action bookings (W5, W10) as "test examples, not in the §30 seed". That is **wrong** — they are seed rows **B01 and B02** (PRD §30.7, "Next week (closure test)"); the assistant's search only looked at table rows. See R1.

---

## Critical

| # | Finding | Where | Verified | Proposed fix |
|---|---|---|---|---|
| C1 | **The WhatsApp simulator can cross salons and impersonate customers.** The request carries `to` (salon number) and `from` (customer number) from the browser, and any signed-in staff member may call it. A Demo stylist could send `to` = Other Salon's number and create or read bookings there; inside one salon, anyone can type any `from` number and read that customer's bookings; `POST /api/whatsapp/log` is not scoped to the salon | arch §4 ("from the salon number"), API (keeps PRD §38.12 `{ from, to }`) | PRD §38.12 confirms `to` comes from the request | Server **ignores** the sent `to` and uses the signed-in user's own salon number; simulator and log **owner only**; log filtered by `org_id`; `from` limited to the fake range in the demo. Customer identity in the simulator stays "trust the typed number" (PRD R-PRD-7), now only for the owner |

## Major

| # | Finding | Proposed fix |
|---|---|---|
| R1 | **Wrong labels added by the assistant:** W5 footnote and W10 note say the Tue 1 Dec bookings are not in the seed; they are seed rows B01/B02 | Replace with "seed rows B01 and B02 (PRD §30.7)" |
| R2 | **More PRD changes not listed in F9:** absence `reason` made optional (PRD requires it); `PUT /api/customers/:id` answers `400` (PRD `422`); `GET /api/shifts?stylist_id=`; 12-hour idle session (PRD "to be agreed"); 30 lookups per 10 minutes counted in `login_attempts`; `setup_complete` in `/me`; change-password ends other sessions; `409` with no name for duplicate service names; `details.already_booked`; `STAFF_NOT_ASSIGNED_TO_BRANCH` also used for moves | Absence `reason` back to required, `PUT /api/customers/:id` back to `422`; list the rest in F9; founder summary: "nine groups, about 25 items" |
| R3 | **Password flow doesn't line up:** W1b has no current-password field but the API needs one; the `403 password_change_required` answer isn't in the API; `/me` has no `must_change_password`; W1b missing from the index, navigation map and W1 "after sign-in"; a wrong current password returns `401`, which the screens treat as "signed out" | W1b asks for the one-time password too; API documents the 403 and the flag in `/me` and the sign-in reply; wrong current password → `422` and counted in `login_attempts`; W1b added to index, map and W1 |
| R4 | **"Already booked" only works in the rare case:** in a normal double tap the second request fails at check 7 (plain `STAFF_CONFLICT`) and never reaches the 23P01 path; the follow-up query after 23P01 would run in an aborted transaction (`25P02` → 500); a cross-branch double tap with a slot token gets `403` | Run the "this customer already holds this exact slot?" lookup whenever check 7 or 23P01 fails, **after ROLLBACK**; store `appointment_id` on the used token so a repeated token returns "already booked" |
| R5 | **Clock details:** which clock sets `expires_at` and `used_at` is not stated; with a frozen `APP_CLOCK`, history events get the same time and their order becomes random (AC-04); ADR-07 still says every query uses `$now` | `expires_at = $real_now + 10 min`, `used_at = $real_now`; history ordered by time **and** a sequence number; ADR-07 and the §3 `clock` row updated |
| R6 | **A move can go to an inactive stylist:** the M6 rule is in "create" but not in reschedule (§6.4) | Same load rule in §6.4 |
| R7 | **Photo upload contradicts the JSON-only rule** (`multipart/form-data`, PRD §38.6) | Exempt that one route from the JSON rule; Origin check stays |
| R8 | **The 15-minute grid at the form-check layer breaks PRD examples:** PRD §9.2's "booking 10:20 on WhatsApp → `OUTSIDE_BOOKING_WINDOW`" would get `400` instead | The form check only refuses malformed times (`25:99`); the 15-minute grid is checked **after** check 2 inside the booking rules, so "10:20 on WhatsApp" still answers `OUTSIDE_BOOKING_WINDOW` as the PRD says |
| R9 | **API reschedule row is broken Markdown:** an unescaped `|` inside `"customer" | "salon_initiated"` splits the table; the check script requires the broken text | Escape as `\|` in the API and the check |
| R10 | **Check script loopholes remain:** any line containing "not/never/nothing" anywhere is skipped; "Razeen approved D8–D15." and "The app works on Vercel." pass; a line naming **any** existing evidence file passes whatever it claims; frames wider than about 40 characters are never measured | Negations must sit next to the verb; add plain `approved`, `works`, `tested`; a claim must name an evidence file **and** the file must contain the claimed number; measure every block after a "Mobile" label |

## Minor

- §8 maps all deadlocks to `STAFF_CONFLICT`; §6.5 uses `INVALID_STATE_TRANSITION` for cancel/no-show/complete — say "per operation" in §8.
- `STAFF_NOT_ASSIGNED_TO_BRANCH` on reschedule is missing from the API errors, API §3 and F4.
- `ALTER DATABASE` needs the database's own name (dev, test, `neondb` differ) and only affects new connections — use `current_database()` and reseed in a new session.
- Sign-in lockout can be raced by parallel requests — write the attempt row first, then count including it.
- `POST /api/customers` with `409 DUPLICATE_PHONE` + `existing_customer_id` answers "does this phone exist" without counting — count it as a lookup; index `login_attempts (kind, email_lower, at)`; list `429` on lookup.
- Needs-action bookings of an absent or deactivated stylist vanish from the day view — show them in an "unassigned / needs action" column.
- A moved WhatsApp booking becomes Desk and no longer counts toward the 3-booking WhatsApp limit — note it (acceptable) or count the chain.
- `chat_sessions` needs `ON CONFLICT` for two first messages at once.
- Local setup: say Vite forwards `/api` (no CORS needed); `APP_ORIGIN` may hold a list for preview links.
- W7 books **Karthik** at 15:30/16:00 while he already holds N04 at 15:15 (would hit `CUSTOMER_CONFLICT`) — use Asha (C1).
- W5 `SHIFT_OVERLAP` example should clash with a Central row (the North rows are the ones being edited).
- Screen index ticks mobile for W8 and desktop for W12, but each has one frame — fix the ticks (or add frames).
- Report §2 headline "Developer run … after all audit fixes: 62/62" — that run was after round 1 only.
- Code legend lacks round-2/3 codes (M1–M12, R1–R10).
- Founder summary: ask Razeen to "confirm whether you approve D8–D15", not for "written confirmation of the approval".
- Evidence `.txt` files were saved in Windows encoding (`§` unreadable) — re-save as UTF-8; the diagram render predates the last wireframe edit — re-render.
- Where the reschedule `note` is stored is not stated (the history event).
- Architecture doc is long (≈520 lines): mark §2 details and §6.3–§6.7 "for the developer — the founder can skip"; glossary still lacks newer terms (`$real_now`, `23514`, `40001`, pooled link, HttpOnly, Vite, bcrypt…).
- Check script: "awaits sign-off" is a bare word test; the "WhatsApp bot" check is trivial; `entity()` unused.

## Decisions needed before fixing

1. **C1 — who may use the WhatsApp simulator:** owner only (recommended), or owner and branch managers.
2. **R5 — history order:** add a sequence number (recommended), or make `APP_CLOCK` a start time that keeps moving.
3. **R8 — where the 15-minute grid is checked:** inside the booking rules after check 2 (recommended, keeps the PRD examples), or keep it in the form check and change the PRD examples (needs Razeen).

## Fix record (2026-11-20)

Approved by the developer in chat ("Round-3 fixes first"), with these choices: **C1 = owner and branch managers** may use the simulator (locked to their own salon's number); **R5 = sequence number**; **R8 = grid inside the booking rules, after check 2**. The same pass brought the design up to date with the developer's later decisions **R-1** (branch managers run their own branch), **S-1** (five demo branches) and **D10-R2** (real WhatsApp through Meta's free test number) — all listed for Razeen as **F10** (architecture §11).

| # | What changed |
|---|---|
| C1 | Simulator: no `to` field (salon = signed-in user's organization), owner + BM only, fake `from` numbers only, log filtered by `org_id`. Real WhatsApp: salon from Meta's `phone_number_id`, webhook accepted only with a valid `X-Hub-Signature-256`; it is the one route without the `Origin` check (arch §4, §9; API §2.7) |
| R1 | W5 footnote and W10 note now say "seed rows B01 and B02 (PRD §30.7)" |
| R2 | Absence `reason` required again; `PUT /api/customers/:id` answers `422` as in the PRD; the other unlisted changes added to F9; founder summary says "nine groups, about 25 items" |
| R3 | W1b asks for the one-time password; wrong one → `422`, counted, not `401`; `must_change_password` in the sign-in reply and `/me`; the `403 password_change_required` answer documented; W1b in the index, the navigation map and W1's "after sign-in" |
| R4 | The "already booked" lookup runs after `ROLLBACK`, for check-7 failures and `23P01`; a used slot token stores its booking id, so a repeated token answers "already booked" |
| R5 | `expires_at = $real_now + 10 min`, `used_at = $real_now`; `appointment_events.seq` (unique per booking) orders history; ADR-07 and the `clock` row updated |
| R6 | §6.4 loads the new stylist and service with the same inactive/archived rule as create |
| R7 | Photo upload exempt from the JSON-only rule; `Origin` check stays |
| R8 | Form check refuses only impossible times; the 15-minute grid runs after check 2 (`400 VALIDATION_FAILED`), so "10:20 on WhatsApp → `OUTSIDE_BOOKING_WINDOW`" still holds |
| R9 | `\|` escaped in the API reschedule row; the check script now counts that row's cells |
| R10 | Honesty scan: a negation must sit within three words of the verb; plain `approved`, `tested` and product "works" claims are caught; a claimed "n/m" must appear in the evidence file the line names. Phone-width check also measures every block after a "Mobile" label. Status lines must mention sign-off; the "WhatsApp bot" check needs `created_by_label`; `entity()` is used |
| Minor | Deadlock mapping "per operation" (§8); `STAFF_NOT_ASSIGNED_TO_BRANCH` on reschedule in the API and error table; `ALTER DATABASE` via `current_database()` and a reconnect; sign-in attempt written first, then counted; index `login_attempts (kind, email_lower, at)`; `POST /api/customers` counted as a lookup and `429` listed; "Unassigned / needs action" column on W6; moved WhatsApp booking leaves the WhatsApp limit (noted, accepted); `chat_sessions` `ON CONFLICT`; W7 books Asha instead of Karthik; W5 `SHIFT_OVERLAP` example clashes with a Central row; W8/W12 index ticks explained; report §2 headline says "after the round-1 audit fixes"; legend has M1–M12, C1, R1–R10, R-1/S-1/D10-R2; founder summary asks "confirm whether you approve D8–D15"; evidence `.txt` files re-saved as UTF-8; move `note` stored on its history event; founder can skip §2 details and §6.3–§6.7; 14 glossary entries added |

**Found while fixing:** the ERD file had five bare `%%` comment lines that stop Mermaid from drawing it. The round-2 render had passed the diagram without its comment block, so it never tested the saved file. Fixed and re-rendered as saved: all three diagrams draw (`docs/evidence/mermaid-render-round3-2026-11-20.md`).

**Checks (run by the AI assistant):** 86 checks, **86/86** (`docs/evidence/ai-check-run-round3-2026-11-20.txt`). Planted mistakes caught: "Razeen approved D8–D15.", "The app works on Vercel.", a negation far from its verb ("I deployed the app … it is not slow."), "99/99 checks passed" pointing to an evidence file that says 73/73, and a too-wide frame after a "Mobile" label. Backups: `day-04/backup/*.before-audit3`.

**Not done:** the developer has not re-run the 86-check version; Razeen has not seen F10.
