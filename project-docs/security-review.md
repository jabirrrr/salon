# Security review — Multi-Branch Salon MVP server (2026-11-23)

**Who:** Security session (an AI session, Claude). All runs below are **AI runs**; the developer's own run is still needed.
**Branch:** `claude/security-hardening-ce4176` (worktree `security-hardening-ce4176`; parallel-work.md suggests a `security/…` prefix — the app created this name, the coordinator may rename on merge).
**Commits on this branch:**
| Commit | What |
|---|---|
| `cc62a57` | `salon-app/src/middleware/security.js` (new) + 5 lines in `salon-app/src/app.js` to plug it in |
| `918bd4b` | `salon-app/tests/04-security.test.js` (new, 26 tests) |
| `e69358e` | merge of `main` (a6a011c: Neon + seed fix DATA-1), as the coordinator asked |
| *(this file)* | `project-docs/security-review.md` |

**Reviewed against:** architecture §2 (auth table), §4, §5, §9; API contracts §1–§2; audit 2026-11-20 (S1–S7).
**Scope:** `salon-app/src/**` as on `main` at `a6a011c`. Database: Neon `salon_test_security` (connections use `sslmode=verify-full` against the direct endpoint — good: encrypted and the server certificate is checked).

---

## 1. What I checked and what holds (with the test that shows it)

| Area | Result | Shown by |
|---|---|---|
| Cookie: `HttpOnly`, `SameSite=Lax`, `Path=/`, 12 h idle (`rolling`), `Secure` only in production | OK | SEC-1 |
| No session for visitors who never sign in (`saveUninitialized:false`) | OK | SEC-2 |
| Session id regenerated at sign-in (`auth.js:34`) | OK | AUTH-10 (Backend) |
| Sign-out destroys the server session; old cookie dead; cookie now also cleared | OK (cookie clearing **fixed here**) | SEC-3, AUTH-7 |
| Forged/unsigned session cookie | 401 | SEC-4 |
| Lock-out: attempt written first, then counted in SQL with the real clock; correct password refused while locked; per email; case-insensitive | OK (threshold off by one, see F4) | SEC-5, AUTH-3/12 |
| Same 401 message for unknown email and wrong password; dummy hash compared for unknown emails (`auth.js:12,29`) | OK by code reading; timing not measured (too noisy for a test) — see F8 | AUTH-2 |
| Origin check on every change incl. sign-in (missing, `null`, look-alike, other port → 403) | OK | SEC-6, AUTH-8/11 |
| JSON-only (415) | OK, but also refuses body-less POSTs — see F5 | AUTH-8/11 |
| Bad JSON → 400 in our shape; >100 kB → 413 (was a logged 500) | **fixed here** | SEC-7, SEC-8 |
| zod `.strict()` refuses extra keys, arrays, `__proto__` | OK | SEC-9 |
| Unexpected errors → generic 500, no SQL/stack/constraint names | OK | SEC-10 |
| Headers: helmet (CSP, nosniff …), no `x-powered-by`; `Cache-Control: no-store` on all `/api` answers | OK (`no-store` **added here**) | SEC-11 |
| Deny by default (all data routes after the `req.ctx` check; unknown route 404) | OK | AUTH-15 |
| 403 vs 404 (PRD D3) and `access_denied_log` for both | OK for every `:id` route | IDOR-1…6, AUTH-5/6 |
| Every query scoped by `org_id` (or by an id already proven to be in the salon) | OK — see F9 for two defence-in-depth spots | code reading + IDOR tests |
| IDOR `/api/appointments/:id/{cancel,no-show,complete,reschedule,history}` | other salon 404, other branch 403, unknown 404, nothing changed, all logged | IDOR-1, IDOR-2 (history role: F2) |
| IDOR `/api/customers/:id/note` | other salon 404, receptionist 403, stylist without that customer 403 | IDOR-3 |
| IDOR closures / absences withdraw; closure create; service edit; booking with foreign ids | OK | IDOR-4, IDOR-5, IDOR-6 |
| Stylists never get phone numbers, emails or prices | OK | SEC-12 + Backend's test |
| Customer lookup rate limit (30 / staff user / 10 min → 429, `login_attempts.kind='customer_lookup'`) | was missing → **fixed here** | RATE-1, RATE-2 |
| Seed/reset allow-list (`guard.js`) | OK: exact names + `salon_test_[a-z]{2,20}`; `create-db.js` only interpolates allow-listed names | SEC-15, SEED-3 |
| Secrets only from `.env`; server refuses to start without `SESSION_SECRET` outside tests; no `.env` in git | OK | SEC-16, SEC-17 |

