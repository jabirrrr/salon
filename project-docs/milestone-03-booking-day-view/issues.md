# Milestone 3 — Open issues and questions

| # | Item | Who | Status |
|---|---|---|---|
| Q-1 | **Nothing has been run.** The server code and tests were drafted before any database run; every result is NOT RUN | Coordinator, then developer | Open |
| Q-2 | G1 (Razeen's sign-off of the Day 4 design) is replaced by G-1 "build now" — reported by the developer, **written evidence pending** | Developer | Open |
| Q-3 | AC-02 in the PRD is 10 parallel requests × **50 runs**; `03-booking.test.js` does one run of 10 | Backend (loop it) or developer (accept the gap) | Open |
| Q-4 | CH-010: `/api/bootstrap` returns all data the user may see in one call. Fine for the demo seed; for a real salon it grows with every booking. Per-screen endpoints (Day 4 API contracts) stay the plan after the MVP | Developer + Razeen | Open (accepted for today) |
| Q-5 | Walk-in "now" (US-08) and the 60-second timed walk-in (NFR-07) have no automated test | Developer (time it in the evening checklist, optional) | Open |
| Q-6 | Branch setup (US-01) and shifts (US-03) screens are read-only today (SCH-1 cuts editing screens); their API tests are not written | Developer + Razeen | Deferred |
