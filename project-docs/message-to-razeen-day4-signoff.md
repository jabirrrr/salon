# Message to Razeen: Day 4 design sign-off (DRAFT — not sent)

*Drafted by the AI assistant on 2026-11-21. Mohamed: read it, change anything into your own words, and send it yourself. Nothing has been sent.*

---

**Subject:** Day 4 design ready for your sign-off (plus one thing I need to tell you)

Hi Razeen,

The Day 4 design for the salon app is ready for your review. Before you start, one thing I should have checked with you first:

**A clickable UI prototype already exists.** On 20 Nov I asked the AI assistant to build the screens so I could see the design working. It uses fake data in the browser only — no database, no server, nothing saved or sent. Our architecture says no code before your sign-off, so this went ahead too early. Please tell me whether to keep it as a design preview, change it, or throw it away (it's the last item in the sign-off list).

**What I need from you** — the sign-off list in `salon-architecture.md` §12:
1. Wireframes, stack, sign-in, table design, booking rules and API (§12 items 1–6).
2. PRD corrections F1–F10 — approve or drop each one. F10 has my own decisions since our last talk:
   - **Branch managers** run their own branch fully (hours, closures, their staff). Services, prices and salon settings stay with the owner.
   - **5 demo branches** (East and West added).
   - **Real WhatsApp** through Meta's free test number, sending only to team members' numbers. (You asked for the WhatsApp API; AiSensy's free plan can't receive messages, so I chose Meta's free option. I've set up the Meta test app and received one test message on my own phone. Nothing is connected to our app yet.)
   - The WhatsApp **simulator** is for the owner and branch managers.
   - My laptop runs **PostgreSQL 19** instead of 17.
3. Please confirm whether you approved D8–D15 and the open-question defaults (I noted your approval on 20 Nov, but I don't have it in writing).
4. The prototype: keep / change / throw away.

**Evidence that the core rules work** (I ran these myself on my laptop):
- The database itself refuses a double booking for a stylist, a customer in two chairs at once, bookings during a stylist's clean-up time, and any link between two salons' data. Cancelling frees the time. (`day-04/docs/evidence/db-proof-extended-2026-11-21.txt`)
- When two people book the same stylist at the same second, the second one waits and is then refused. (I watched it happen; the output wasn't saved.)

The AI assistant also ran its own checks on the documents and the prototype; those results are in the evidence folder and are marked as AI runs.

**Files to read:**
- `day-04/docs/architecture/salon-architecture.md` — start with the one-page founder summary; §12 is the sign-off list
- `day-04/docs/design/salon-wireframes.md`
- `day-04/docs/architecture/salon-api-contracts.md` and `salon-erd.mmd`
- `day-04/docs/daily-reports/day-04.md`

Once you sign, I'll start Milestone 2: the database, sign-in and branch access.

Thanks,
Mohamed

---

**Short version (for WhatsApp / chat):**

> Hi Razeen, the Day 4 design is ready for your sign-off (architecture §12). Two things to flag: (1) I had the AI build a clickable prototype with fake data before your sign-off — please tell me keep / change / drop; (2) my own decisions since we spoke are listed as F10 (branch managers run their own branch, 5 demo branches, WhatsApp via Meta's free test number to team numbers only, PostgreSQL 19). I've tested the database rules on my laptop — no double bookings, salons kept apart. Can you review and sign when you have time? Files: day-04/docs.