## 2. Findings

Severity: **High** = data of people who should not see it / bypass of a control; **Medium** = design rule broken, limited impact; **Low** = hardening / hygiene.

| # | Severity | Where | Finding | Status |
|---|---|---|---|---|
| F1 | **Medium** | `salon-app/src/routes/data.js:44` | `GET /api/bootstrap` sends **every customer of the salon with phone number** to every desk user — including a receptionist with **no branches** (R-Empty). This also makes the new 30-lookups limit pointless (the whole list arrives in one call). The API contracts have no customer list; customers are found by lookup. | **Requested from Backend**: for desk users send only customers who have a booking at one of `ctx.branchIds` (none for R-Empty), and find others via `POST /api/customers/lookup` (rate-limited). Test SEC-13 (todo) will pass when fixed. |
| F2 | **Medium** | `salon-app/src/routes/data.js:103` | `GET /api/appointments/:id/history` has no role check: a stylist reads the history (incl. notes) of any booking at their branch, e.g. ST1 reads ST2's A16. Contract: O; BM, R only. | **Requested from Backend**: add `deskOnly`. Test IDOR-2b (todo). |
| F3 | Low–Medium | `salon-app/src/routes/data.js:33,36` | Bootstrap sends all shifts and all absences **with reason** (e.g. "sick") of the whole salon to every role, stylists included, and to desk users of other branches. Health-type reasons are personal. | **Requested from Backend**: stylists get only their own absences; others get absences without `reason` unless owner/BM of that stylist's branch. Test SEC-14 (todo). |
| F4 | Low | `salon-app/src/routes/auth.js:26` | Lock-out uses `n > 5`: 5 wrong passwords get 401, the 6th gets 429. Architecture §2 says "5 or more → 429". | **Requested from Backend**: `n >= 5` (and check AUTH-3 still holds), or record a decision that 5 tries are allowed. Test SEC-5b (todo). |
| F5 | Low (functional) | `salon-app/src/app.js:25` | `req.is("application/json")` returns `null` when a request has **no body**, so a body-less `POST /api/auth/logout` (or `…/no-show`, `…/complete`) gets **415**. AI run: `POST logout with no body -> 415 {"error":"415","message":"Please send JSON."}`. Safe, but a `fetch` without body will fail. | **Requested from Frontend**: always send `Content-Type: application/json` and `{}` on POSTs. **Coordinator** (owns app.js) may alternatively allow empty bodies (`req.headers["content-length"] === "0"` / no body) — security-wise both are fine. |
| F6 | Low | `salon-app/src/app.js` (old error handler) | Body-parser errors other than bad JSON (too large, bad charset) became a **logged 500**. | **Fixed here** (`bodyErrors` → 413 / 400). SEC-8. |
| F7 | Low | `salon-app/src/routes/auth.js:42` | Sign-out destroyed the server session but did not tell the browser to drop the cookie. | **Fixed here** (`clearSessionCookie`). SEC-3. |
| F8 | Low | `salon-app/src/routes/auth.js:12`, `salon-app/src/db/seed.js:17` | Dummy hash uses cost **10**; seed hashes default to cost 10 (tests use 4). Architecture says bcrypt **cost 12**. Today they match, so timing is equal; if real passwords move to 12, the dummy must too or unknown emails answer faster. | **Requested from Backend**: one constant `BCRYPT_COST = 12` used by both seed and dummy hash. |
| F9 | Low (defence in depth) | `data.js:107`, `data.js:165`, `data.js:198`, `booking.js:156` | A few queries filter by an id already proven to belong to the salon, but not by `org_id` themselves (history events, closure/absence update, `works` check). Not exploitable today. | **Requested from Backend**: add `AND org_id=$n` when touching these lines. |
| F10 | Low | `data.js:172`, `data.js:122`, `booking.js:13` | Some strings have no max length (`stylist_id`, `phone`, booking ids). Body limit 100 kB caps it; not exploitable. | **Requested from Backend**: `.max(64)` on ids, `.max(30)` on phone. |
| F11 | Low | `data.js:175,195` | Absences are found via `JOIN branch_access`: a stylist with no branch can't get an absence recorded/withdrawn (404 even for the owner). Functional, not a leak. | Backend (note only). |
| F12 | Low | `app.js:34` | `pruneSessionInterval:false` → expired sessions never deleted (they are ignored on read, so no security impact; table grows). `login_attempts` also never cleaned. | Backend/Coordinator: a small clean-up in `reset`/a script later. |
| F13 | Low | `app.js:64` | `console.error(err)` logs the full database error, which can include values (e.g. a phone). Server log only. | Note; fine for the MVP. |
| F14 | Low | `config.js:13` | Fixed fallback secret when `NODE_ENV=test` and no `SESSION_SECRET`. Fine for tests; never run the online demo with `NODE_ENV=test`. No minimum length check on `SESSION_SECRET`. | Backend (optional): refuse secrets shorter than 32 characters outside tests. |
| F15 | Info | `data.js:122` | `created_via` is free text from the client (max 60) — a desk user could label a customer "WhatsApp". | Backend (optional): enum. |

