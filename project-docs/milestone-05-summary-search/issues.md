# Milestone 5 — Open issues and questions

| # | Item | Who | Status |
|---|---|---|---|
| Q-1 | **Nothing has been run.** All results NOT RUN | Coordinator, then developer | Open |
| Q-2 | **Desk slot search has no server endpoint and no test.** The list is worked out in the browser from the user's own branches' data (`findSlots`). The PRD design (§9.5) puts the search on the server, shared with WhatsApp, with slot tokens. Booking still goes through the server rules, so no wrong booking can be saved | Backend (endpoint + test) or developer (accept for today) | Open |
| Q-3 | AC-07 test numbers depend on test order (A16 completed by an earlier test) — see `test.md` note | Backend | Noted |
| Q-4 | East/West summary rows (S-1) are not in PRD §30.8; the expected values in M5-M1 are hand-counted by the QA session from `client/src/data/seed.js` and need the developer's check | Developer | Open |
| Q-5 | Should the stylist phone page show the **branch** phone number (C-PHONE)? The "no phone numbers" rule (PRD §13) is about customers | Developer | Open |
| Q-6 | Style note editing (`PUT /api/customers/:id/note`) exists but is outside today's scope (descoping item 4) and untested | Developer | Deferred |
