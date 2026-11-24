# Day 5 report: Implementation (server, database, screens)

> **DRAFT written by the AI assistant.** Mohamed: edit this in your own words. Fill in every `[YOU]` part yourself; delete anything you can't explain. Don't tick a box unless you saw the result yourself.

| Field | Value |
|---|---|
| Date | 2026-11-23 (Monday) |
| Developer | Mohamed Jabir |
| Phase | Implementation. Razeen asked for the MVP to be finished the same evening, so Days 5 to 8 of the PRD plan were done in one day, in reduced scope |

## 1. Goal vs actual

| Deliverable | Actual |
|---|---|
| `src/` or `app/` with a working scaffold | **Done.** `salon-app/src` is the server (24 files, about 1,830 lines) and `salon-app/client/src` the screens (27 files, about 3,370 lines). The screens now read and write through the server; the AI assistant's browser check showed a booking made on screen appear in the database (output not saved). Runs on my laptop; **not deployed online** |
| Database migrations and seed script | **Done.** Four migrations (`001_core.sql`, `002_customer_created_branch.sql`, `003_staff_breaks.sql`, `004_whatsapp.sql`) and `src/db/seed.js`, applied to a Neon cloud database. The seed loads the PRD sample salon plus East and West (28 appointments) with fictional data only |
| `docs/engineering/day-05-implementation.md` | **Done** (draft): `day-05/docs/engineering/day-05-implementation.md` |
| Daily report `docs/daily-reports/day-05.md` | This file |

What was built on top of the scaffold today (details in the implementation document):
- **Sign-in and access:** each role (owner, branch manager, receptionist, stylist) sees only its own branches; another salon sees nothing (deny by default).
- **Booking rules on the server** in the PRD order, with the database as the last line of defence against double booking (tested with 10 parallel requests: exactly one wins).
- **Cancel, no-show, complete, move**, history, Needs action, customers (one per phone), closures and absences, weekly summary (equals the PRD numbers), free-slot search, style notes, stylist phone page.
- **Added at my request:** stylists can complete their own booking once it has started (STY-1) and report breaks, with 90 minutes a day flagged (BRK-1). Neither is in the PRD.
- **WhatsApp door** on Meta's free test number (webhook with signature check, chat script, booking through the same rules; answers only an allow-list of named test phones). Built, merged and tested offline; **not yet tried with real Meta**.
- **Security:** two AI reviews. Round 1 found 4 problems (2 Medium, 2 Low), all fixed. Round 2 on the new stylist features found no High or Medium.

## 2. Evidence and testing

| What | Done by | Result | Evidence |
|---|---|---|---|
| `npm test` (37 tests: database rules, sign-in, booking) on Neon | Me | 37/37 | `project-docs/milestone-02-database-signin-access/evidence-neon-npm-test-developer-run-2026-11-23.txt` |
| `npm test` after the security fixes (68 tests) | Me | 68/68 | `project-docs/evidence-merged-main-npm-test-developer-run-2026-11-23.txt` |
| `npm test`, everything merged (93 tests, 6 files) | Me | **93/93, 0 fail, 0 todo** | `project-docs/evidence-merged-main-npm-test-developer-run-2026-11-23-93.txt` (copies in `day-05/docs/evidence/`) |
| The same suite at earlier stages (37, 68, 81 tests) | AI assistant | all pass | `project-docs/evidence-merged-main-npm-test-ai-run-*.txt` |
| `npm test` after the WhatsApp merge (111 tests, 7 files) | AI assistant | **111/111** | `project-docs/evidence-merged-main-npm-test-ai-run-2026-11-23-after-whatsapp-111.txt` (my own run of the later code is the next row) |
| `npm test` on final main (121 tests, 8 files, includes WhatsApp, photos and the sign-in race test AUTH-16), 2026-11-24 | Me | **121/121, 0 fail, 0 todo** | `project-docs/evidence-merged-main-npm-test-developer-run-2026-11-24-121.txt` (summary lines only) |
| Screen checks (40) and build | AI assistant | 40/40, build passes | AI run, output not saved |
| Browser checks as each role (booking reaches the database, customer lookup, break saved and removed, Complete button, Customers, Stylists, account menu) | AI assistant | worked as expected | AI-reported, **output not saved** (one HTTP check is saved: `evidence-neon-e2e-ai-run.txt`) |
| Manual evening checklist: section 1 (sign in as each role), section 5 (weekly summary equals the PRD) and section 2 steps 2.1 to 2.5 (booking, clash, closed day, free-slot list, past time) | Me | all passed; 2.6 (timed walk-in) skipped | `project-docs/milestone-03-booking-day-view/evidence-evening-checklist-2026-11-23-developer.md` (my overall results only, no per-row text and no screenshots) |
| Manual checklist sections 3, 4, 6, 7, 8 and 10 | Me | **not done yet** | `salon-app/tests/manual/evening-demo-checklist.md` |
| Razeen's replies on WhatsApp ("Work", then "Hmm" to my "All of em approved ah?") | Screenshots | I read "Hmm" as yes; he did not write "approved" | `project-docs/evidence-razeen-whatsapp-reply-*.png` |

The automated tests test the server, not the screens. Two screen crashes today (the Stylists page for a receptionist, and the account menu drawn under the day view) passed all 93 tests, which is why the manual checklist still matters.

## 3. Key decisions today