## 3. What the middleware does (`salon-app/src/middleware/security.js`)

| Export | Plugged in at (`app.js`) | Effect |
|---|---|---|
| `noStore` | line 19, `/api` | `Cache-Control: no-store` on every API answer (phones and names never cached) |
| `bodyErrors` | line 30, right after `express.json` | 413 for >100 kB, 400 `VALIDATION_FAILED` for other parser errors; everything else passes through |
| `clearSessionCookie` | line 52, `POST /api/auth/logout` | expires `salon.sid` in the browser |
| `customerLookupLimit` | line 55, `/api/customers` after deny-by-default | `POST /api/customers` and `POST /api/customers/lookup`: insert into `login_attempts (kind='customer_lookup')` **first**, then count in SQL with the real clock; >30 per staff user in 10 min → 429. Stylists are not counted (the route refuses them). Works across several server instances (no memory). |

`app.js` diff: 1 import + 4 `app.use/app.post` lines, nothing else changed.

## 4. `npm audit` (AI run, 2026-11-23)

**Server (`salon-app/`)** — 1 high:
```
zod  <4.6.6
Severity: high
Zod can exhaust memory while validating oversized constrained collections - https://github.com/advisories/GHSA-mrhx-c7xc-m3w5
fix available via `npm audit fix --force`
Will install zod@4.6.7, which is a breaking change
1 high severity vulnerability
```
Assessment: our schemas have no arrays/collections and bodies are capped at 100 kB, so practical risk is low today. **Requested from Backend:** plan the zod 3 → 4 upgrade after the MVP (breaking change; not today).

**Client (`salon-app/client/`)** — 2 moderate:
```
react-router  6.0.0 - 7.17.0
Severity: moderate
React Router: Open redirect via backslash in <Link> and useNavigate (CVE-2025-68470 bypass) - https://github.com/advisories/GHSA-wrjc-x8rr-h8h6
React Router: Arbitrary Constructor Injection via deserializeErrors() in React Router SSR Hydration - https://github.com/advisories/GHSA-337j-9hxr-rhxg
fix available via `npm audit fix --force`
Will install react-router-dom@7.18.6, which is a breaking change
  react-router-dom  6.0.0-alpha.0 - 7.17.0
2 moderate severity vulnerabilities
```
Assessment: no SSR here; the open redirect needs links built from user input. **Requested from Frontend:** never pass user text into `<Link to>`/`navigate()`; upgrade to react-router 7 after the MVP.

## 5. Test run (AI run, 2026-11-23, Security session, database `salon_test_security` on Neon, after merging `main` a6a011c)

Command: `npm test` in `salon-app/` (runs **all** test files: 01, 02, 03 by Backend, 04 by Security). Exit code **0**.
`⚠` = `todo` test = an open finding above (runs and fails on purpose, does not fail the suite). Durations removed for readability.

