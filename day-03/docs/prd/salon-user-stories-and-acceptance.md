# Salon MVP — User Stories and Acceptance Tests

| Field | Value |
|---|---|
| Phase | Day 3: PRD (first submission 2026-11-16; revised 2026-11-19 after the founder's send-back) |
| Author | Mohamed Jabir (with AI pair-programmer assistance) |
| Date | 2026-11-16 · revised 2026-11-19 |
| PRD | [salon-mvp-prd-v1.md](salon-mvp-prd-v1.md): document version 2.0, the revised PRD (rules §8–§12, permissions §6, WhatsApp door §9.4, suggestions §9.5, acceptance criteria AC-01 to AC-21) |
| Status | Draft for founder sign-off. US-01 to US-22 rest on D1–D7 (approved by Razeen on 2026-11-14). **US-23 to US-32 (added in the revision) rest on D10–D14, which are proposed, not approved**; if a decision is rejected, its stories are dropped or rewritten |

> All people, branches, customers, numbers and images are fictional (Day 2 workflows doc §1). WhatsApp is **simulated**: no real message is sent. No story has been tested yet — there is no app code. Each "Then" is written to become an automated test on Days 5–9.

## Seed used by every test

| Item | Value |
|---|---|
| Orgs | **Demo Salon Co.**; **Other Salon Ltd.** (isolation only) |
| Branches | North ("Northtown"), Central ("Midtown"), South ("Southside"); all `Asia/Kolkata` |
| Hours | North & Central Tue–Sun 10:00–20:00, closed Mon. South Mon–Sun 11:00–21:00 |
| Users | O1 (owner); BM-North [North]; BM-Central [Central]; R-Central [Central]; ST1 (Central); ST2 (North Tue–Thu, Central Fri–Sun, 10:00–19:00); ST3 (South); X-Owner (Other Salon Ltd.) |
| Services | Haircut 45 min · Hair colour 120 min · Bridal makeup 180 min; buffer 0 |
| Customers | C1 `+91-90000-00001`, C2 `+91-90000-00002`, C3 `+91-90000-00003` |
| Late window | 24 h |
| Clock | Tests set "now" explicitly; all times are IST unless written with `Z` |

**Revision additions (for US-23 to US-32):**

| Item | Value |
|---|---|
| Salon WhatsApp numbers | Demo Salon Co. `+91-90000-00090`; Other Salon Ltd. `+91-90000-00091` |
| Customer names | C1 "Asha", C2 "Ravi", C3 **"Karthik"** (C3 is a regular at Central; he has a style note from ST1) |
| New customer for tests | Number `+91-90000-00009` (not in either org at the start) |
| Other-org customer | X-C1 in Other Salon Ltd. with number `+91-90000-00001` (the same number as Demo's C1, to test isolation) |
| Branch addresses | Fictional, e.g. "1 Example Street, Northtown", with a placeholder map link per branch |
| WhatsApp services | Haircut and Hair colour bookable on WhatsApp; Bridal makeup **not** (`bookable_on_whatsapp = false`) |
| WhatsApp limits | Minimum notice 30 min (OQ-11); horizon 14 days (OQ-10) |
| Photo consent | C3 consent granted; C1 and C2 no consent |
| Images | Sample illustrations only (no photos of people), e.g. `sample-style-01.png` |
| Test day | **Thursday**, when ST2 works at North. Central is fully booked until 17:00 unless a test says otherwise |

## Story index

Type: **H** happy path · **E** edge case · **U** unauthorized (must be refused for access reasons) · **N** negative (must be refused for a business rule).

| ID | Story | Type | Pri | Tier | Scenarios / PRD criteria | Decisions |
|---|---|---|---|---|---|---|
| US-01 | Owner sets up branches and hours | H | Must | A | SC-01 | — |
| US-02 | Owner gives staff a role and branch list | H, E | Must | A | SC-02 | D1 |
| US-03 | Manager sets a stylist's shift | N | Must | A | SC-03 | — |
| US-04 | Receptionist books an appointment | H, E | Must | A | SC-04, SC-06 | D1 |
| US-05 | Bookings must fit hours, closures, shifts, absences | N | Must | A | SC-07, 08, 16, 18 | — |
| US-06 | No stylist overlap at any branch | N | Must | A | SC-09, SC-10 | — |
| US-07 | Two users book the same slot at once | E | Must | A | SC-11 | D8 |
| US-08 | Walk-in booked "now"; past start refused; timezone | E | Must | A | SC-24 | — |
| US-09 | Cancel with late flag, never delete | H, E | Must | B | SC-12, SC-12b | D4 |
| US-10 | Reschedule as one linked, all-or-nothing change | H, N | Must | A/B | SC-13, SC-19 | D2 |
| US-11 | No-show, complete and invalid transitions | E, N | Must | A/B | SC-14, SC-15 | — |
| US-12 | Closure added after bookings exist | E | Must | B | SC-17 | D5 |
| US-13 | Stylist calls in sick | E | Must | B | SC-18 | D5 |
| US-14 | Manager cannot reach another branch or org | U | Must | A | SC-20 | D3 |
| US-15 | Stylist cannot change bookings | U | Must | A | SC-21 | — |
| US-16 | Receptionist cannot change setup | U | Must | A | — | D1 |
| US-17 | One customer per phone | N | Must | B | SC-28 | D7 |
| US-18 | Style record follows the customer | H, U | Must | C | SC-29 | D7 |
| US-19 | Find the next free slot at any branch | H, E, U | Must | C | SC-26, 27, 30 | D6 |
| US-20 | Stylist sees own schedule across branches | H | Must | B | SC-05 | — |
| US-21 | Owner reads an honest weekly summary | H | Must | B | SC-23 | D2, D4 |
| US-22 | Branch day calendar | H | Must | A | SC-04 | — |
| US-23 | Customer messages the salon: regular greeted, new customer saved once | H, E | Must if D10 approved | D | AC-15, AC-16 | D7, D10 |
| US-24 | Customer books on WhatsApp with the same rules as the front desk | H, N | Must if D10 approved | D | AC-13, AC-20 | D10, D11 |
| US-25 | Full branch → other branches today → tomorrow | H, E, U | Must if D10 approved | D | AC-08, AC-17 | D6, D10 |
| US-26 | Front desk and WhatsApp book the same slot at the same moment | E | Must if D10 approved | D | AC-14 | D8, D11 |
| US-27 | A customer never sees another customer's data | U | Must if D10 approved | D | AC-15 | D3, D10 |
| US-28 | Stylist uses style notes and consented photos on the phone page | H, U | Must (notes) / Should (photos) | C (notes) / E (photos) | AC-19 | D7, D12, D14 |
| US-29 | One-tap rating and thank-you after a completed visit | H | Should | E | AC-18 | D13 |
| US-30 | No feedback for visits that didn't happen; one rating only | E, N | Should | E | AC-18 | D13 |
| US-31 | Ratings are seen only by the right people | U | Should | E | AC-21 | D13 |
| US-32 | Closures and absences reach the WhatsApp door too | E | Must if D10 approved | D | AC-06, AC-13 | D5, D10 |

**Counts:** 32 stories (US-01 to US-22 from the first submission; US-23 to US-32 added in the revision). Containing an **E** or **U** case: US-02, 04, 07, 08, 09, 11, 12, 13, 14, 15, 16, 18, 19, 23, 25, 26, 27, 28, 30, 31, 32 = **21** (9 unauthorized: US-14, 15, 16, 18, 19, 25, 27, 28, 31; 12 edge).

---

## Tier A — Safety core

### US-01 — Owner sets up branches and hours (H)
**As** an owner, **I want** to create my organization and branches with weekly hours, **so that** every booking rule knows when each branch is open.

- **AC-01.1** Given O1 has signed up, When O1 creates Demo Salon Co. with North, Central and South and their weekly hours, Then the org has exactly 1 owner, each branch has 7 weekly-hours rows (open/close or closed), and every row carries Demo Salon Co.'s `organization_id`.
- **AC-01.2** Given North is closed on Monday, When anyone asks North's hours for a Monday, Then the result is `closed`, not 00:00–00:00.

### US-02 — Owner gives staff a role and branch list (H, E)
**As** an owner, **I want** each staff member to have one role and a branch list, **so that** people only see the branches they work in.

- **AC-02.1** Given O1 invites BM-North with role branch manager and branches [North], When BM-North signs in and lists branches, Then exactly [North] is returned.
- **AC-02.2 (edge)** Given a user with role receptionist and an **empty** branch list, When they open any branch calendar, Then they get `403`, and listing branches returns an empty list (deny by default).

### US-03 — Manager sets a stylist's shift (N)
**As** a branch manager, **I want** to set stylists' weekly shifts at my branch, **so that** they can only be booked when they are there.

- **AC-03.1** Given Central opens 10:00, When BM-Central sets ST2's Friday Central shift to 09:00–19:00, Then `422 SHIFT_OUTSIDE_BRANCH_HOURS` and no shift is saved.
- **AC-03.2 (new rule)** Given ST2 has a Wednesday North shift 10:00–19:00, When O1 adds a Wednesday Central shift 15:00–19:00 for ST2, Then `409 SHIFT_OVERLAP` and no shift is saved.
- **AC-03.3** Given BM-North, When BM-North edits a shift at Central, Then `403`.
- **AC-03.4 (edge, revision)** Given ST2 has a booking at North on Thursday 17:00–17:45, When BM-North changes ST2's Thursday North shift to end at 17:00, Then the shift is saved with a warning naming that booking, the booking stays `booked`, and it appears under Needs action with the reason "outside the stylist's shift".

### US-04 — Receptionist books an appointment (H, E)
**As** a receptionist, **I want** to book a customer with a stylist at my branch, **so that** the slot is held for them.

- **AC-04.1** Given it is Tue 10:00 and ST1 is free Sat 11:00 at Central, When R-Central books C1 for a Haircut with ST1 at Sat 11:00, Then one appointment exists with status `booked`, 11:00–11:45, `created_by = R-Central`, `price_at_booking` = the Haircut price, and an `AppointmentEvent` (none → booked).
- **AC-04.2 (edge, back-to-back)** Given ST1 has 10:00–10:45 Sat, When R-Central books ST1 at 10:45, Then it succeeds (half-open intervals).

### US-05 — Bookings must fit hours, closures, shifts and absences (N)
**As** an owner, **I want** the system to refuse any booking the branch or stylist can't serve, **so that** no customer arrives to a closed door or a missing stylist.

- **AC-05.1** Given Central closes 20:00, When R-Central books Hair colour (120 min) with ST1 at 18:30 on a Saturday, Then `422 OUTSIDE_BRANCH_HOURS` and 0 rows saved.
- **AC-05.2** Given South closes at 21:00 and ST3 works there until 21:00, When O1 books Hair colour (120 min) with ST3 at South at 19:00 (ending exactly at 21:00), Then it succeeds (ending at closing is allowed). *(Corrected in the revision: the first version used Central, where no stylist works after 19:00.)*
- **AC-05.3** Given ST2 works North on Wednesdays, When R-Central books ST2 at Central on Wednesday 12:00, Then `422 STAFF_NOT_ON_SHIFT_AT_BRANCH`.
- **AC-05.4** Given a Central closure "Diwali" on Mon–Tue next week, When R-Central books any service at Central that Tuesday 12:00, Then `422 BRANCH_CLOSED` and the response includes "Diwali".
- **AC-05.5** Given ST1 is marked absent today, When R-Central books ST1 today 16:00, Then `422 STAFF_ABSENT`.

### US-06 — No stylist overlap at any branch (N)
**As** a stylist working two branches, **I want** never to be booked in two places at once, **so that** no customer waits for me.

- **AC-06.1** Given ST1 has 11:00–11:45 Sat at Central, When BM-Central books ST1 at 11:30, Then `409 STAFF_CONFLICT` with conflicting time 11:00–11:45, and the existing appointment is unchanged.
- **AC-06.2** Given ST2 has North Thu 15:00–17:00, When O1 books ST2 at Central Thu 16:00, Then the request is refused (`STAFF_NOT_ON_SHIFT_AT_BRANCH` by check order), **and** a direct test of the conflict check alone returns `STAFF_CONFLICT` — proving the overlap check looks across all branches.
- **AC-06.3** Given ST1's 11:00 booking was `cancelled`, When R-Central books ST1 at 11:00, Then it succeeds (cancelled doesn't block).

### US-07 — Two users book the same slot at once (E)
**As** an owner, **I want** the system — not luck — to stop two people booking the same stylist at the same time, **so that** double bookings never happen.

- **AC-07.1** Given ST1 is free Sat 14:00, When R-Central and BM-Central submit bookings for ST1 Sat 14:00 at the same moment, Then exactly one gets `201 booked` and the other gets `409 STAFF_CONFLICT`, and the database holds exactly 1 active appointment for ST1 at 14:00.
- **AC-07.2** Given the same setup, When 10 parallel requests are sent, repeated 50 times, Then every run has exactly 1 success, and `SELECT` of overlapping active pairs for ST1 returns 0 rows.
- **AC-07.3** Given app-level check 7 is disabled in a test build, When the parallel test runs, Then the result is still exactly 1 success (the database constraint, not app code, is the guarantee).

### US-08 — Walk-in booked "now"; past start refused; timezone (E)
**As** a receptionist, **I want** to book a walk-in for right now, **so that** they are on the calendar like everyone else.

- **AC-08.1** Given it is Sat 14:07 and ST1 is free until 15:00, When R-Central books C3 Haircut with ST1 at 14:07, Then status `booked`, 14:07–14:52.
- **AC-08.2** Given it is Sat 14:07, When R-Central books a start of 13:50, Then `422 START_IN_PAST`.
- **AC-08.3** Given a booking at Central Sat 10:00 IST, When it is saved, Then `start_at` is stored as Sat 04:30Z, and the branch day view for Saturday shows it at 10:00.

---

## Tier B — States and records

### US-09 — Cancel with late flag, never delete (H, E)
**As** a receptionist, **I want** to cancel and have the system decide if it was late, **so that** late-cancel numbers are fair and nobody types them in.

- **AC-09.1 (edge)** Given C3 has Wed 14:00 booked with ST1 at Central, When R-Central cancels at Wed 10:00 with reason `customer`, Then status `cancelled`, `cancelled_by = R-Central`, `is_late = true` (4 h < 24 h), and the row still exists.
- **AC-09.2** Given the same booking, When cancelled on the Sunday before (3 days ahead), Then `is_late = false`, and a new booking for ST1 Wed 14:00 succeeds. *(Revision: moved from Friday, when the seed has ST1 absent.)*
- **AC-09.3** Given a booking cancelled with reason `salon_initiated` 1 h before start, Then `is_late = false`.
- **AC-09.4** Given a booking started at 15:00, When R-Central cancels at 15:05, Then `422 CANCEL_AFTER_START` and it stays `booked`.

### US-10 — Reschedule as one linked, all-or-nothing change (H, N)
**As** a receptionist, **I want** to move an appointment in one action, **so that** it isn't counted as a cancellation and the history stays linked.

- **AC-10.1** Given C1 has Sat 11:00 with ST1 and Sun 12:00 is free, When R-Central reschedules to Sun 12:00, Then old: `rescheduled`, `rescheduled_to_id` = new id; new: `booked`, `rescheduled_from_id` = old id; the week's cancellation count does not change.
- **AC-10.2 (negative)** Given ST1 already has Sun 12:00 taken, When R-Central reschedules C1 there, Then `409 STAFF_CONFLICT`, the original is still `booked` at Sat 11:00, and no new row exists.
- **AC-10.3 (edge)** Given C1 has Sat 11:00–11:45 with ST1, When rescheduled to Sat 11:15 with ST1, Then it succeeds (the old row stops blocking inside the same transaction).

### US-11 — No-show, complete and invalid transitions (E, N)
**As** a branch manager, **I want** outcomes recorded only when they can be true, **so that** no-show numbers can be trusted.

- **AC-11.1** Given C2's appointment starts 15:00, When BM-Central marks `no_show` at 14:50, Then `422 TOO_EARLY_FOR_NO_SHOW` and status stays `booked`.
- **AC-11.2** Given the same, When marked at 15:20, Then status `no_show`, `marked_by = BM-Central`, `marked_at = 15:20`.
- **AC-11.3** Given a Haircut 11:00–11:45, When marked `completed` at 11:30, Then `422 TOO_EARLY_TO_COMPLETE`; at 11:45 it succeeds.
- **AC-11.4** Given an appointment already `cancelled`, When anyone cancels it again or reschedules a `completed` one, Then `409 INVALID_STATE_TRANSITION`.
- **AC-11.5 (concurrency)** Given a `booked` appointment, When one user cancels and another marks no-show at the same moment, Then exactly one change applies; the other gets `INVALID_STATE_TRANSITION`.

### US-12 — Closure added after bookings exist (E)
**As** an owner, **I want** to add a holiday without silently cancelling customers, **so that** someone contacts them first.

- **AC-12.1** Given 2 bookings at Central next Tuesday, When O1 adds closure "Diwali" for Mon–Tue, Then the closure is saved, both bookings stay `booked` with unchanged rows, and both appear in Central's "Needs action" list with reason "Branch closed: Diwali".
- **AC-12.2** Given one of them is rescheduled to Wednesday, Then the "Needs action" list shows 1 item.

### US-13 — Stylist calls in sick (E)
**As** a branch manager, **I want** to mark a stylist absent and see their bookings, **so that** I can move or cancel them on the salon's account.

- **AC-13.1** Given it is Friday and ST1 has 3 bookings at Central today, When BM-Central marks ST1 absent for today at 08:30, Then the absence saves, the 3 bookings stay `booked`, and all 3 appear in "Needs action".
- **AC-13.2** When BM-Central reassigns one to ST2 (same time, ST2 on shift at Central Fri), Then the old row is `rescheduled` with `reschedule_reason = salon_initiated` and the new row is `booked` for ST2.
- **AC-13.3** When BM-Central cancels the other two with reason `salon_initiated`, Then `is_late = false` and they count under "salon-initiated" in the summary, not under customer late cancels.

### US-14 — Manager cannot reach another branch or org (U)
**As** an owner, **I want** each manager limited to their branches and my data hidden from other salons, **so that** customer data doesn't leak.

- **AC-14.1** Given BM-North, When BM-North requests the Central day calendar, Then `403`, the body has no appointment data, and an `AccessDeniedLog` row is written.
- **AC-14.2** Given an appointment id from Other Salon Ltd., When BM-North requests it, Then `404` (same body as a non-existent id), and a log row is written.
- **AC-14.3** Given BM-North, When BM-North changes `organization_id` in a request body to Other Salon Ltd.'s id, Then the value is ignored; the session's org is used.

### US-15 — Stylist cannot change bookings (U)
**As** an owner, **I want** stylists read-only in the MVP, **so that** calendars change only at the desk.

- **AC-15.1** Given ST3, When ST3 tries to cancel or edit ST1's appointment, Then `403` and the appointment is unchanged.
- **AC-15.2** Given ST3, When ST3 opens ST1's schedule or any branch calendar, Then `403`.

### US-16 — Receptionist cannot change setup (U)
**As** an owner, **I want** front desk staff to book but not change staffing or hours, **so that** access is no wider than the job.

- **AC-16.1** Given R-Central, When R-Central edits Central's hours, adds a closure, edits ST1's shift or marks ST1 absent, Then each returns `403` and nothing changes.
- **AC-16.2** Given R-Central, When R-Central opens the weekly summary, Then `403`.

### US-17 — One customer per phone (N)
**As** a receptionist, **I want** the system to stop me creating a duplicate customer, **so that** history and style notes stay in one place.

- **AC-17.1** Given C1 exists with `+91-90000-00001` (created at North), When R-Central creates "C1 S." with `+91 90000 00001`, Then `409 DUPLICATE_PHONE`, the response includes C1's id, and Demo Salon Co. still has exactly one customer with that phone.
- **AC-17.2** Given the same phone, When X-Owner creates a customer in Other Salon Ltd., Then it succeeds.
- **AC-17.3** Given phone `9000000001` (10 digits, no prefix), When searched, Then it finds C1 (normalised to `+919000000001`).

### US-20 — Stylist sees own schedule across branches (H)
**As** a stylist who works two branches, **I want** one schedule with the branch on each appointment, **so that** I go to the right place.

- **AC-20.1** Given ST2 has bookings at North (Wed) and Central (Sat), When ST2 opens "My schedule" for the week, Then both appear, each labelled with its branch, and no other stylist's appointments appear.
- **AC-20.2** Then no customer phone number appears anywhere in the response.

### US-21 — Owner reads an honest weekly summary (H)
**As** an owner, **I want** each branch's week as separate honest counts, **so that** I can tell lost customers from moved ones and never mistake bookings for money.

- **AC-21.1** Given the seeded week has, at Central, 6 completed, 2 cancelled late, 1 cancelled not late, 2 salon-initiated, 1 no-show, 3 rescheduled and 1 still booked, When O1 opens the summary, Then each count matches exactly.
- **AC-21.2** Then no label or field contains the word "revenue"; *(Should)* the value line reads "Booked value (not collected)" with the note that it is not money received.
- **AC-21.3** Given BM-North (OQ-4 default), When BM-North opens the summary, Then only North is shown.

### US-22 — Branch day calendar (H)
**As** a receptionist, **I want** today's branch calendar by stylist, **so that** I can see who is free at a glance.

- **AC-22.1** Given Saturday at Central with ST1 and ST2 on shift, When R-Central opens the Central day view, Then there is one column each for ST1 and ST2, times in IST, off-shift time greyed, and only active appointments shown by default.
- **AC-22.2** Given Monday at Central (closed), When opened, Then the view says "Closed" and offers no bookable time.

---

## Tier C — Headline features

### US-18 — Style record follows the customer (H, U)
**As** a stylist at another branch, **I want** to see a regular's usual style, **so that** I can repeat it without phoning their usual stylist.

- **AC-18.1** Given ST1 saves C1's style record "Clipper 2 on sides, 0 at the bottom", When C1 is booked next week with ST2 at North and ST2 opens that appointment, Then ST2 sees that exact text.
- **AC-18.2 (unauthorized)** Given ST3 (South) has no appointment with C1, When ST3 requests C1's style record, Then `403`.
- **AC-18.3** Given R-Central, When R-Central tries to edit C1's style record, Then `403` (view allowed).

### US-19 — Find the next free slot at any branch (H, E, U)
**As** a receptionist, **I want** to search every branch for the next free slot by service and area, **so that** a walk-in at a full branch isn't lost.

- **AC-19.1** Given Thu 14:07, Central fully booked until 17:00, and ST2 free at North 14:30 (ST2 works at North Tue–Thu), When R-Central searches Haircut + "Northtown", Then North results are listed first, each result passed all §9.2 checks, and R-Central can book ST2 at North 14:30 → `booked`, `created_by = R-Central`.
- **AC-19.2 (edge)** Given the area "  MIDTOWN ", Then Central is listed first; given "Tambaram" (no branch serves it), Then free slots from all branches are returned, not an error.
- **AC-19.3 (unauthorized/privacy)** Given any search, Then each result contains only branch, stylist label, start, end, address, map link and slot token keys — no customer name, phone or price keys. *(Aligned with AC-25.5 and PRD §9.5 in the revision.)*
- **AC-19.4 (unauthorized)** Given the booking from AC-19.1, When R-Central opens North's calendar, Then `403`; when R-Central opens that booking, Then it is shown as busy only.

---

## Tier C (revision) — The WhatsApp door

### US-23 — Customer messages the salon; regular greeted, new customer saved once (H, E)
**As** a customer, **I want** the salon's chat to know me by my number, **so that** I don't have to register or repeat my details.

- **AC-23.1** Given C3 ("Karthik", `+91-90000-00003`) exists in Demo Salon Co., When a message arrives from that number to `+91-90000-00090`, Then the reply greets him by name ("Hi Karthik"), no customer record is created, and a `greeting` message is logged.
- **AC-23.2** Given `+91-90000-00009` is unknown to Demo Salon Co., When it messages the salon, Then the chat asks for a name (`ask_name` logged); when the customer replies "Arun", Then exactly one customer exists with that number, `display_name = "Arun"`, `created_via = whatsapp`.
- **AC-23.3** Given AC-23.2 has run, When R-Central searches `+91 90000 00009`, Then the same customer id is found; when R-Central tries to create a new customer with that number, Then `409 DUPLICATE_PHONE` (0 duplicates).
- **AC-23.4 (edge, number format)** Given the WhatsApp message carries the number as `919000000003` (no `+`, no dashes), Then it is normalised and matched to C3.
- **AC-23.5 (edge, isolation)** Given `+91-90000-00001` is C1 ("Asha") in Demo Salon Co. and X-C1 in Other Salon Ltd., When it messages Other Salon Ltd.'s number `+91-90000-00091`, Then it is matched to X-C1 only, and nothing about Demo's C1 appears.

### US-24 — Customer books on WhatsApp with the same rules as the front desk (H, N)
**As** a customer, **I want** to book a slot myself and be confirmed immediately, **so that** I don't have to call or wait for the salon.

- **AC-24.1** Given Thursday 10:00 and ST1 free at Central 12:00, When C3 picks Haircut, types "Midtown" and taps "Central 12:00", Then one appointment exists: status `booked`, 12:00–12:45, `source = whatsapp`, `created_by` empty, an `AppointmentEvent` with actor `customer:C3`, and a `confirmation` message that contains the service, date, time, branch, stylist label, address and map link.
- **AC-24.2** Given AC-24.1, Then the booking appears on Central's day view marked "WhatsApp", and on ST1's phone page, with no front desk approval step.
- **AC-24.3 (negative, same rules)** Given the AC-01 table of invalid bookings (closed day, outside hours, stylist absent, stylist not on shift, stylist overlap, start in the past), When each is sent through the **WhatsApp** booking endpoint, Then each is refused for the same reason as at the front desk, 0 rows are saved, and the customer sees one plain sentence with **no error code** (AC-13).
- **AC-24.4 (negative, booking window)** Given Thursday 10:00, When C3's request is for 10:20 (less than 30 min notice) or for 15 days ahead, Then `OUTSIDE_BOOKING_WINDOW` and 0 rows. Such slots never appear in a suggestion list.
- **AC-24.5 (negative, service)** Given Bridal makeup has `bookable_on_whatsapp = false`, Then it is not offered in the service list, and a direct booking request for it is refused.
- **AC-24.6 (simulated only)** Then every message in this story is in `MessageLog` with `channel = simulated`, and no network call to a messaging provider is made (AC-20).

### US-25 — Full branch → other branches today → tomorrow (H, E, U)
**As** a customer whose usual branch is full, **I want** to be offered a nearby branch today, or tomorrow if nothing is free, **so that** I still get my haircut from this salon.

- **AC-25.1** Given Thursday 13:50, Central (Midtown) fully booked until 17:00, and ST2 free at North 14:30 and 15:15, When C3 asks for Haircut in "Midtown", Then the list contains no Central slot before 17:00, and North 14:30 and 15:15 appear before any later slot; each item shows time, branch, address and map link.
- **AC-25.2 (edge, nothing today)** Given every branch is fully booked for the rest of Thursday, When C3 asks for Haircut, Then the list shows Friday slots labelled "Tomorrow", and none for Thursday.
- **AC-25.3 (edge, unknown area)** Given the typed area "Tambaram" (no branch serves it), Then free slots from all branches are returned, not an error.
- **AC-25.4** Given any list from AC-25.1 to AC-25.3, Then running the §9.2 bookability function on every listed slot, at the moment the list was made, passes for each one.
- **AC-25.5 (unauthorized/privacy)** Given any suggestion response, Then its keys are only branch, stylist label, start, end, address, map link and slot token: no other customer's name, phone or booking, and no price per other customer (AC-08).

### US-26 — Front desk and WhatsApp book the same slot at the same moment (E)
**As** an owner, **I want** the database, not luck, to decide between a walk-in and a WhatsApp customer, **so that** ST2 is never booked twice.

- **AC-26.1** Given Thursday, ST2 free at North 14:30, When BM-North books a walk-in for ST2 at 13:52:10 and C3 taps "North 14:30" at 13:52:11, Then BM-North's booking is `booked`; C3 sees "Sorry, 14:30 was just taken" and a fresh list (`slot_taken_suggestions`) that does not contain North 14:30 but does contain North 15:15; the database holds exactly 1 active appointment for ST2 at 14:30.
- **AC-26.2 (mixed parallel test)** Given ST2 free at North 14:30, When 10 requests are sent at once (5 from the front desk endpoint, 5 from the WhatsApp endpoint sent by 5 different seeded or new customers), repeated 50 times, Then each run has exactly 1 success; every losing WhatsApp request has a `slot_taken_suggestions` message; a query for overlapping active pairs for ST2 returns 0 rows (AC-14).
- **AC-26.3 (edge, double tap)** Given C3 has just booked North 15:15, When the same tap arrives again, Then no second booking exists and C3 sees "You're already booked for 15:15" (`already_booked`), not an error.

### US-27 — A customer never sees another customer's data (U)
**As** a customer, **I want** my bookings to be private, **so that** nobody else can see where and when I go.

- **AC-27.1** Given C1 and C3 both have bookings this week, When C1 asks the chat for "my bookings", Then only C1's bookings are listed.
- **AC-27.2** Given every response sent to C1 in the test run, Then none contains C3's name, phone number or booking times (checked on keys and values).
- **AC-27.3** Given C3's appointment id, When a request from C1's number tries to view, rate or change it, Then it is refused and nothing about it is returned.
- **AC-27.4** Given X-C1 (Other Salon Ltd.), When X-C1 asks for "my bookings" through Other Salon Ltd.'s number, Then nothing from Demo Salon Co. appears, even though Demo's C1 has the same phone number.

### US-32 — Closures and absences reach the WhatsApp door too (E)
**As** an owner, **I want** closed days and absent stylists to disappear from WhatsApp as well, **so that** customers can't book a closed branch from home.

- **AC-32.1** Given closure "Diwali" at Central on Monday–Tuesday next week, When C3 asks for Haircut in "Midtown" for that Tuesday, Then no Central slot is offered, and North and South slots are offered instead.
- **AC-32.2** Given C2 booked Central next Tuesday 12:00 on WhatsApp **before** the closure was added, When O1 adds the closure, Then C2's booking stays `booked`, appears in Central's "Needs action" list marked "WhatsApp", and **no** message is sent to C2 automatically (staff contact the customer, D5).
- **AC-32.3** Given ST1 is marked absent today, Then no ST1 slot is offered on WhatsApp today, and a direct WhatsApp booking request for ST1 today is refused (customer sees a plain sentence; internally `STAFF_ABSENT`).

---

## Tier D (revision) — Stylist phone page and feedback

### US-28 — Stylist uses style notes and consented photos on the phone page (H, U)
**As** a stylist, **I want** to see a client's past style on my phone and record what I did, **so that** any stylist at any branch can repeat the look.

- **AC-28.1** Given ST2 has C3 at North 15:15 and C3 has ST1's note from Central plus one consented photo, When ST2 opens the appointment on the phone page at 375 px width, Then the note text and (if style photos are built, Should) the photo are shown, with no horizontal scrolling and no phone number.
- **AC-28.2 (new client)** Given Arun (from US-23) has no note, When ST1 opens Arun's appointment (Central 12:00, as in PRD §22.5), Then the page shows "New client: no notes yet"; when ST1 saves a note, Then it is stored on Arun's record, and a stylist at another branch who later has Arun booked sees it.
- **AC-28.3 (consent, Should)** Given C2 has no photo consent, When ST1 uploads a photo for C2, Then `422 PHOTO_CONSENT_REQUIRED` and nothing is stored.
- **AC-28.4 (withdrawal, Should)** Given C3 replies "STOP PHOTOS", Then C3's photos are no longer shown on any screen, and the photo rows still exist with `hidden_at` set (nothing deleted).
- **AC-28.5 (unauthorized)** Given ST3 (South) has no appointment with C3, When ST3 requests C3's notes or photos, Then `403`.
- **AC-28.6 (unauthorized)** Given R-Central, When R-Central tries to edit C3's note, Then `403` (reading is allowed, as in v1 AC-18.3).

### US-29 — One-tap rating and thank-you after a completed visit (H)
**As** a customer, **I want** to rate my visit with one tap, **so that** giving feedback takes no effort.

- **AC-29.1** Given C3's Haircut with ST2 at North 15:15–16:00, When BM-North marks it `completed` at 16:00, Then exactly one `feedback_request` message is logged for C3, linked to that appointment.
- **AC-29.2** Given ST2 has **not** written a style note, Then the feedback request is still sent (it depends on `completed`, not on the note).
- **AC-29.3** When C3 taps ★5 and adds "Great fade", Then one `Review` exists with rating 5, the comment, stylist ST2, branch North and `public_consent = false`; and exactly one `thank_you` message is logged.
- **AC-29.4 (edge, range)** When a rating of 0 or 6 is sent, Then it is refused and no review is stored.

### US-30 — No feedback for visits that didn't happen; one rating only (E, N)
**As** an owner, **I want** ratings only for real visits, and only once, **so that** the numbers can be trusted.

- **AC-30.1** Given three bookings that end `cancelled`, `no_show` and `rescheduled`, Then 0 feedback requests are sent for any of them.
- **AC-30.2 (negative)** Given C3 has rated the visit, When a second rating arrives for the same appointment, Then `409 REVIEW_ALREADY_SUBMITTED`, the first review is unchanged, and no second thank-you is sent.
- **AC-30.3 (negative)** Given an appointment that is still `booked`, When a rating is sent for it, Then `422 REVIEW_NOT_ALLOWED`.
- **AC-30.4 (edge, revision)** Given C2 was created at the front desk and has never opted in to WhatsApp messages, When C2's booking is marked `completed`, Then no feedback request is sent.

### US-31 — Ratings are seen only by the right people (U)
**As** a stylist, **I want** to see my own ratings but not my colleagues', **so that** feedback helps me without becoming gossip.

- **AC-31.1** Given reviews exist for ST1 (Central) and ST2 (North), When ST2 opens "My ratings", Then only ST2's reviews are shown.
- **AC-31.2** When BM-North opens the ratings view, Then only North's ratings are shown; when BM-North requests Central's ratings, Then `403`.
- **AC-31.3** When R-Central requests any ratings, Then `403`; when O1 does, Then all branches are shown.
- **AC-31.4** Given any rating shown to staff, Then the customer's phone number is never included.

---

---

## Coverage check

| Day 2 Must scenario | Story |
|---|---|
| SC-01, 02, 03, 04, 06 | US-01, 02, 03, 04, 04 |
| SC-07, 08, 16, 18 | US-05 (and US-13 for SC-18) |
| SC-09, 10 | US-06 |
| SC-11 | US-07 |
| SC-12, 12b | US-09 |
| SC-13, 19 | US-10 |
| SC-14, 15 | US-11 |
| SC-17 | US-12 |
| SC-20 | US-14 |
| SC-23 | US-21 |
| SC-24 | US-08 |
| SC-05 | US-20 |
| SC-26, 27, 30 | US-19 |
| SC-28 | US-17 |
| SC-29 | US-18 |

All 28 Must scenarios map to at least one story. Should scenario SC-21 → US-15. SC-22 and SC-25 have no story (Should; only if time on Day 10).

### Coverage of the revision criteria (PRD AC-13 to AC-21)

| PRD v2 criterion | Stories |
|---|---|
| AC-13 Same rules, both doors | US-24 (AC-24.3), US-32 |
| AC-14 Mixed-door concurrency | US-26 |
| AC-15 Customer isolation | US-23 (AC-23.5), US-27 |
| AC-16 New/known number, no duplicates | US-23 |
| AC-17 Suggestions order (today, other branches, tomorrow) | US-25 |
| AC-18 One feedback request, one rating | US-29, US-30 |
| AC-19 Photo consent | US-28 (AC-28.3, AC-28.4) |
| AC-20 No real messages | US-24 (AC-24.6) |
| AC-21 Ratings visibility | US-31 |
| AC-08 Search privacy (extended to WhatsApp) | US-25 (AC-25.5) |
| AC-06 Needs action (extended to WhatsApp bookings) | US-32 (AC-32.2) |

Every new acceptance criterion AC-13 to AC-21 maps to at least one story.

#### First-submission stories affected by the revision (no change needed)
| v1 story | v2 effect |
|---|---|
| US-15 Stylist cannot change bookings | Still true: stylists write notes but never change bookings |
| US-18 Style record follows the customer | Extended by US-28 (phone page, photos with consent) |
| US-19 Next free slot at any branch | The same search now also serves WhatsApp (US-25) |
| US-20 Stylist sees own schedule | Now shown on the phone page (D14) |

**Fixed in the revision:** AC-19.1 used to place ST2 at North on a Saturday, but the seed has ST2 at Central on Fridays to Sundays, so the test could not pass as written. It now uses Thursday, when ST2 works at North.