| ID | Decision | Who |
|---|---|---|
| G-1, SCH-1 | Build now, before the formal sign-off, because Razeen asked for the MVP the same evening. Scope: PRD Tiers A and B, weekly summary, desk slot search. Cut for now: online deploy, Should items | Me (G-1 reported from Razeen) |
| WOW-1 | I build, the AI runs checkpoints, I paste my own runs so claims have output | Me |
| DB-2 | Neon (cloud PostgreSQL) for building and tests; one test database per session | Me |
| DATA-1 | Move sample booking N01 from 11:00 to 12:00 (the PRD data put a customer in two chairs) | AI proposed, I approved |
| R-1a | A branch manager may record an absence for a shared stylist, with a warning | Me |
| STY-1 | A stylist may complete their own started booking; cancel, no-show and move stay with the desk | Me, Razeen to confirm |
| BRK-1 | Stylist breaks as a time block picked in advance; 90 minutes a day is a flag, not a block; no new bookings during a break | Me, Razeen to confirm |
| WA-1 | WhatsApp through Meta's free test number; AiSensy and Wati dropped | Me |
| A-ICONS, A-NAME, C-PHONE | Keep lucide icons; keep the name "Salon Desk" for now; fake branch numbers +91 90000 00101 to 106 | Me |

All are in `project-docs/decisions.md`; the approvals Razeen still has to give are in the approvals sheet (21 rows).

## 4. Problems found and fixed

- **Sample data clash (DATA-1):** the database refused to load the PRD sample data because Asha was booked at two branches at 11:00. Fixed by moving one booking.
- **Customer vanished after refresh:** a customer added at the desk was saved but disappeared from the screen, because the privacy rule only sent customers with a booking. Fixed with a "created at branch" mark (migration 002), a server change and a screen change; all 69 tests passed at that point.
- **Stylists page crash for receptionists:** the screen looked up a branch the user is not allowed to see. Fixed; the same fault was fixed on the Setup page.
- **Account menu** was drawn under the day view and never closed. Fixed.
- **Dev server restarted mid-request** ("Can't reach the server"): it was watching installed packages. It now watches only `src/`.
- **Security round 1:** every desk user received every customer's phone number (Medium), stylists could read booking history (Medium), absence reasons went to everyone (Low), lock-out started one try late (Low). All fixed and tested.
- **My own recording mistake:** I first noted Razeen's WhatsApp reply as "approved" before seeing it. The screenshots show "Work" and "Hmm". The records now say what he wrote and that I read "Hmm" as yes.

## 5. Not done and open items

1. **WhatsApp:** built and merged, tested offline only (111/111 in an AI run; I have not re-run it). I still need to do the Meta console steps and the one-hour test (can a phone that is not on Meta's list message the test number?). Real messages go only to named test people, and Razeen's list is still needed.
2. **Online deployment** (Vercel plus Neon) is not done; Vercel's and Neon's free-plan terms are not read (RK-11, RK-12).
3. **Manual checklist** sections 3, 4, 6, 7, 8 and 10 (sections 1, 2 and 5 are done).
4. **Razeen:** a clear written "approved" for the sheet; keep, change or drop the early prototype; the consent and privacy wording; his list of named test phones; he must also fix the sample-data row in the PRD.
5. **Open Low security findings:** F5, F8 to F16 (for example a break can be set years ahead) and F17 (the 90-minute limit is only a flag). See `project-docs/security-review.md`.
6. No automated test for `AUTH-9` and `AUTH-13` (forced and changed passwords): those features are not built.
7. Sign-in takes 6 to 8 seconds because the password check goes to the cloud database.

## 6. How the work was organised

The main session acted as coordinator. Five sessions worked in parallel in their own git branches and test databases: Backend, Frontend, Security, QA and docs, and WhatsApp. I reviewed each branch's diff for file ownership and secrets, merged it, and re-ran the checks. The repository has 73 commits. The protocol documents are in `project-docs/` (implementation roadmap, decisions, changelog CH-001 to CH-018, risk register, requirements traceability, six milestone folders).

## 7. Next day (Day 6)

- Finish the manual checklist (sections 3, 4, 6, 7, 8 and 10).
- Do the Meta console steps with the free tunnel; run the one-hour test.
- Send Razeen the approvals sheet and chase the open items in section 5.
- Decide whether to put the server online (only after Razeen accepts the hosting terms).
- Stabilise: fix whatever the checklist finds; plan Milestone 7.

## 8. Time log and self-score

| Activity | Time |
|---|---|
| Research on the free WhatsApp API; backend and frontend API connections; testing the frontend and the servers for the database in Neon (my own description of where most of the time went; I did not split it by activity) | **7.25 hours in total** |

Self-score: **8 /10** (my own score) — why (my words, 2026-11-23, spelling tidied): "I did the full-stack work; finding the free WhatsApp API cost me more time."

## 9. What I learned

- (My words, 2026-11-23, spelling tidied.) "We need the actual Meta API to connect WhatsApp Business, and there are no free providers for the integration."
  - *Note by the AI assistant:* this matches what we found. AiSensy's free plan can only send messages and Wati's trial keeps webhooks (receiving messages) for paid plans. The free route that works is Meta's own free test number, which is limited to a few approved phones.
- (My words.) "In salon management I added the break time report, so a stylist can report a break before he takes it, so bookings won't be affected."
  - *Note by the AI assistant:* what the code does is: new bookings are refused while a stylist is on a break, and bookings that were already inside the break time are not changed but show in Needs action, so the desk can move them.
- `[YOU]` — optional third one, for example: why can a stylist complete only their own booking, or why did the new customer "disappear" after a refresh?