```
> node --test --test-concurrency=1 tests/
✔ SEED-1: seed loads PRD §30 + S-1 rows (28 appointments, 5 Demo branches, branch phones)
✔ SEED-2: every phone (customers and branches) is in the fake range
✔ DB-T1: one stylist, overlapping times -> 23P01 no_stylist_overlap
✔ DB-T2: back-to-back is allowed
✔ DB-T3/T9: links to another salon's branch or customer are refused (23503)
✔ DB-T4: a cancelled booking frees the time
✔ DB-T6: one customer in two chairs -> 23P01 no_customer_overlap
✔ DB-T7: a booking that ends before it starts -> 23514
✔ DB-T8: the buffer blocks the stylist, not the customer
✔ DB-T5 (automated): two connections book the same stylist time; exactly one wins
✔ SEED-3: the loader refuses databases that are not on the allow-list
✔ Database timezone is UTC on a brand-new connection (audit M5)
✔ AUTH-1: correct email + password -> 200 and an HttpOnly session cookie
✔ AUTH-2: wrong password and unknown email give the same 401 message
✔ AUTH-3/12: 10 wrong passwords at once -> locked; even the right password then gets 429
✔ AUTH-4: branch list per role (deny by default)
✔ AUTH-5: another salon's branch -> 404 (not found)
✔ AUTH-6: same salon, not my branch -> 403, and the refusal is logged
✔ AUTH-7: sign out ends the session
✔ AUTH-8/11: changes need our Origin and JSON — sign-in included
✔ AUTH-10: the session id changes at sign-in (no fixation)
✔ AUTH-14: removed access works at once (no new sign-in needed)
✔ AUTH-15: not signed in -> 401 everywhere; unknown route -> 404
✔ Stylists never receive phone numbers or prices (PRD §13, §24.9)
✔ Other salon sees none of Demo Salon's data
✔ AC-01: each rule refuses with its exact name and saves nothing
✔ Booking works, ends exactly at closing are fine, and a clash is refused
✔ OQ-19: one customer cannot be in two chairs (CUSTOMER_CONFLICT)
✔ AC-02: 10 parallel requests for one slot -> exactly 1 success
✔ Stylists and other branches cannot book (403); other salon gets 404
✔ AC-04: cancel (late flag), no-show and complete follow the state rules and write history
✔ AC-05: reschedule is all-or-nothing; a failed move leaves the original unchanged
✔ AC-09: one customer per phone in a salon (DUPLICATE_PHONE); fake numbers only
✔ AC-06 + R-1: a branch manager adds a closure at their own branch only; affected bookings are counted, none changed
✔ R-1a: a branch manager can record an absence for a shared stylist; other branches' bookings are reported
✔ AC-07: weekly summary from the database equals PRD §30.8
✔ AC-10: 'revenue' appears in no API field
✔ SEC-1: session cookie is HttpOnly, SameSite=Lax, Path=/, 12-hour lifetime, not Secure on the laptop
✔ SEC-2: visitors who never sign in get no session cookie (saveUninitialized: false)
✔ SEC-3: sign-out clears the cookie and the old cookie no longer works
✔ SEC-4: a forged/unsigned session id is refused
✔ SEC-5: lock-out is per email, written first, and the correct password is refused while locked
⚠ SEC-5b: lock-out starts at the 5th failure (architecture §2: '5 or more → 429') # Backend: auth.js uses n > 5, so 5 failures get 401 and only the 6th gets 429
✔ SEC-6: Origin 'null' and a look-alike origin are refused, on sign-in too
✔ SEC-7: invalid JSON -> 400 with our error shape, no stack trace or parser text
✔ SEC-8: oversized JSON (over 100 kB) -> 413, not a 500
✔ SEC-9: wrong JSON shapes are refused (array body, extra keys, __proto__)
✔ SEC-10: a database surprise is a generic 500 — no SQL, no stack, no constraint names
✔ SEC-11: security headers on API answers (no x-powered-by, nosniff, no-store)
✔ IDOR-1: /api/appointments/:id/* — other salon 404, other branch 403, unknown id 404; nothing changes; all logged
✔ IDOR-2: stylists cannot change bookings, even their own
⚠ IDOR-2b: stylists cannot read booking history (API contracts: O; BM, R only) # Backend: GET /appointments/:id/history has no role check; ST1 reads ST2's A16 history
✔ IDOR-3: /api/customers/:id/note — other salon 404, receptionist 403, stylist without that customer 403
✔ IDOR-4: /api/closures/:id/withdraw — other salon 404, other branch 403, desk/stylist 403
✔ IDOR-5: /api/absences/:id/withdraw — other salon 404, BM of another branch 403, desk 403
✔ IDOR-6: branches, closures, services and bookings with ids from elsewhere
✔ SEC-12: stylists never receive phone numbers, emails or prices
⚠ SEC-13: a receptionist with no branches gets no customer phone numbers # Backend: /api/bootstrap sends every salon customer with phone to every desk user (R-Empty included), which also bypasses the 30-lookup limit
⚠ SEC-14: stylists don't see other stylists' absence reasons # Backend: /api/bootstrap sends every absence (with reason, e.g. 'sick') to every role
✔ RATE-1: 30 customer lookups per staff user per 10 minutes, then 429; others unaffected; stylists not counted
✔ RATE-2: parallel lookups cannot slip past the limit (written first, then counted)
✔ SEC-15: seed/reset only touch allow-listed databases
✔ SEC-16: outside tests the server refuses to start without SESSION_SECRET
✔ SEC-17: no .env file is tracked by git
ℹ tests 64
ℹ suites 0
ℹ pass 60
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 4
ℹ duration_ms 346234.2809
```

