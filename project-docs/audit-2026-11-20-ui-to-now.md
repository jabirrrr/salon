# Audit: Milestone 1 UI to now (2026-11-20)

| Field | Value |
|---|---|
| Scope | Everything since the UI prototype started: `salon-app/client`, `project-docs/` (decisions, milestones 1–2, WhatsApp plans, DB proof), the round-3 changes in `day-04/docs`, the Day 4 report |
| Method | Three independent, read-only AI reviewers (UI code; documents and honesty; DB proof, plans and security). None saw the assistant's own conclusions. The assistant then re-checked the key findings against the files (marked ✔ = confirmed by the assistant) |
| Checks run by reviewers | Prototype `check-prototype.mjs` 22/22; design `check_day04_design.py` 86/86 — the findings below are outside what those scripts test |
| Status | **Critical and major findings fixed on 2026-11-21** at the developer's request ("Fix critical + major"); minor list mostly open (see Fix record) |

**What held up:** the database proof output really shows T1–T4 and T6 (each refused insert fails for the right reason); booking-check order, back-to-back bookings, cross-branch stylist overlap, the late-cancel rule and the §30.8 numbers are right in the prototype; no real phone numbers, no secrets, no "revenue" anywhere; `.gitignore` keeps `.env` files out; the T5 test is honestly marked "output not saved".

## Critical

| # | Finding | Fix |
|---|---|---|
| K1 ✔ | **The Day 4 design tells Razeen nothing has been built, but a UI prototype exists.** Architecture line 6 "No feature code is written today", line 16 "Nothing here is built, installed or tested", report "no app code" — while `salon-app/client` (Milestone 1, clickable prototype with mock data) was built today, before his sign-off, which §12 promised. The assistant built it at the developer's request and did not update the Day 4 files | Disclose Milestone 1 in the founder summary, §12 and the report: what it is (mock data, no back end), that it was built before sign-off, and ask Razeen whether it stands. Correct lines 6 and 16 (PostgreSQL installed and DB proof run by the developer) |
| K2 ✔ | **Prototype: new booking ids collide with seed rows W01/W02**, so cancelling one booking can cancel another customer's. New ids are `W` + a counter starting at 01 (`store.jsx:64,79`), and West's seed rows are W01, W02. Example: a WhatsApp booking becomes "W02"; cancelling it also cancels Asha's seeded W02 | Give new rows ids that can never clash (e.g. `NEW-1`, `NEW-2`), and change by id only after checking it is unique; add a check |

## Major

**Prototype (UI)**

| # | Finding | Fix |
|---|---|---|
| U1 ✔ | "Completed" unlocks at the **start**; PRD §8 / BR-058: only at or after the **end** (`rules.js:159`, message line 23, panel hint) | Use end time; update the message and hint |
| U2 ✔ | **Customers can cancel on WhatsApp** in the simulator; PRD OQ-9 default and W-31: "please contact the branch", no change from the chat | Replace "Cancel a booking" with the PRD's "Change or cancel → please call {branch}" reply |
| U3 | **Simulator message log is shared across sign-ins and salons**: not cleared on sign-out, not filtered by salon; X-Owner can see Demo Salon's chats (C1 / D3) | Keep the log per salon; filter by the signed-in salon; clear chat state on sign-out |
| U4 ✔ | **WhatsApp slot suggestions ignore PRD §9.5 rules 1–3** (back-to-back slots per stylist, "preferred branch is full = no slot within 2 h", ordering) | Implement §9.5 rules 1–3 in the prototype's slot search, or label the prototype list "simplified" |

**Documents**

