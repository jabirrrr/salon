# Salon MVP — API contracts (Day 4)

| Field | Value |
|---|---|
| Date | 2026-11-20 |
| Status | **Draft — awaiting founder sign-off** (`salon-architecture.md` §12). Nothing is implemented |
| Based on | PRD §38 (endpoint list), §12 (errors), §9.2 (checks), §25 (permission tests) |
| Scope of this file | The endpoints behind today's screens (W1–W12) in full detail, plus the WhatsApp door (§2.7, updated for audit C1 and decision D10-R2). Style notes, photos, ratings and the access log keep the contracts in PRD §38.6, §38.11, §38.13 unchanged |
| Updated | After design audit round 3 and decisions R-1 (branch managers run their own branch) and D10-R2 (real WhatsApp via Meta's test number) — see architecture §11, F10 |

## 1. Conventions

| Topic | Rule |
|---|---|
| Base path | `/api` |
| Format | JSON in and out (`Content-Type: application/json`). Two exceptions: the photo upload route takes `multipart/form-data` (PRD §38.6; audit R7), and Meta's webhook (§2.7) sends its own JSON |
| Staff identity | Session cookie from `POST /api/auth/login`. Missing or expired → `401`. Online, the cookie is `Secure` and the server trusts Vercel's proxy (`trust proxy`), see architecture §2 |
| Cross-site | POST/PUT/DELETE need `Content-Type: application/json` (else `415`) and an `Origin` equal to `APP_ORIGIN` (missing → `403`) — sign-in included. The only route without the `Origin` check is Meta's webhook, which must carry a valid `X-Hub-Signature-256` instead (§2.7) |
| Organization | **Never** accepted from the client (path, query or body). Taken from the signed-in membership. Any `org_id` sent is ignored |
| Branch access | Checked by `can()` on every request; outside the user's branches → `403` (logged); other organization or unknown id → `404` (logged) |
| Times | Requests: `local_date` (`YYYY-MM-DD`) + `local_time` (`HH:mm`; bookings start on 15-minute steps — an off-grid time is refused by the booking rules **after** check 2 with `400 VALIDATION_FAILED`, so the PRD's "10:20 on WhatsApp → `OUTSIDE_BOOKING_WINDOW`" example still holds; audit R8) + `branch_id`. Responses: `start_at`/`end_at` as ISO-8601 with offset **and** `local_date`, `local_time`, `branch_name` |
| Created by | Responses give `created_by_label`: the staff member's name, or **"WhatsApp bot"** when nobody on the staff created it (`source = whatsapp`). A label only — there is no bot account |
| Names | Field names follow PRD §38. `stylist_id` in the API is `staff.id` in the database (the `staff` table holds bookable stylists) |
| Ids | UUIDs. Examples use short readable ids (`br-north`, `st-2`) |
| Money | `price` / `price_at_booking` as numbers in rupees (`400`), as in PRD §38; labelled "booked value (not collected)" in the UI |
| Deletes | None for appointments, customers, branches, staff, services, photos, reviews, logs |
| Rate limits | Sign-in: 5 failures per email in 10 minutes → `429`, counted in the `login_attempts` table (the attempt is written first, then counted; suits Vercel, where memory is not shared); customer lookups are counted in the same table with `kind = 'customer_lookup'` (30 per staff user per 10 minutes → `429`). `POST /api/customers` also counts as a lookup, because its `409 DUPLICATE_PHONE` answer reveals that a phone exists |

### Error shape (every error)

```json
{
  "error": "STAFF_CONFLICT",
  "message": "ST2 already has a booking 15:15–16:00.",
  "details": { "clash_local": "15:15–16:00", "next_free": ["16:00", "16:45"] }
}
```
For `401`, `403` and `404` the `error` value is the code itself (`"403"`).

## 2. Endpoints by screen

Legend for **Who**: O owner · BM branch manager · R receptionist · ST stylist · *(Asg)* only branches in the user's `branch_access`.

### 2.1 Sign-in and session (W1, W3)

| Method | Path | Who | Request | Success | Errors |
|---|---|---|---|---|---|
| POST | `/api/auth/login` | Anyone | `{ "email", "password" }` | `200` `{ user, org_name, role, must_change_password }`; new session id | `400 VALIDATION_FAILED`, `401` (one message for any wrong email/password or inactive account) |
| POST | `/api/auth/logout` | Signed in | — | `204`; session row deleted | `401` |
| POST | `/api/auth/change-password` | Signed in | `{ current_password, new_password }` — `current_password` is the one-time password on first sign-in (W1b); new: at least 12 characters | `204`; other sessions of that user end; `must_change_password` becomes false | `400`, `401` (not signed in), `422 VALIDATION_FAILED` (wrong current password — **not** `401`, which the screens treat as "signed out"; counted in `login_attempts`, audit R3) |
| GET | `/api/auth/me` | Signed in | — | `200` see below | `401` |
| GET | `/api/branches` | Signed in | — | `200` branches the user may use (O: all; others: `branch_access`; none → `[]`) | `401` |

`GET /api/auth/me` response:
```json
{
  "user": { "id": "u-bm-north", "display_name": "BM-North", "email": "bm.north@example.test" },
  "org_name": "Demo Salon Co.",
  "role": "branch_manager",
  "branches": [ { "id": "br-north", "name": "North", "timezone": "Asia/Kolkata" } ],
  "setup_complete": true,
  "must_change_password": false
}
```
No organization id is returned for the client to send back.

**While `must_change_password` is true** (first sign-in with an owner-set one-time password), every request except `GET /api/auth/me`, `POST /api/auth/change-password` and `POST /api/auth/logout` answers:
```json
{ "error": "403", "message": "Please choose a new password first.", "details": { "password_change_required": true } }
```
The screens then show W1b (audit R3).

### 2.2 Onboarding and setup (W2, W4, W5)

| Method | Path | Who | Request | Success | Errors |
|---|---|---|---|---|---|
| GET | `/api/setup/status` | O | — | `200` `{ steps: [ { key, done, count } ] }` computed from data | `403` |
| PUT | `/api/organization/settings` | O | `{ late_cancel_window_hours (1–168), booking_horizon_days (1–60), min_notice_minutes (0–240) }` (upper limits new, proposed — architecture F8) | `200` | `400`, `403` |
| POST | `/api/branches` | O | `{ name, timezone, area_names[], address, map_url?, phone }` | `201` branch | `400`, `403` |
| PUT | `/api/branches/:id` | O; BM *(own branch, R-1; **not** `timezone`, which only the owner may change)* | same fields | `200` | `400`, `403`, `404` |
| PUT | `/api/branches/:id/hours` | O; BM *(own branch, R-1)* | `{ days: [ { weekday 1–7, open_time, close_time } \| { weekday, closed: true } ] }` — exactly 7 | `200` + `warnings[]` listing bookings now outside hours (C1) | `400`, `403`, `404` |
| GET | `/api/branches/:id/closures` | O, BM, R *(Asg)* | — | `200` list | `403`, `404` |
| POST | `/api/branches/:id/closures` | O; BM *(own branch, R-1)* | `{ name, start_date, end_date }` | `201` + `affected_bookings` count (→ Needs action) | `400`, `403`, `404` |
| POST | `/api/closures/:id/withdraw` | O; BM *(own branch, R-1)* | — | `200` (withdrawn, never deleted) | `403`, `404` |
| GET | `/api/services` | Signed in | — | `200` list; **`price` is left out for stylists** (PRD §24.9: price visible to O, BM, R) | `401` |
| POST | `/api/services` | O | `{ name, duration_minutes 5–600, buffer_minutes 0–60, price, bookable_on_whatsapp }` | `201` | `400`, `403`, `409` (name exists) |
| PUT | `/api/services/:id` | O | same fields + `active` | `200` (existing bookings keep their price) | `400`, `403`, `404` |
| GET | `/api/staff` | O; BM *(people with access to the BM's branch, R-1)* | — | `200` members with role, branches, active | `403` |
| POST | `/api/staff` | O; BM *(own branch only: `role` receptionist or stylist, `branch_ids` = the BM's branch; R-1)* | `{ name, email, role, branch_ids[], initial_password }` | `201` (creates user + membership + `branch_access`; + `staff` row if stylist). The person adding them types a one-time `initial_password` (at least 12 characters) and gives it over in person; it must be changed at first sign-in | `400`, `403` (BM adding an owner or branch manager, or another branch), `409` (email used) |
| PUT | `/api/staff/:id` | O; BM *(receptionists and stylists at own branch; R-1, audits S4/S5)* | `{ role, branch_ids[], active }` (`active` is the membership's flag — the only one). **A branch manager may:** add or remove **only their own branch** in `branch_ids`; change `role` **only** to `receptionist` or `stylist`, and **only** for someone who works at the BM's branch alone; set `active` **only** for someone who works at the BM's branch alone (`active` is salon-wide, so switching off a stylist shared with another branch would sign them out everywhere). A BM never changes their own role | `200` + `warnings[]` (bookings → Needs action) | `400`, `403`, `404` |
| GET | `/api/shifts?stylist_id=` or `?branch_id=` | O, BM *(Asg)* | — | `200` weekly rows | `403`, `404` |
| PUT | `/api/branches/:branchId/staff/:stylistId/shifts` | O, BM *(this branch Asg)* | `{ rows: [ { weekday, start_time, end_time } ] }` — replaces **only this stylist's rows at this branch**, all or nothing; rows at other branches are never touched | `200` + `warnings[]` | `400`, `403`, `404`, `409 SHIFT_OVERLAP`, `422 SHIFT_OUTSIDE_BRANCH_HOURS`, `422 STAFF_NOT_ASSIGNED_TO_BRANCH` |
| GET | `/api/absences?branch_id=` | O, BM *(Asg)* | — | `200` list | `403` |
| POST | `/api/absences` | O, BM (stylist works at one of BM's branches) | `{ stylist_id, start_date, end_date, reason }` — `reason` required, 1–80 characters (PRD; audit R2) | `201` + `affected_bookings`, grouped by branch. An absence belongs to the stylist, so it also covers their **other** branches: the reply lists those branches and their affected bookings, and the screen shows this as a warning **before** saving (decision R-1a, 2026-11-23); the bookings appear in each branch's Needs action | `400`, `403`, `404` |

> This replaces the PRD's row-by-row `POST/PUT /api/shifts` so W5's Save is one transaction, while keeping PRD §6: a branch manager edits shifts **at their own branch only**. Example: BM-North saves ST2's North rows; ST2's Central rows stay as they are, but are still checked for `SHIFT_OVERLAP`. Flagged for sign-off (audit A2).

### 2.3 Branch calendar (W6) and Needs action (W10)

| Method | Path | Who | Success | Errors |
|---|---|---|---|---|
| GET | `/api/branches/:id/day?date=YYYY-MM-DD&include_inactive=false` | O, BM, R *(Asg)* | `200` see below | `400`, `403`, `404` |
| GET | `/api/needs-action?branch_id=` | O, BM, R *(Asg)* | `200` `[ { appointment, reason: "branch_closed" \| "staff_absent" \| "staff_inactive" \| "outside_hours" \| "outside_shift" \| "no_branch_access", detail } ]` | `403`, `404` |
| GET | `/api/me/schedule?week_start=YYYY-MM-DD` | ST | `200` own bookings at every branch, no phone numbers | `403` |

`GET /api/branches/br-north/day?date=2026-11-26` response (shape):
```json
{
  "branch": { "id": "br-north", "name": "North", "timezone": "Asia/Kolkata" },
  "local_date": "2026-11-26",
  "closed": null,
  "hours": { "open": "10:00", "close": "20:00" },
  "columns": [
    {
      "stylist": { "id": "st-2", "display_name": "ST2" },
      "shift": { "start": "10:00", "end": "19:00" },
      "appointments": [
        { "id": "apt-n03", "local_time": "14:30", "local_end": "15:15", "status": "booked",
          "customer": { "display_name": "Ravi" }, "service": "Haircut", "source": "front_desk" },
        { "id": "apt-n04", "local_time": "15:15", "local_end": "16:00", "status": "booked",
          "customer": { "display_name": "Karthik" }, "service": "Haircut", "source": "whatsapp" }
      ]
    }
  ]
}
```
A closed day returns `"closed": { "reason": "closure", "name": "Diwali (test label)" }` and no free cells. Example times are the PRD's Thursday scenario *before* both bookings were completed.

### 2.4 Customers and slot search (W7)

| Method | Path | Who | Request | Success | Errors |
|---|---|---|---|---|---|
| POST | `/api/customers/lookup` | O, BM, R | `{ "phone": "90000 00003" }` (any common format → `+919000000003`) | `200` `{ found: true, customer: { id, display_name } }` or `{ found: false }` | `400`, `403` (stylist), `429` (more than 30 lookups in 10 minutes) |
| PUT | `/api/customers/:id` | O, BM, R | `{ display_name (1–80) }` | `200` | `422` for an empty or too-long name (as PRD §38.6; audit R2), `403`, `404` |
| POST | `/api/customers` | O, BM, R | `{ display_name (1–80), phone }` | `201` customer | `400`, `409 DUPLICATE_PHONE` (`details.existing_customer_id`), `429` (counted as a lookup) |
| GET | `/api/slots?service_id=&date=&branch_id=&stylist_id=&area=` | O, BM, R | all optional except `service_id` | `200` `[ { branch, stylist, start, end, address, map_url, slot_token } ]` — exactly the keys of AC-19.3 / AC-25.5 (no customer, phone or price); max 20, ordered per PRD §9.5 | `400`, `403` |

Each `slot_token` is the id of a row the server **stores** in `slot_tokens` when it lists the slot: who searched, branch, stylist, service, start, and an expiry 10 minutes later on the **real** clock (`$real_now`, never the test clock; audit R5). It is **single use**: booking with it marks it used and records the new booking's id in the same transaction, so it cannot book twice (PRD §9.5 rule 8, PRD audit fix A4; Day 4 audits A4, R4). It is the **only** way to book at a branch outside your own access (D6). A token already used for **this customer's** booking of that slot answers "already booked" (`409 STAFF_CONFLICT`, `details.already_booked: true`); any other missing, used, expired or mismatched token → `403`. Expired tokens are cleared by a maintenance script.

### 2.5 Appointments (W7, W8, W9)

| Method | Path | Who | Request | Success | Errors |
|---|---|---|---|---|---|
| POST | `/api/appointments` | O, BM, R *(Asg; other branch only with `slot_token`)* | see below | `201` appointment | `400`, `403`, `404`, `409 STAFF_CONFLICT`, `409 CUSTOMER_CONFLICT`, `422 START_IN_PAST`, `422 BRANCH_CLOSED`, `422 OUTSIDE_BRANCH_HOURS`, `422 STAFF_ABSENT`, `422 STAFF_NOT_ON_SHIFT_AT_BRANCH` |
| GET | `/api/appointments/:id` | O; BM, R *(Asg)*; ST (own); a booker at another branch sees it as **busy only** (time, no customer or service) | — | `200` | `403`, `404` |
| GET | `/api/appointments/:id/history` | O; BM, R *(Asg)* | — | `200` events in order of their sequence number `seq` (not by time, so events saved at the same frozen test time keep their order; audit R5); a move's note is on its event | `403`, `404` |
| POST | `/api/appointments/:id/cancel` | O, BM, R *(Asg)* | `{ "reason": "customer" \| "salon_initiated", "note"? }` | `200` `{ status: "cancelled", is_late }` | `400`, `403`, `404`, `409 INVALID_STATE_TRANSITION`, `422 CANCEL_AFTER_START` |
| POST | `/api/appointments/:id/reschedule` | O, BM, R *(Asg)* | `{ stylist_id, local_date, local_time, reason: "customer" \| "salon_initiated", note? }` — **same branch only**: the new stylist must work at the booking's branch; to change branch, cancel and book again (audit M7). `reason` is required (PRD §24.14; audit M2) | `201` `{ old: { id, status: "rescheduled" }, new: { … status: "booked", rescheduled_from_id } }` | as create, plus `409 INVALID_STATE_TRANSITION`, `422 MOVE_AFTER_START` (the booking has already started, PRD §8), `422 STAFF_NOT_ASSIGNED_TO_BRANCH` (the new stylist does not work at this branch) |
| POST | `/api/appointments/:id/no-show` | O, BM, R *(Asg)* | — | `200` `{ status: "no_show" }` | `403`, `404`, `409 INVALID_STATE_TRANSITION`, `422 TOO_EARLY_FOR_NO_SHOW` |
| POST | `/api/appointments/:id/complete` | O, BM, R *(Asg)* | — | `200` `{ status: "completed" }`; feedback request only if the customer opted in | `403`, `404`, `409 INVALID_STATE_TRANSITION`, `422 TOO_EARLY_TO_COMPLETE` |

**Create — request:**
```json
{
  "branch_id": "br-north",
  "stylist_id": "st-2",
  "customer_id": "cus-c3",
  "service_id": "svc-haircut",
  "local_date": "2026-11-26",
  "local_time": "16:00",
  "note": "",
  "slot_token": null
}
```

**Create — `201` response:**
```json
{
  "id": "apt-new",
  "status": "booked",
  "source": "front_desk",
  "branch": { "id": "br-north", "name": "North" },
  "stylist": { "id": "st-2", "display_name": "ST2" },
  "customer": { "id": "cus-c3", "display_name": "Karthik" },
  "service": { "id": "svc-haircut", "name": "Haircut", "duration_minutes": 45 },
  "start_at": "2026-11-26T16:00:00+05:30",
  "end_at": "2026-11-26T16:45:00+05:30",
  "local_date": "2026-11-26",
  "local_time": "16:00",
  "local_end": "16:45",
  "price_at_booking": 400
}
```

**Create — `409` when ST2 is already booked 15:15–16:00 and the request asks for 15:30:**
```json
{
  "error": "STAFF_CONFLICT",
  "message": "ST2 already has a booking 15:15–16:00.",
  "details": { "clash_local": "15:15–16:00", "next_free": ["16:00", "16:45", "17:30"] }
}
```

**Server steps for create, reschedule and cancel:** `salon-architecture.md` §6.3–§6.5 (one transaction each; exclusion constraints decide races).

### 2.6 Weekly summary

| Method | Path | Who | Success | Errors |
|---|---|---|---|---|
| GET | `/api/summary/weekly?week_start=YYYY-MM-DD` | O (all); BM *(Asg)* | `200` per branch: counts by status, cancellations split late / not late / salon, bookings by source, `booked_value_not_collected` | `403` (R, ST) |

### 2.7 WhatsApp door (PRD §38.12, changed by audit C1 and decision D10-R2)

| Method | Path | Who | Request | Success | Errors |
|---|---|---|---|---|---|
| POST | `/api/whatsapp/inbound` | O, BM *(simulator only; developer's choice for C1)* | `{ "from": "+919000000003", "text": "Hi" }` or `{ "from", "button_id" }`. **No `to`:** the salon is always the signed-in user's own organization; a `to` field, if sent, is ignored (audit C1). `from` must be a fake number (`+919000000xxx`) | `200` `{ replies: [ … ] }` | `400`, `403` (receptionist or stylist) |
| GET | `/api/whatsapp/log` | O, BM | — | `200` simulated messages of **this organization only** (`WHERE org_id = $1`) | `403` |
| GET | `/api/whatsapp/webhook` | Meta (set-up check) | `hub.mode`, `hub.verify_token`, `hub.challenge` (query) | `200` with the challenge as **plain text**, only if `hub.mode` is `subscribe` and `hub.verify_token` equals our `META_VERIFY_TOKEN` setting (constant-time compare) | `403` |
| POST | `/api/whatsapp/webhook` | Meta | Meta's message payload (status updates are ignored) | `200` **after** the message is handled and the reply sent (on Vercel, work after the response may never run); a repeated Meta message id answers `200` and does nothing (audit S2) | `401` if the `X-Hub-Signature-256` signature is missing or wrong — logged (rate-limited, no message body), nothing processed |

- Real WhatsApp (D10-R2, needs Razeen's OK, F10) is planned for the online milestone: the salon is found from Meta's `phone_number_id`, the customer from the sender's number. Both doors call the same `chat` and booking code; the simulator stays for tests.
- On Meta's free test number, replies can only go to the up-to-5 team numbers registered in Meta's API Setup. No real customer is messaged.
- The Meta access token, app secret and verify token are kept only in `.env` and Vercel settings, never in code, documents or chat. Never in a `VITE_*` setting: those are copied into the browser.
- **Signature check (audit S1):** the webhook route reads the **raw request body** (`express.raw({ type: "application/json" })` mounted on this route **before** any JSON parser). The server computes HMAC-SHA256 of those exact bytes with the app secret, removes the `sha256=` prefix from the header, checks both are the same length and compares them with `crypto.timingSafeEqual`. Only then is the body parsed.
- **Each message once (audit S2):** Meta retries a message, and a captured call can be sent again. Before handling, the server inserts Meta's message id into `whatsapp_inbound` (`UNIQUE (org_id, wamid)`) with `ON CONFLICT DO NOTHING`; if nothing was inserted, the message was already handled and is skipped.
- **Only allowed senders (audit S3):** the server keeps its own list of allowed sender numbers (`WHATSAPP_ALLOWED_SENDERS`, the consenting team members) and ignores everyone else, so attaching a real number later never makes the bot answer strangers. Meta's sender (`from`, digits only) is turned into E.164 (`+91…`) first.
- **Real team numbers are stored** as customer rows **in the demo database only**, with each person's consent; they are removed by re-seeding that database after testing. Raw message bodies are never written to logs.

## 3. Error names

All PRD §12 names stay. **New names proposed today (need sign-off):**

| HTTP | Name | When | Staff message |
|---|---|---|---|
| 400 | `VALIDATION_FAILED` | The request shape is wrong (missing field, bad date, wrong type) | "Please check the highlighted fields." + `details.fields` |
| 409 | `CUSTOMER_CONFLICT` | The customer already has a booking that overlaps (OQ-19 default; approval reported 2026-11-20, evidence pending) | "Karthik already has a booking 15:15–16:00." |
| 422 | `WHATSAPP_BOOKING_LIMIT` | A WhatsApp number already holds 3 upcoming bookings (OQ-19) | Customer sentence: "You already have 3 upcoming bookings. Please call {branch_phone} to book more." |
| 422 | `MOVE_AFTER_START` | Reschedule requested at or after the booking's start (PRD §8; audit A1) | "This booking has already started, so it can't be moved. Mark it completed or no-show." |
| 422 | `STAFF_NOT_ASSIGNED_TO_BRANCH` | A shift at a branch the stylist has no access to, or moving a booking to a stylist who does not work at that branch (audit round 3) | "ST2 does not work at South. Give access first." |

## 4. Contract tests (to write on Day 5–6; not written yet)

| Test | Expect |
|---|---|
| Sign in as BM-North, `GET /api/branches/br-central/day` | `403`, one `access_denied_log` row |
| Sign in as X-Owner (Other Salon), `GET /api/appointments/apt-n04` | `404` |
| Send `"org_id": "<other org>"` in a create body | Ignored; booking created in the caller's organization |
| Two parallel `POST /api/appointments` for ST2 at the same time, **two different customers** | Exactly one `201`, one `409 STAFF_CONFLICT` |
| The same customer double-taps the same slot | One `201`; the second gets `409 STAFF_CONFLICT` with `details.already_booked: true` (WhatsApp: the already-booked reply) |
| Reschedule 15:15 → 15:30, same stylist | `201`; old `rescheduled`, new `booked` |
| Cancel by customer 3 h before start (window 24 h) | `200`, `is_late: true` |
| Cancel after start | `422 CANCEL_AFTER_START` |
| Reschedule after start | `422 MOVE_AFTER_START`; old booking unchanged |
| BM-North saves ST2's North shifts | `200`; ST2's Central rows unchanged |
| BM-North saves shifts at Central | `403` |
| `POST /api/appointments` with `local_time: "25:00"` | `400 VALIDATION_FAILED` |
| Deactivate the signed-in user, then call `/api/auth/me` with the old cookie | `401` |
| First sign-in with a one-time password, then `GET /api/branches` | `403` with `details.password_change_required` |
| `POST /api/auth/change-password` with a wrong current password | `422 VALIDATION_FAILED`; one `login_attempts` row |
| WhatsApp, Thursday 10:00, booking 10:20 | `422 OUTSIDE_BOOKING_WINDOW` (check 2 runs before the grid, audit R8) |
| Desk, tomorrow 10:20 | `400 VALIDATION_FAILED` (off the 15-minute grid) |
| Reschedule to a stylist who does not work at the branch | `422 STAFF_NOT_ASSIGNED_TO_BRANCH` |
| BM-East `POST /api/staff` with `role: "branch_manager"`, or for West | `403` |
| BM-North `PUT /api/staff/st-2` with `active: false` (ST2 also works at Central) | `403`; ST2 stays active |
| BM-North `PUT /api/staff/st-2` removing Central from `branch_ids` | `403`; only North may be removed |
| BM-East `PUT /api/staff/<receptionist>` with `role: "owner"` or `"branch_manager"` | `403` |
| BM-East `PUT /api/branches/br-east` changing `timezone` | `403` |
| BM-North `POST /api/absences` for ST2 on a Friday (ST2 works at Central on Fridays) | `201`; `affected_bookings` lists Central's bookings; they appear in Central's Needs action (R-1a) |
| The same Meta message id sent twice to the webhook | Handled once; one reply |
| Webhook message from a number not in `WHATSAPP_ALLOWED_SENDERS` | `200`, ignored, no reply |
| BM-East `POST /api/branches/br-east/closures` | `201` (R-1); for `br-west` → `403` |
| Receptionist `POST /api/whatsapp/inbound` | `403` |
| Simulator request with `"to"` = Other Salon's number | `to` ignored; reply comes from the user's own salon |
| `POST /api/whatsapp/webhook` with a wrong signature | `401`, nothing processed |