This shows the code **on this branch** passes these checks on one AI run. It does not show the system is secure: timing equality (F8) was not measured, the online demo (HTTPS, `trust proxy`, `Secure` cookie) was not tested (cut today), and the React screens were not reviewed beyond `npm audit`.

## 6. Requests for other sessions (summary)

**Backend** (`routes/`, `services/`, `db/`, `lib/`):
1. F1 — limit bootstrap customers to the user's branches (R-Empty: none). *(Medium)*
2. F2 — `deskOnly` on `GET /api/appointments/:id/history`. *(Medium)*
3. F3 — don't send other stylists' absence reasons (and shifts) to stylists. *(Low–Medium)*
4. F4 — lock-out `n >= 5` (or a decision row keeping 6). 
5. F8 — one `BCRYPT_COST = 12` for seed and dummy hash.
6. F9, F10, F11, F14, F15 — small hardening when those lines are touched.
7. zod 4 upgrade after the MVP.
When F1–F4 are fixed, remove `{ todo: … }` from SEC-13, IDOR-2b, SEC-14, SEC-5b in `tests/04-security.test.js` (or ask Security to).

**Frontend** (`client/`):
1. F5 — send `Content-Type: application/json` and `{}` on every POST (logout, no-show, complete), else 415.
2. Handle `429` on customer create/lookup ("Too many customer lookups. Please wait 10 minutes.") and `413`.
3. Never pass user text to `<Link to>` / `navigate()`; react-router upgrade after the MVP.

**Coordinator** (`app.js`):
1. Merge the 5 lines in `app.js` (import + 4 uses) — order matters: `bodyErrors` right after `express.json`, `customerLookupLimit` after the deny-by-default line.
2. Optional F5 alternative: let body-less POSTs past the 415 check.
3. F12 — session/`login_attempts` clean-up later.

**Developer:** run `npm test` yourself on your own database and paste the output next to this AI run.

---

# Round 2 — STY-1 (stylist Complete) and BRK-1 (stylist breaks), 2026-11-23

**Who:** Security session (AI). **Asked by:** coordinator. **Code reviewed:** `main` after `0a42c8b` / `d2efe26` (merged into this branch first). Files: `salon-app/src/services/booking.js` (`changeState`, `lockBooked`, `checkBooking`), `salon-app/src/services/breaks.js`, `salon-app/src/services/slots.js`, `salon-app/src/routes/data.js` (breaks routes, bootstrap `breaks`), `salon-app/src/db/migrations/003_staff_breaks.sql`.
**New commit:** `e04143a` — `salon-app/tests/06-security-breaks.test.js` (12 tests). **Report commit:** see `git log` (this section).

## R2.1 Round-1 findings: status after Backend's changes (seen in code + 04-security tests now without `todo`)
| # | Status |
|---|---|
| F1 bootstrap customer phones to every desk user | **Fixed by Backend** (`data.js` ~l.46: owner all; BM/R only customers with a booking at their branches or added there). SEC-13 passes. |
| F2 history readable by stylists | **Fixed by Backend** (`deskOnly`, `data.js:121`). IDOR-2b passes. |
| F3 absence reasons to stylists | **Fixed by Backend** (`data.js` ~l.38, ~l.84). SEC-14 passes. |
| F4 lock-out off by one | **Fixed by Backend** (`auth.js:26` `n >= 5`). SEC-5b passes. |
| F5 body-less POST → 415 | Open (Frontend/Coordinator), unchanged. |
| F8 one bcrypt cost constant (12) | **Still open** (`auth.js:12` cost 10; `seed.js` default 10). |
| F9–F15 | Open, Low, unchanged. |