| # | Finding | Fix |
|---|---|---|
| D1 | Milestone 1 docs still say the simulator is **owner only** and C1 is "not approved"; C1 = owner + branch managers (developer's choice) | Update milestone-01-ui-prototype docs; close issue I3 |
| D2 | Milestone 1 status says "not yet run by the developer", but the developer's 18/18 run is recorded | Update the status |
| D3 | "22 checks (AI run: 22/22)" has **no saved output**; `test.md` and README still say 18 | Save the 22/22 output as evidence; update test.md and README |
| D4 | Milestone 2 tests ignore the **5 branches** (S-1): T13 expects O1 to get 3 branches; T7 lists no East/West rows | Update T7 and T13 |
| D5 | WhatsApp milestone number conflicts: the WhatsApp and Meta notes say Milestone 3 (and AiSensy); milestone-02-database-signin-access says Milestone 6 (Meta) | Align to Milestone 6, Meta |
| D6 ✔ | ERD has no column for Meta's `phone_number_id`, which the design uses to find the salon; `orgs.whatsapp_number` still says "for the simulated door" | Add `orgs.meta_phone_number_id` (unique); fix the comment |
| D7 | Report row "planted mistakes … all caught" points only to the AI's own statement, no saved output | Save the run output, or label it "AI-reported, output not saved" |
| D8 | Milestone-02 G3/G4 notes ("service running", "repository created") don't say clearly who did what, and no output is saved | Name the actor (AI check / AI ran `git init`); save the outputs or mark "reported" |

**Security and plans**

| # | Finding | Fix |
|---|---|---|
| S1 | **Webhook signature needs the raw request body**; a global JSON parser destroys it, so real messages would fail (or someone "fixes" it unsafely). Also: constant-time compare, `hub.mode = subscribe`, challenge as plain text | State these in architecture §9 and API §2.7 |
| S2 | **No duplicate protection for webhook messages**: Meta retries the same message id, and a captured call can be replayed, so a booking step could run twice | Store each Meta message id once (`UNIQUE`) and skip repeats; finish work before answering (Vercel may stop work after the reply) |
| S3 | **"Team numbers only" relies only on Meta's test-number limit**; with a real number the bot answers anyone. Team members' real numbers would also become `customers` rows, against "fictional data only" | Server-side allowlist of sender numbers; record that consenting team numbers are stored and how they are removed |
| S4 | **A branch manager can switch off a stylist who also works at another branch** (`active` is salon-wide), signing them out everywhere and pushing the other branch's bookings to Needs action | BM may only remove their own branch; `active` only if the person works at the BM's branch alone |
| S5 | **`PUT /api/staff/:id` doesn't limit the new role**: a BM could promote someone to branch manager or owner | New role must be receptionist or stylist; tests for this |
| S6 | Milestone 2 plan: the 403/404 tests need a single-branch endpoint that isn't in scope; key security tests are missing (session id changes at sign-in, missing `Origin` on sign-in, parallel wrong passwords, change-password rules, removed access works at once, unauthenticated → 401) | Add `GET /api/branches/:id`; add the missing tests to `test.md` |
| S7 | DB proof never tests buffers (`block_end_at`) or the CHECKs (end after start); an empty time range would overlap nothing | Add the CHECKs and a buffer test to `db-proof.sql` (run again by the developer) |

## Minor
- Prototype: one time not using the 12h/24h switch (BookingModal "free at"); cancel reason pre-selected instead of chosen (W8 says required); Needs action ignores deactivated stylists and edited hours (latent); customer-overlap check uses the buffer (PRD: stylist only; buffers are 0 today); README check count; A07/A08 cancel time 08:35 vs PRD 08:40; free-time clicking is mouse-only; search boxes lack labels; chat replies not announced to screen readers.
- Documents: wireframes W2/W3 still show 3 branches and "simulated WhatsApp door"; F10 summarised as 3 items where it has 5 (also DB-1, C1); Neon-version wording differs between F10 and §2; §10 still says "checks to run on Day 5" and "salon_dev" (proof ran on `salon_test`); decision statuses stale (D10-R superseded by D10-R2; R-1/S-1 "to fold in" — done; issue I8 closed); AiSensy questions still open in the WhatsApp plan; sources disagree on Meta's 5-recipient limit (search result vs Meta's page — not confirmed); one evidence file still has a double-encoded "—" ✔; round-3 evidence file has no "who ran it" header; report says "44/73" without "73-check version"; two broken table rows (`|` not escaped) in the round-1 and round-3 audit files ✔; Day 4 report time log and self-score still `[YOU]`.
- Security / plans: seed guard needs "dev/test/demo" in the database name — use an exact allowlist and name the Neon database `salon_demo`; a BM can change a branch's timezone (make it owner-only); BM absences blank the stylist's other branch too (note or limit); `POST /api/staff` 409 reveals an email used in another salon; `.gitignore` could add `coverage/`, `.vercel/`; never put secrets in `VITE_*` variables (they reach the browser); 24-hour WhatsApp window not tracked; no rate limit on bad-signature logging; never log raw message bodies.

