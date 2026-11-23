# Milestone 2 — Tests (database, seed, sign-in, branch access)

Columns per protocol §16. Statuses: NOT RUN · PASS · FAIL · BLOCKED. **PASS needs saved output that says who ran it.**

**Test IDs (renamed 2026-11-23 to remove a clash):** `DB-T1`–`DB-T9` = the tests in `db-proof.sql` (its output prints them as T1…T9); `SEED-1`–`3` were T7–T9 in this file; `AUTH-1`–`15` were T10–T24.

**AI run on Neon (2026-11-23):** `evidence-neon-npm-test-ai-run.txt` shows `npm test` 37/37 passing on the Neon `salon_test` database (decision DB-2); `evidence-neon-e2e-ai-run.txt` shows an HTTP check (sign-in, bootstrap, summary, closure refusal, logout, 403). Both were run by an AI session (the coordinator), **not** by the developer. The evidence files themselves carry no date or runner line; the run is attributed by the file name and the coordinator's report. Where a row's planned steps differ from the automated test (AUTH-3 plans 5 wrong passwords in a row, the test sends 10 at once; AUTH-12's "≤5 processed" is not asserted on its own; SEED-1 checks 28 appointments and 5 Demo branches with phones), **PASS means the automated test's own assertions passed**. AUTH-9 and AUTH-13 have no automated test and stay NOT RUN. **Developer's own run (Checkpoint 1, 2026-11-23):** `evidence-neon-npm-test-developer-run-2026-11-23.txt`, 37/37 pass, 0 fail, pasted by the developer. It covers the code before the four session branches were merged (04-security and slot-search tests not included).

## A. Database guarantees (architecture §10)
Run by the developer in `psql` against `salon_test` (PostgreSQL 19). Becomes automated DB tests during implementation.

| Test ID | Req ID | Description | Preconditions | Steps | Expected | Actual | Status | Evidence | Notes |
|---|---|---|---|---|---|---|---|---|---|
| DB-T1 | US-06, NFR-02 | Stylist double booking refused | `db-proof.sql` tables | ST2 14:30–15:15, then 15:00–15:45 | 2nd insert `23P01 no_stylist_overlap` | As expected | PASS | `evidence-db-proof-2026-11-20.txt`, `evidence-db-proof-extended-2026-11-21.txt` (developer) | |
| DB-T2 | US-06 | Back-to-back allowed | DB-T1 | ST2 15:15–16:00 | Saved | As expected | PASS | same (developer) | |
| DB-T3 | US-14, NFR-01 | Other salon's branch refused | — | Demo booking at X-Main | `23503` foreign key | As expected | PASS | same (developer) | |
| DB-T4 | US-09 | Cancelling frees the time | DB-T1 | Cancel 14:30; book 14:30 for Asha | Saved | As expected | PASS | same (developer) | Step text corrected 2026-11-20 |
| DB-T5 | US-07, AC-02 | Two connections book the same time at once | two `psql` windows | BEGIN + insert in A; same in B; COMMIT A | B waits, then `23P01` | Developer: "it was freezed until i commit" | PASS — developer-reported, **output not saved** | none | Re-run and paste both windows (issue I3) |
| DB-T6 | OQ-19 | One customer in two chairs refused | DB-T2 | Karthik with ST1 15:30–16:15 | `23P01 no_customer_overlap` | As expected | PASS | same (developer) | |
| DB-T7 | ERD CHECK | Booking that ends before it starts | — | Insert end < start | `23514` check | As expected | PASS | `evidence-db-proof-extended-2026-11-21.txt` (developer) | Added after audit S7 |
| DB-T8 | Buffers (PRD §9.1) | 15-minute buffer blocks the stylist, not the customer | — | ST1 12:00–12:45 (block to 13:00); ST1 12:45 → refused; Ravi with ST2 12:45 → saved | As named | As expected | PASS | same (developer) | |
| DB-T9 | US-14, NFR-01 | Other salon's customer refused | — | Demo booking for X-C1 | `23503` foreign key | As expected | PASS | same (developer) | |

## B. Seed (AC-11)
| Test ID | Req ID | Description | Preconditions | Steps | Expected | Actual | Status | Evidence | Notes |
|---|---|---|---|---|---|---|---|---|---|
| SEED-1 | AC-11, REQ-DEC-S1 | Seed loads completely | migrations run | Load seed into `salon_test` | PRD §30 rows (21 reference-week Demo rows + B01, B02 + X01) **plus** S-1 rows (E01–E03, W01–W02; BM-East, BM-West, ST4, ST5) and each branch's fake phone number (C-PHONE) | ✔ `SEED-1: seed loads PRD §30 + S-1 rows (28 appointments, 5 Demo branches, branch phones)` | PASS (AI run + developer run) | `evidence-neon-npm-test-ai-run.txt` (AI run) + `evidence-neon-npm-test-developer-run-2026-11-23.txt` (developer, 37/37) | |
| SEED-2 | AC-11 | Fictional data only | SEED-1 | Check phones and names | Every phone `^\+919000000\d{3}$`; only seed names | ✔ `SEED-2: every phone (customers and branches) is in the fake range` | PASS (AI run + developer run) | `evidence-neon-npm-test-ai-run.txt` (AI run) + `evidence-neon-npm-test-developer-run-2026-11-23.txt` (developer, 37/37) | |
| SEED-3 | — | Loader refuses other databases | — | Run against `salon` and `prod_devcopy` | Both refused (exact allow-list, issue I4) | ✔ `SEED-3: the loader refuses databases that are not on the allow-list` | PASS (AI run + developer run) | `evidence-neon-npm-test-ai-run.txt` (AI run) + `evidence-neon-npm-test-developer-run-2026-11-23.txt` (developer, 37/37) | |

## C. Sign-in and access (API §2.1, PRD §5–§6)
| Test ID | Req ID | Description | Preconditions | Steps | Expected | Actual | Status | Evidence | Notes |
|---|---|---|---|---|---|---|---|---|---|
| AUTH-1 | NFR-05 | Sign in | seed | Correct email + password | `200`, HttpOnly cookie | ✔ `AUTH-1: correct email + password -> 200 and an HttpOnly session cookie` | PASS (AI run + developer run) | `evidence-neon-npm-test-ai-run.txt` (AI run) + `evidence-neon-npm-test-developer-run-2026-11-23.txt` (developer, 37/37) | |
| AUTH-2 | NFR-05 | Same answer for wrong password and unknown email | seed | Both | `401`, same message, similar time | ✔ `AUTH-2: wrong password and unknown email give the same 401 message` | PASS (AI run + developer run) | `evidence-neon-npm-test-ai-run.txt` (AI run) + `evidence-neon-npm-test-developer-run-2026-11-23.txt` (developer, 37/37) | |
| AUTH-3 | SEC | Lock-out | seed | 5 wrong passwords | Further tries `429` | ✔ `AUTH-3/12: 10 wrong passwords at once -> locked; even the right password then gets 429` | PASS (AI run + developer run) | `evidence-neon-npm-test-ai-run.txt` (AI run) + `evidence-neon-npm-test-developer-run-2026-11-23.txt` (developer, 37/37) | |
| AUTH-4 | US-02, AC-03 | Branch list per role | seed | `GET /api/branches` as O1 / BM-North / R-Central / R-Empty / ST1 | 5 / North / Central / `[]` / Central | ✔ `AUTH-4: branch list per role (deny by default)` | PASS (AI run + developer run) | `evidence-neon-npm-test-ai-run.txt` (AI run) + `evidence-neon-npm-test-developer-run-2026-11-23.txt` (developer, 37/37) | |
| AUTH-5 | US-14, AC-03 | Other salon → not found | seed | X-Owner `GET /api/branches/:id` for a Demo branch | `404` | ✔ `AUTH-5: another salon's branch -> 404 (not found)` | PASS (AI run + developer run) | `evidence-neon-npm-test-ai-run.txt` (AI run) + `evidence-neon-npm-test-developer-run-2026-11-23.txt` (developer, 37/37) | needs `GET /api/branches/:id` (audit S6) |
| AUTH-6 | US-14, AC-03 | Other branch → forbidden + logged | seed | R-Central `GET /api/branches/:north` | `403` + `access_denied_log` row | ✔ `AUTH-6: same salon, not my branch -> 403, and the refusal is logged` | PASS (AI run + developer run) | `evidence-neon-npm-test-ai-run.txt` (AI run) + `evidence-neon-npm-test-developer-run-2026-11-23.txt` (developer, 37/37) | |
| AUTH-7 | NFR-05 | Sign out ends the session | signed in | Logout, then `/me` | `401`; session row gone | ✔ `AUTH-7: sign out ends the session` | PASS (AI run + developer run) | `evidence-neon-npm-test-ai-run.txt` (AI run) + `evidence-neon-npm-test-developer-run-2026-11-23.txt` (developer, 37/37) | |
| AUTH-8 | SEC | Cross-site and non-JSON refused | signed in | Wrong `Origin`; non-JSON body | `403` / `415` | ✔ `AUTH-8/11: changes need our Origin and JSON — sign-in included` | PASS (AI run + developer run) | `evidence-neon-npm-test-ai-run.txt` (AI run) + `evidence-neon-npm-test-developer-run-2026-11-23.txt` (developer, 37/37) | |
| AUTH-9 | arch §2 (W1b) | First password must be changed | user with `must_change_password` | Call other routes | `403 password_change_required` | — | NOT RUN | — | **No automated test with this ID in `02-auth-access.test.js`** (2026-11-23) — not covered by the 37/37 run |
| AUTH-10 | SEC | No session fixation | — | Compare session id before/after sign-in | Different | ✔ `AUTH-10: the session id changes at sign-in (no fixation)` | PASS (AI run + developer run) | `evidence-neon-npm-test-ai-run.txt` (AI run) + `evidence-neon-npm-test-developer-run-2026-11-23.txt` (developer, 37/37) | audit S6 |
| AUTH-11 | SEC | Sign-in needs our `Origin` | — | Sign-in with missing/foreign `Origin` | `403` | ✔ `AUTH-8/11: changes need our Origin and JSON — sign-in included` | PASS (AI run + developer run) | `evidence-neon-npm-test-ai-run.txt` (AI run) + `evidence-neon-npm-test-developer-run-2026-11-23.txt` (developer, 37/37) | audit S6 |
| AUTH-12 | SEC | Lock-out holds under parallel tries | — | 10 wrong passwords at once; then the right one | ≤5 processed; rest `429`; right password `429` while locked | ✔ `AUTH-3/12: 10 wrong passwords at once -> locked; even the right password then gets 429` | PASS (AI run + developer run) | `evidence-neon-npm-test-ai-run.txt` (AI run) + `evidence-neon-npm-test-developer-run-2026-11-23.txt` (developer, 37/37) | audit S6 |
| AUTH-13 | arch §2 | Change-password rules | signed in | Wrong current / short new / valid | `422` (counted) / `400` / `204`; other sessions end; session id changes | — | NOT RUN | — | audit S6 · **No automated test with this ID in `02-auth-access.test.js`** (2026-11-23) — not covered by the 37/37 run |
| AUTH-14 | NFR-01, AC-03 | Removed access works at once | R-Central signed in | Owner removes Central; old cookie calls Central | `403` | ✔ `AUTH-14: removed access works at once (no new sign-in needed)` | PASS (AI run + developer run) | `evidence-neon-npm-test-ai-run.txt` (AI run) + `evidence-neon-npm-test-developer-run-2026-11-23.txt` (developer, 37/37) | audit S6 |
| AUTH-15 | AC-03 | Deny by default | — | Any `/api/*` without signing in; unknown route | `401` / `404` | ✔ `AUTH-15: not signed in -> 401 everywhere; unknown route -> 404` | PASS (AI run + developer run) | `evidence-neon-npm-test-ai-run.txt` (AI run) + `evidence-neon-npm-test-developer-run-2026-11-23.txt` (developer, 37/37) | audit S6 |

## D. Forecast scenarios
| Scenario | Covered by |
|---|---|
| Session expires while a screen is open | AUTH-7 + a 12-hour idle test (to add) |
| A deactivated user keeps an old cookie | AUTH-14 (same mechanism) |
| Someone guesses ids of another branch or salon | AUTH-5, AUTH-6 |
| Empty database on first run | SEED-1 (fresh `salon_test`) |
| Database timezone not UTC on a new connection | To add: `SHOW timezone` after migrating (issue I5) |
| Many sign-in attempts at once | AUTH-12 |