## R2.2 What was checked and holds
| Check | Result | Test |
|---|---|---|
| STY-1: stylist completes **own** booking once started; desk still only after the end | OK | STY-SEC-1 |
| Audit event: `actor_membership_id` = the stylist's membership, note "completed by stylist" | OK | STY-SEC-1 |
| Another stylist's booking at my branch → 403; checked **before** the state (an already-completed booking of someone else also answers 403, not 409, so its state does not leak) | OK | STY-SEC-2 |
| Other branch → 403; other salon → 404 (also from a stylist of the other salon); unknown id → 404; every refusal written to `access_denied_log` | OK | STY-SEC-3 |
| Stylist cancel / no-show / reschedule / history still 403, even on their own started booking | OK | STY-SEC-4 |
| Two parallel Completes → exactly one 200, one 409, one history event (row lock `FOR UPDATE`) | OK | STY-SEC-5 |
| Extra body fields on Complete ignored; errors carry no internals | OK | STY-SEC-6 |
| BRK-1 create: stylists only (owner, BM, R, other salon's owner → 403, logged); other salon's branch → 404; branch not mine → 403 | OK | BRK-SEC-1 |
| A stylist can't create a break for someone else (`staff_id`/`stylist_id`/`org_id` refused by `.strict()`; the stylist always comes from the session); bounds (15–120, steps of 15, grid, date/time formats, `branch_id` ≤ 64) → 400/422, never 500 | OK | BRK-SEC-2 |
| Race: 10 parallel overlapping breaks → exactly one 201, others 409 `BREAK_OVERLAP`; no constraint name in the answer (exclusion constraint `no_break_overlap`) | OK | BRK-SEC-3 |
| Withdraw: other stylist 403, BM / owner 403, other salon 404, unknown 404 (logged); own → 200 | OK | BRK-SEC-4 |
| Bootstrap `breaks`: stylist own only; BM/R their branches; R-Empty, other salon, other salon's stylist none; only `id, stylist, branch, date, start, minutes` (no creator) | OK | BRK-SEC-5 (+ Backend's 05-breaks) |
| Slot search refuses stylists (403) and visitors (401), so stylists can't read others' free/busy | OK | BRK-SEC-6 |
| Every new query filters by `org_id`; ids come from the session (`ctx.staffId`, `ctx.orgId`) | OK (code reading) | — |

## R2.3 Findings (round 2)
| # | Severity | Where | Finding | Status |
|---|---|---|---|---|
| F16 | Low | `salon-app/src/services/breaks.js:14-19,34` | No date horizon for breaks: a stylist can add a break years ahead. AI probe: `break in 2099 -> 201`. Bookings are limited to the salon's horizon; breaks are not. | **Requested from Backend**: refuse dates beyond `orgs.booking_horizon_days` (or e.g. 60 days) with 400/422. |
| F17 | Low (product) | `salon-app/src/services/breaks.js:12,61` | The 90-minute daily limit is only a flag: a stylist can fill a whole shift with breaks and become unbookable. AI probe: five breaks 10:00–19:00 on Wed 2 Dec → all 201, `minutes_today: 540, over_limit: true`. By design (BRK-1), but it only helps if the desk can see the flag. | **Decision for Razeen/Coordinator**: keep as a flag (then **Frontend**: show `over_limit` to the BM/desk), or add a hard cap. |
| F18 | Info | `salon-app/src/services/booking.js:171` | A stylist can mark Complete one minute after the start (by design, STY-1). The weekly summary then counts it as completed even if the customer leaves. Not a security issue; the history note "completed by stylist" keeps it traceable. | Note only. |
| F19 | Info | `salon-app/src/services/breaks.js:67-77` | Withdraw does not re-check branch access: a stylist removed from a branch can still withdraw their own future break there. Only their own data; harmless. | Note only. |

No High or Medium findings in STY-1 / BRK-1. No tests needed `todo` this round.