## Recommended order
1. **K1 and K2** (honesty to Razeen; a real data bug).
2. U1–U4 and D1–D8 (prototype rules and stale or unproven documents).
3. S1–S7 (written into the design now, so Milestone 2 and the WhatsApp milestone are built right).
4. Minor list.

## Fix record (2026-11-21)

| # | What changed |
|---|---|
| K1 | Architecture header, founder summary ("Please read first — what already exists") and §12 (new item: keep / change / throw away the prototype) now disclose the UI prototype made before sign-off; the report says the promise was not fully kept |
| K2 | New ids are `NEW-WA-n`, `NEW-DK-n`, `NEW-CUS-n`, `NEW-CL-n` and skip any id already used, so they can never match a seed row |
| U1 | Completed only at or after the end time; message and panel hint updated |
| U2 | "Cancel a booking" replaced by "Change or cancel" → "please call or visit {branch}" (PRD OQ-9, W-31) |
| U3 | Each simulated message carries its salon; the page shows only the signed-in salon's messages |
| U4 | New `suggestSlots()`: back-to-back, max 2 per stylist and 5 in total, preferred branch first unless full (nothing within 2 hours), next day if nothing today. The desk pop-up's label no longer claims to be the same search |
| D1–D3 | Milestone-1 docs: simulator for owner + branch managers; status names who ran what; 31 checks, AI run saved (`milestone-01-ui-prototype/evidence-ai-check-31-2026-11-21.txt`); issues I3, I8 closed; README updated |
| D4 | Milestone-2 T7 includes the East/West seed rows; T13 expects 5 branches for O1 (and a stylist row) |
| D5 | WhatsApp plan and Meta setup now say Milestone 6, Meta (not AiSensy); old AiSensy questions struck through |
| D6 | ERD `orgs.meta_phone_number_id` (unique); `whatsapp_number` comment fixed |
| D7 | Report row: "AI-reported: all caught — output not saved" |
| D8 | G3/G4 name the AI assistant as the one who ran the checks / `git init`; output saved (`milestone-02-database-signin-access/evidence-git-and-service-ai-2026-11-21.txt`, email left out) |
| S1 | API §2.7 and architecture §9: raw body before JSON parsing, HMAC-SHA256, `sha256=` prefix, length check, `timingSafeEqual`; verify step needs `hub.mode = subscribe`, plain-text challenge |
| S2 | New ERD table `whatsapp_inbound` (`UNIQUE (org_id, wamid)`), `ON CONFLICT DO NOTHING` before handling; answer after handling; status updates ignored |
| S3 | Server-side `WHATSAPP_ALLOWED_SENDERS`; Meta `from` turned into E.164; consenting team numbers stored in the demo database only and removed by re-seeding; raw bodies never logged; no secrets in `VITE_*` |
| S4/S5 | A branch manager may change role (to receptionist or stylist only) or switch someone off only if that person works at the BM's branch alone; for shared staff only their own branch can be removed; branch timezone owner-only; 6 new contract tests |
| S6 | Milestone 2 scope adds `GET /api/branches/:id`; tests T19–T24 added (session id changes, Origin on sign-in, parallel wrong passwords, change-password rules, removed access at once, 401/404) |
| S7 | `db-proof.sql` now has the CHECK rules and tests T7 (ends before it starts), T8 (15-minute buffer: stylist blocked, customer not) and T9 (other salon's customer). **Run by the developer on 2026-11-21: all as expected** (`project-docs/milestone-02-database-signin-access/evidence-db-proof-extended-2026-11-21.txt`) |

**Also fixed (minor):** one time display now follows the 12h/24h switch; decision statuses (D10-R superseded, R-1/S-1/DB-1 written into the design).

**Checks (run by the AI assistant):** prototype 31/31 (`project-docs/milestone-01-ui-prototype/evidence-ai-check-31-2026-11-21.txt`), design 92/92 (`day-04/docs/evidence/ai-check-run-audit4-2026-11-21.txt`), diagrams all drawn (`day-04/docs/evidence/mermaid-render-round3-2026-11-20.md`, re-render section). Browser check by the AI: WhatsApp menu shows "Change or cancel" with the branch reply; Midtown with nothing in 2 hours lists South first.

**Not done:** most of the minor list (wireframes W2/W3 still show 3 branches; cancel reason pre-selected; accessibility items; seed guard allowlist; others); the developer has not re-run either check script; nothing committed to git.
