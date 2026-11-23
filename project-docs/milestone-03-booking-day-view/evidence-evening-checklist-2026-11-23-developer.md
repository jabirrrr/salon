# Evening demo checklist: developer's results (2026-11-23)

**Who:** Mohamed Jabir (developer), on the real app (screens on port 5173, server on port 3000, Neon database `salon_dev`), demo clock Sun 29 Nov 2026, 18:00 IST.
**How this was recorded:** the developer told the AI assistant in chat which sections passed. **The developer did not write an *Actual* text for each row, so only the overall result is recorded, as developer-reported.** No screenshots or output were saved for these steps. Checklist: `salon-app/tests/manual/evening-demo-checklist.md`.

| Section | Rows | Result | How reported |
|---|---|---|---|
| 0. Set-up | 0.1 to 0.4 | Done (servers and database ran) | Developer ran the commands; the server and screens worked |
| 1. Sign in per role | 1.1 to 1.8 | **All passed** | Developer: "section 1 done, all passed" |
| 5. Weekly summary on the fresh seed | 5.1a to 5.3 | **All passed** | Developer: "section 5 done, all passed". A screenshot of the Central, East and North cards was also shown in chat, matching the expected numbers (not saved as a file) |
| 2. Booking on the day view | 2.1 to 2.5 | **All passed** (2.1 booking saved and survives refresh; 2.2 clash refused; 2.3 closed day refused; 2.4 free-slot list shows no other customer's name or phone; 2.5 past time refused) | Developer: "2.1 to 2.5 all passed" |
| 2. | 2.6 (optional timed walk-in) | **SKIPPED** by the developer | Developer: "skip 2.6" |
| 3, 4, 6, 7, 8, 10 | all | **NOT DONE yet** | |
| 9. Finish | 9.2 (paste `npm test` output) | Done earlier: developer's own run of 93 tests, `project-docs/evidence-merged-main-npm-test-developer-run-2026-11-23-93.txt` | A newer run (111 tests, with WhatsApp) is still to do |

## Notes from the day that touch this checklist
- Bugs found by the developer while doing the checklist (all fixed afterwards, see `project-docs/changelog.md` CH-017 and CH-018): the Stylists page crashed for the receptionist; the account menu was drawn under the day view; a customer added at the desk vanished after a refresh; one booking failed with "Can't reach the server" because the dev server restarted at that moment (nothing was saved).
- These bugs passed all automated tests, which is why the manual checklist is kept.
- The checklist says "nothing here has been run" at the top because the QA session wrote it before the run. This file is the record of the developer's run.