## R2.4 Requests for other sessions
- **Backend:** F16 (break horizon); F8 still open (one `BCRYPT_COST = 12`).
- **Frontend:** F17 — if the flag is kept, show `over_limit` breaks to the BM/desk; F5 unchanged (send `{}` JSON on body-less POSTs such as Complete and withdraw).
- **Coordinator / Razeen:** F17 decision (flag vs hard cap).

## R2.5 Test run — AI run on salon_test_security (Neon), 2026-11-23, after merging `main` (d2efe26)
Command: `npm test` in `salon-app/` — all files 01–06. Durations removed.
Exit code **0**: **93 tests, 93 pass, 0 fail, 0 todo**.

```
> node --test --test-concurrency=1 tests/
✔ SEED-1: seed loads PRD §30 + S-1 rows (28 appointments, 5 Demo branches, branch phones)
✔ SEED-2: every phone (customers and branches) is in the fake range
✔ DB-T1: one stylist, overlapping times -> 23P01 no_stylist_overlap
✔ DB-T2: back-to-back is allowed
✔ DB-T3/T9: links to another salon's branch or customer are refused (23503)
✔ DB-T4: a cancelled booking frees the time
✔ DB-T6: one customer in two chairs -> 23P01 no_customer_overlap
✔ DB-T7: a booking that ends before it starts -> 23514
✔ DB-T8: the buffer blocks the stylist, not the customer
✔ DB-T5 (automated): two connections book the same stylist time; exactly one wins
✔ SEED-3: the loader refuses databases that are not on the allow-list
✔ Database timezone is UTC on a brand-new connection (audit M5)
✔ AUTH-1: correct email + password -> 200 and an HttpOnly session cookie
✔ AUTH-2: wrong password and unknown email give the same 401 message
✔ AUTH-3/12: 10 wrong passwords at once -> locked; even the right password then gets 429
✔ AUTH-4: branch list per role (deny by default)
✔ AUTH-5: another salon's branch -> 404 (not found)
✔ AUTH-6: same salon, not my branch -> 403, and the refusal is logged
✔ AUTH-7: sign out ends the session
✔ AUTH-8/11: changes need our Origin and JSON — sign-in included
✔ AUTH-10: the session id changes at sign-in (no fixation)
✔ AUTH-14: removed access works at once (no new sign-in needed)
✔ AUTH-15: not signed in -> 401 everywhere; unknown route -> 404
✔ Stylists never receive phone numbers or prices (PRD §13, §24.9)
✔ Other salon sees none of Demo Salon's data
✔ AC-01: each rule refuses with its exact name and saves nothing
✔ Booking works, ends exactly at closing are fine, and a clash is refused
✔ OQ-19: one customer cannot be in two chairs (CUSTOMER_CONFLICT)
✔ AC-02: 10 parallel requests for one slot -> exactly 1 success
✔ Stylists and other branches cannot book (403); other salon gets 404
✔ AC-04: cancel (late flag), no-show and complete follow the state rules and write history
✔ AC-05: reschedule is all-or-nothing; a failed move leaves the original unchanged
✔ AC-09: one customer per phone in a salon (DUPLICATE_PHONE); fake numbers only
✔ AC-06 + R-1: a branch manager adds a closure at their own branch only; affected bookings are counted, none changed
✔ R-1a: a branch manager can record an absence for a shared stylist; other branches' bookings are reported
✔ AC-07: weekly summary from the database equals PRD §30.8
✔ AC-10: 'revenue' appears in no API field
✔ Slot search (PRD §9.5): up to 20 free starts, each passes the booking rules; free/busy only
✔ Slot search: closed day, past day and no branch give an empty list
✔ Slot search access: stylist 403, other branch 403, other salon 404, bad input 400
✔ Customer lookup (API contracts §2.4): found / not found by exact phone; stylist 403; non-fake 400
✔ A customer added at a branch stays on that branch's screens (migration 002), and only there
✔ STY-1: a stylist completes their OWN booking once it has started; not before; never someone else's
✔ SEC-1: session cookie is HttpOnly, SameSite=Lax, Path=/, 12-hour lifetime, not Secure on the laptop
✔ SEC-2: visitors who never sign in get no session cookie (saveUninitialized: false)
✔ SEC-3: sign-out clears the cookie and the old cookie no longer works
✔ SEC-4: a forged/unsigned session id is refused
✔ SEC-5: lock-out is per email, written first, and the correct password is refused while locked
✔ SEC-5b: lock-out starts at the 5th failure (architecture §2: '5 or more → 429')
✔ SEC-6: Origin 'null' and a look-alike origin are refused, on sign-in too
✔ SEC-7: invalid JSON -> 400 with our error shape, no stack trace or parser text
✔ SEC-8: oversized JSON (over 100 kB) -> 413, not a 500
✔ SEC-9: wrong JSON shapes are refused (array body, extra keys, __proto__)
✔ SEC-10: a database surprise is a generic 500 — no SQL, no stack, no constraint names
✔ SEC-11: security headers on API answers (no x-powered-by, nosniff, no-store)
✔ IDOR-1: /api/appointments/:id/* — other salon 404, other branch 403, unknown id 404; nothing changes; all logged
✔ IDOR-2: stylists cannot change bookings, even their own — except Complete of their own once started (STY-1)
✔ IDOR-2b: stylists cannot read booking history (API contracts: O; BM, R only)
✔ IDOR-3: /api/customers/:id/note — other salon 404, receptionist 403, stylist without that customer 403
✔ IDOR-4: /api/closures/:id/withdraw — other salon 404, other branch 403, desk/stylist 403
✔ IDOR-5: /api/absences/:id/withdraw — other salon 404, BM of another branch 403, desk 403
✔ IDOR-6: branches, closures, services and bookings with ids from elsewhere
✔ SEC-12: stylists never receive phone numbers, emails or prices
✔ SEC-13: a receptionist with no branches gets no customer phone numbers
✔ SEC-14: stylists don't see other stylists' absence reasons
✔ RATE-1: 30 customer lookups per staff user per 10 minutes, then 429; others unaffected; stylists not counted
✔ RATE-2: parallel lookups cannot slip past the limit (written first, then counted)
✔ SEC-15: seed/reset only touch allow-listed databases
✔ SEC-16: outside tests the server refuses to start without SESSION_SECRET
✔ SEC-17: no .env file is tracked by git
✔ BRK: a stylist adds a break inside the shift -> 201 with the day's minutes, flag and affected bookings
✔ BRK: 15-minute grid and minutes 15..120 in steps of 15, else 400
✔ BRK: outside the shift, absent, in the past, overlapping own break
✔ BRK: stylists only (O, BM, R 403); not my branch 403; another salon's branch 404
✔ BRK: withdraw own break only, and only before it ends
✔ BRK: no booking during a break (STAFF_ON_BREAK); back-to-back at both edges is fine
✔ BRK: slot search never offers a time inside a break
✔ BRK: a booking can't be moved into a break; the original stays unchanged
✔ BRK: bootstrap shows active breaks — stylist own only, owner all, BM / R their branches, R-Empty none
✔ BRK: over 90 minutes in a day is allowed but flagged; exactly 90 is not
✔ BRK: bookings already in the break time are counted and left unchanged
✔ STY-SEC-1: desk can't complete before the end; the stylist completes their own started booking; actor is the stylist
✔ STY-SEC-2: another stylist's booking -> 403 (same branch) and logged; state is checked only after ownership
✔ STY-SEC-3: other branch -> 403, other salon -> 404, unknown -> 404, all logged, nothing changes
✔ STY-SEC-4: stylists still can't cancel, no-show or move — not even their own started booking
✔ STY-SEC-5: two parallel Completes of the same booking -> exactly one 200, one history event
✔ STY-SEC-6: stylist Complete body is ignored safely and errors carry no internals
✔ BRK-SEC-1: only stylists create breaks — desk roles and other salon's owner 403; other salon's branch 404; not my branch 403
✔ BRK-SEC-2: a stylist can't create a break for someone else; strict, bounded input; no 500s
✔ BRK-SEC-3: 10 parallel overlapping breaks -> exactly one 201, the rest 409 BREAK_OVERLAP (no constraint names)
✔ BRK-SEC-4: withdraw — other stylist 403, desk 403, other salon 404, unknown 404; owner of the break 200; logged
✔ BRK-SEC-5: who sees which breaks in bootstrap — no other stylist's, no other branch's, no other salon's
✔ BRK-SEC-6: stylists can't use slot search to see other stylists' free/busy times
ℹ tests 93
ℹ suites 0
ℹ pass 93
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 591446.8174
```

This is one AI run on this branch. It does not prove the system is secure; the developer's own run is still needed.
