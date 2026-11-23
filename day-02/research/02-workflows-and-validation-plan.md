# 02 — Salon Workflows, Scenarios & Validation Plan

| Field | Value |
|---|---|
| Phase | Day 2 — Research: map salon operations and validate scope |
| Author | Mohamed Jabir (with AI pair-programmer assistance) |
| Date | 2026-11-12 |
| Builds on | [01-market-and-buyer-research.md](../../day-01/research/01-market-and-buyer-research.md) (facts F1–F11, hypotheses H1–H9, pains P1–P8, questions Q1–Q13; Day 1 was updated on 2026-11-12, see §0) · [01-competitor-matrix.md](../../day-01/research/01-competitor-matrix.md) |
| Companion doc | [02-scope-and-risks.md](02-scope-and-risks.md) (Must/Should/Later, differentiators, dependencies, risks) |
| Status | Draft for mentor review |

> **Evidence honesty statement.** **No interviews or design-partner conversations have taken place.** Every journey and scenario below is a *design hypothesis* built from Day 1 desk research. Nothing here is "validated". §7 is a plan and a script, not a set of findings. All people, branches and customers are **fictional**. No real customer or staff data is used.

---

## 0. Decisions carried forward from Day 1 (unchanged)

These were set on Day 1. Day 2 builds on them and does **not** change them.

| # | Day 1 decision | Where |
|---|---|---|
| K1 | Appointment states: `booked → completed / cancelled / no_show`. A cancellation is **never** a delete | Day 1 §8 map (P1, P5) |
| K2 | Each cancellation stores `cancelled_at`, `cancelled_by`, and a computed `is_late` | Day 1 §8 (P1) |
| K3 | A reschedule is a **linked change**: the new booking points to the original | Day 1 report §9; §8 (P5) |
| K4 | Access is **deny-by-default**: owner sees all branches, branch manager sees assigned branches, stylist sees own schedule. Organizations fully isolated | Day 1 §8 (P4) |
| K5 | Summaries say **"Booked value (not collected)"**. Nothing is labelled "revenue" | Day 1 §8 (governance) |
| K6 | Out of scope: POS/payments, deposits, inventory, payroll, loyalty, marketing, marketplace, mobile apps | Day 1 §8 |
| K7 | **One customer record per person across the organization**, matched by phone number (unique within the organization). Booking at any branch finds the existing record | Day 1 §8 (P8), developer decision 2026-11-12 |
| K8 | **Style record** on the customer: text only (e.g. clipper levels 0/1/2/3, what was done, notes), visible to stylists at any branch. Photos later, only with consent | Day 1 §8 (P6), developer decision 2026-11-12 |
| K9 | **"Find next free slot" across all branches**, by service and the **area name typed** (no GPS); other branches show free/busy only. Front desk screen in the MVP; WhatsApp self-booking later | Day 1 §8 (P7), developer decision 2026-11-12 |

**K7–K9 were added to Day 1 on the evening of 2026-11-12, after this document was first drafted.** They are the developer's decisions and Day 1 labels P6–P8 as hypotheses (H7–H9) until interviews. Day 2 now follows them. Two parts let staff see past their own branch, which K4 does not allow today, so they need approval: **D6** (cross-branch slot search) and **D7** (customers and style records shared across branches). See §8. *(Both approved by Razeen on 2026-11-14.)*

**New on Day 2 (proposals that need mentor/founder approval):** see §8. The main one is adding a **receptionist** role, which Day 1 did not list.

**Numbering note:** Day 1 now uses H7–H9 and Q11–Q13. Day 2's own hypotheses and questions were renumbered to **H10–H12** and **Q14–Q16** so each ID means one thing.

---

## 1. Fictional setup used throughout

| Item | Value (fictional) |
|---|---|
| Organization | **Demo Salon Co.** (one tenant) |
| Second tenant (used only to test isolation) | **Other Salon Ltd.** |
| Branches | **North**, **Central**, **South**, all in timezone `Asia/Kolkata` |
| Areas each branch serves (for the slot search, K9) | North: "Northtown" · Central: "Midtown" · South: "Southside" (fictional names) |
| Branch hours | North & Central: Tue–Sun 10:00–20:00, closed Mon. South: Mon–Sun 11:00–21:00 |
| People (role labels, not real people) | Owner **O1**; branch managers **BM-North**, **BM-Central**; receptionist **R-Central**; stylists **ST1** (Central only), **ST2** (North Tue–Thu, Central Fri–Sun), **ST3** (South) |
| Services | Haircut 45 min · Hair colour 120 min · Bridal makeup 180 min. Price set per org (per-branch prices = Later) |
| Customers | **C1**, **C2**, **C3** (synthetic; phone numbers use a fake range such as `+91-90000-000xx`) |
| Late-cancellation window | Under **24 hours** before start = late (org setting; default proposed, see §8 D4) |

### Time rules used in every scenario
- An appointment occupies the half-open interval **[start, start + duration)**. So 10:00–10:45 and 10:45–11:30 do **not** overlap; back-to-back is allowed.
- Two appointments overlap when `a.start < b.end AND b.start < a.end`.
- Only **active** appointments block a stylist: `booked` (future) and `completed` (past). `cancelled`, `no_show` and the old half of a reschedule do not block.
- A booking is allowed only if the **whole** interval fits inside: the branch's open hours that day, the stylist's shift **at that branch**, and no branch closed period or stylist absence.
- Conflict checks for a stylist run **across all branches**, not just the branch being booked.

---

## 1a. The whole workflow on one page (added 2026-11-15)

![Complete salon workflow: setup, booking, safety checks, outcomes and weekly summary](02-workflow-flowchart.svg)

**How to read it (top to bottom), using a walk-in at Central:**
1. **Owner sets up** branches, hours, staff and shifts (once).
2. **A client asks for a slot**, by phone or as a walk-in.
3. **Find the client by phone:** one record per phone across the whole salon (P8, SC-28). Creating a second client with the same phone is blocked with `DUPLICATE_PHONE`.
4. **Free at this branch?** If Central is full, the receptionist **searches other branches by typed area**, e.g. "Northtown" (P7, SC-26). Other branches show free/busy only (SC-30; D6, approved).
5. **Safety checks**, in order: allowed at this branch (`403`), start not in the past (`START_IN_PAST`), branch open for the whole service (`OUTSIDE_BRANCH_HOURS` / `BRANCH_CLOSED`), stylist on shift there (`STAFF_NOT_ON_SHIFT_AT_BRANCH` / `STAFF_ABSENT`), and no overlap at any branch (`STAFF_CONFLICT`). If any check fails, the booking is **rejected and nothing is saved**. The database also stops two simultaneous saves of the same slot (T1, SC-11).
6. **booked.** It then ends in exactly one final state, and is never deleted:
   - **completed** (after end time); the stylist updates the text style record (P6, SC-29)
   - **cancelled**, with who, when and `is_late` (under 24 h, computed) (SC-12)
   - **rescheduled**, linked to the new booking, which passes the same safety checks (SC-13)
   - **no_show**, only after the start time (`TOO_EARLY_FOR_NO_SHOW` before) (SC-14)
   - **salon change** (closure or absence): goes to the "Needs action" list, never auto-cancelled (D5, SC-17, SC-18); then moved, or cancelled as `salon_initiated`
7. **Weekly summary** for the owner: counts per state per branch, and "Booked value (not collected)" (SC-23).

Teal = headline features (P6, P7, P8). Purple = checks and decisions. Coral = rejected or lost bookings.

## 1b. Workflow by role: swimlane flowchart (added 2026-11-17, redone after mentor feedback)

The one-page chart above is the overview. The mentor asked for a chart that shows **what each role does** and **how the process flows**. So this one is a **swimlane** chart: one column per role, and every box sits in the column of whoever does that step. The arrows follow the process in the order this document sets out (walkthrough §2, journeys §3, scenarios §4, state model §5, decisions §8). Nothing comes from the Day 3 PRD. It has 67 boxes and 76 arrows in 8 steps, with a "Who can do what" table at the bottom.

![Swimlane flowchart: owner, branch manager, receptionist, stylist and system, 8 steps](02-workflow-swimlane.svg)

**Columns (who does it):** Owner / operations manager · Branch manager · Receptionist (front desk, proposal D1) · Stylist · System checks and saved results · System rejections (red, nothing saved).
**Shapes:** pill = start/end · rectangle = action · diamond = yes/no question · thick green rounded box = appointment state · red = rejected · dashed = note.

| Step | Who | What happens | Scenarios |
|---|---|---|---|
| 1. Set up the salon | Owner | Organisation, 3 branches with hours, services, staff invited with role + branch list, shifts per branch. A shift outside branch hours is rejected | SC-01, SC-02, SC-03 |
| 2. Start of each day | Branch manager, stylist | BM checks today's calendar and who is in; marks an absence, which blocks new bookings for that stylist. The stylist opens "My schedule" | SC-05, SC-18 |
| 3. Book an appointment | Receptionist (BM can too) | Find the customer by phone (one record per phone), pick service, stylist and time; if this branch is full, type an area name to see free slots at all branches (free/busy only) | SC-04, SC-24, SC-26–SC-28, SC-30 |
| 4. Safety checks | System | 5 checks in order: allowed at this branch, not in the past, branch open for the whole service, stylist present and on shift here, stylist free at all branches (database also blocks two at once). Any "No" → rejected, nothing saved, try another time | SC-07–SC-11, SC-16, SC-18, SC-20, SC-24 |
| 5. Before the visit | Receptionist or BM | Cancel (late if under 24 h, row kept) or reschedule (same 5 checks; old booking marked rescheduled and linked) | SC-12, SC-13, SC-19 |
| 6. Salon changes plans | Owner, BM, receptionist | Closure, absence or a stylist leaving → "Needs action" list; nothing auto-cancelled (D5). Move the booking, or cancel as salon_initiated, then phone the customer | SC-16–SC-18, SC-22 |
| 7. The visit | Stylist, receptionist, BM | Stylist reads the style record and does the service, then updates it (P6). Completed only after end time; no-show only after start time | SC-14, SC-15, SC-25, SC-29 |
| 8. End of the week | Owner | Weekly summary per branch with "Booked value (not collected)", then plan next week | SC-23 |

**Editable copy:** [02-workflow-swimlane.drawio](02-workflow-swimlane.drawio) opens in draw.io (app.diagrams.net, File → Open). The chart is generated by [make_swimlane.py](../scripts/make_swimlane.py), so a change to a box or arrow can be made there and the chart redrawn. The earlier detailed chart (coloured by role, but not in columns) was moved to `backup/old-detailed-flowchart-2026-11-17/`.

## 2. Onboarding & operations walkthrough (one week at Demo Salon Co.)

This is the end-to-end story. Each step names the scenario (§4) that tests it.

| Day | What happens | Who | Expected system behaviour | Scenario |
|---|---|---|---|---|
| Mon (setup) | O1 creates **Demo Salon Co.**, adds North, Central, South with weekly hours, adds the 3 services | Owner | Org created with O1 as owner. 3 branches, each with its own hours. Monday is closed for North/Central | SC-01 |
| Mon | O1 invites BM-North (North only), BM-Central (Central only), R-Central (Central only), ST1–ST3 | Owner | Each user gets a role **and** a branch list. No branch list means no branch data | SC-02 |
| Mon | O1 sets ST2's shifts: North Tue–Thu, Central Fri–Sun, 10:00–19:00 | Owner / ops | Shifts saved per branch. A shift outside branch hours is rejected | SC-03 |
| Tue | R-Central books C1 for a Haircut with ST1 at Central, Sat 11:00 | Receptionist | Appointment `booked`, 11:00–11:45. Shows on Central calendar and ST1's day | SC-04 |
| Tue | R-Central tries to book C2 with ST2 at Central on **Wed** | Receptionist | Rejected: ST2 works at North on Wednesdays (cross-branch allocation) | SC-08 |
| Wed | BM-Central tries to book C2 with ST1 at 11:30 Sat (overlaps C1) | Branch manager | Rejected with the conflicting time shown. No partial save | SC-09 |
| Wed | ST2 is booked 15:00–17:00 Thu at North. R-Central tries to book ST2 at **Central** Thu 16:00 | Receptionist | Rejected twice over: ST2 not on shift at Central Thu, **and** overlaps a North booking | SC-10 |
| Thu | C1 calls to move Sat 11:00 to Sun 12:00 | Receptionist | Old appointment becomes `rescheduled` with a link to the new `booked` one. Not counted as a cancellation | SC-13 |
| Thu | O1 adds a **Diwali closure** for Central next Monday–Tuesday. 2 bookings already exist on Tuesday | Owner | Closure saved. The 2 bookings are **listed for action**, not auto-cancelled. New bookings in that period are rejected | SC-16, SC-17 |
| Fri | ST1 calls in sick at 08:30. ST1 has 3 bookings today | Branch manager | Absence saved. The 3 bookings are flagged. BM moves one to ST2 (on shift at Central Fri) and cancels two as `salon_initiated` | SC-18 |
| Fri | C3 cancels a 14:00 booking at 10:00 the same day | Receptionist | `cancelled`, `is_late = true`, `cancelled_by = R-Central`, reason `customer` | SC-12 |
| Sat | C2 does not arrive for 15:00. At 15:20 BM marks `no_show` | Branch manager | Allowed only after start time. History kept | SC-14 |
| Sat | 14:07: a walk-in at Central wants a Haircut, but Central is full. R-Central searches "Northtown" | Receptionist | Free slots from all branches, North first, shown as free/busy only. R-Central books the walk-in at North | SC-26, SC-30 |
| Sat | BM-North opens the Central calendar URL | Branch manager | `403 Forbidden`. Nothing about Central leaks | SC-20 |
| Mon | O1 opens the weekly summary | Owner | Per branch: booked, completed, cancelled (late / not late), no-show, rescheduled, plus **"Booked value (not collected)"** | SC-23 |

---

## 3. User journeys by role

Each journey is a hypothesis about how the role works. The "Moments that matter" are what interviews should probe (§7).

### 3.1 Owner / operations manager (economic buyer)
**Job:** *"Keep every branch staffed and booked without being at every branch."* (Day 1 Segment A/B)

| Step | Action | Moment that matters | Risk if wrong | Scenarios |
|---|---|---|---|---|
| 1 | Create the organization and branches, with weekly hours | Setup must take under an hour, without vendor help (Invoay reviews complain about setup delays, S12) | Abandons during setup | SC-01 |
| 2 | Invite managers, receptionists and stylists with branch scope | Who sees what. One mistake exposes another branch's customers | Data leak between branches | SC-02, SC-20, SC-21 |
| 3 | Plan who works where (cross-branch stylists) | Stylists split across branches is the hardest scheduling case | Double bookings across branches | SC-03, SC-08, SC-10 |
| 4 | Declare holidays and closures per branch | Festivals differ by branch and city | Customers booked on closed days (S11) | SC-16, SC-17 |
| 5 | Review the weekly summary | Must trust the numbers. Booked value is **not** money received | Wrong decisions (H5) | SC-23 |

### 3.2 Branch manager (daily operator for 1–2 branches)
**Job:** *"Keep today's calendar accurate, and keep my stylists' time used."*

| Step | Action | Moment that matters | Scenarios |
|---|---|---|---|
| 1 | Morning: view today's branch calendar and who is in | Absences found at 08:30 must not leave customers stranded | SC-18 |
| 2 | Handle absences: reassign or cancel affected bookings | Cancelling for the salon's reason must not count against the customer | SC-18 |
| 3 | Book, move and cancel appointments; handle a service running late | Same rules as reception, plus staff shifts for own branch. An overrun means moving the next booking first | SC-04, SC-09, SC-13, SC-25 |
| 4 | Mark no-shows after start time | Not before start; only on `booked` | SC-14 |
| 5 | Stay inside own branch | Cannot see or change other branches | SC-20 |

### 3.3 Receptionist / front desk (high-volume booking user)
**Job:** *"Answer the phone and book the right stylist in under a minute without mistakes."*

| Step | Action | Moment that matters | Scenarios |
|---|---|---|---|
| 1 | Find the customer by phone (one record across all branches, K7) or create them, or handle a walk-in | Never create a second record for the same phone; store only what's needed. Walk-ins book "now" under the same rules | SC-04, SC-24, SC-28 |
| 2 | Pick service → stylist → slot. If this branch is full, search other branches by typed area (K9) | Only bookable slots should look bookable. A rejection must say **why** (closed, off shift, conflict). Other branches show free/busy only | SC-04, SC-08, SC-15, SC-26, SC-27 |
| 3 | Reschedule on request | One action, not cancel + rebook (H2) | SC-13, SC-19 |
| 4 | Cancel on request | Late flag is computed, not typed | SC-11, SC-12 |
| 5 | Two receptionists booking at once | The system, not luck, stops the same slot being taken twice | SC-11 |

### 3.4 Stylist (schedule viewer)
**Job:** *"Know where I'm working and who I'm seeing today."*

| Step | Action | Moment that matters | Scenarios |
|---|---|---|---|
| 1 | View own day, across branches | Branch name on every appointment (ST2 works two branches) | SC-05 |
| 2 | See only the customer details needed for the service, including the customer's style record (K8) | Stylists may be self-employed / chair rental (Day 1 F4), so minimum data. A regular's usual style must follow them to another branch (P6) | SC-05, SC-29 |
| 3 | Cannot change other stylists' bookings | Stylist is read-mostly in MVP | SC-21 |

---

## 4. Prioritized user scenarios (31 total; 13 negative, 9 edge)

Priority: **Must** = needed for the MVP to be safe and usable. **Should** = in MVP if time allows. **Later** = after MVP. Type: **H** happy path, **N** negative (system must refuse), **E** edge case (unusual but valid).

Every "Expected outcome" is written so it can become an automated test.

| ID | Pri | Type | Role | Given / When | Expected outcome (measurable) | Links |
|---|---|---|---|---|---|---|
| SC-01 | Must | H | Owner | A new owner signs up and creates Demo Salon Co. with 3 branches and weekly hours | Org exists with exactly 1 owner. 3 branches each have 7 weekday rows (open/close or closed). Every record carries `organization_id` | K4 |
| SC-02 | Must | H | Owner | Owner invites BM-North with branch list [North] | BM-North can list North data. A user with an **empty** branch list sees zero branches (deny-by-default) | P4, H6 |
| SC-03 | Must | N | Owner | Owner sets ST2's Central shift to 09:00–19:00, but Central opens at 10:00 | Rejected: `SHIFT_OUTSIDE_BRANCH_HOURS`. Nothing saved | P2 |
| SC-04 | Must | H | Receptionist | R-Central books C1, Haircut (45 min), ST1, Central, Sat 11:00 | One appointment, state `booked`, 11:00–11:45, `created_by = R-Central`. It appears on the Central calendar and on ST1's day | — |
| SC-05 | Must | H | Stylist | ST2 opens "My schedule" for the week | Shows ST2's appointments at **both** North and Central, each labelled with the branch. Shows no other stylist's appointments. Customer phone is hidden | K4 |
| SC-06 | Must | E | Receptionist | Book ST1 10:45–11:30 when ST1 already has 10:00–10:45 | Allowed (half-open intervals: back-to-back is not a conflict) | — |
| SC-07 | Must | N | Receptionist | Book Hair colour (120 min) at Central starting 18:30; Central closes 20:00 | Rejected: `OUTSIDE_BRANCH_HOURS` (would end 20:30). The **whole** service must fit | P3 |
| SC-08 | Must | N | Receptionist | Book ST2 at Central on Wednesday (ST2 works North Tue–Thu) | Rejected: `STAFF_NOT_ON_SHIFT_AT_BRANCH` | P2, H3 |
| SC-09 | Must | N | Branch manager | ST1 has 11:00–11:45 Sat. BM books ST1 at 11:30 | Rejected: `STAFF_CONFLICT`, returns the conflicting time. Existing appointment unchanged | H3 |
| SC-10 | Must | N | Receptionist | ST2 has North Thu 15:00–17:00. Book ST2 at Central Thu 16:00 | Rejected. The conflict check runs across **all** branches of the org, not just Central | H3 |
| SC-11 | Must | N | 2 receptionists | R-Central and BM-Central submit bookings for ST1 Sat 14:00 within the same second | Exactly **one** succeeds; the other gets `STAFF_CONFLICT`. Database never holds two overlapping active appointments for one stylist (enforced by a database constraint, not only app code) | H3, risk T1 |
| SC-12 | Must | E | Receptionist | C3 cancels a Fri 14:00 booking at Fri 10:00 | State `cancelled`. `cancelled_at`, `cancelled_by = R-Central`, `cancel_reason = customer`, `is_late = true` (4 h < 24 h). The row still exists | K1, K2, P1 |
| SC-12b | Must | H | Receptionist | Same, but cancelled 3 days ahead | `is_late = false`. Slot is free again (a new booking at 14:00 succeeds) | K2 |
| SC-13 | Must | H | Receptionist | C1 moves Sat 11:00 to Sun 12:00 (slot is free) | Old: state `rescheduled`, `rescheduled_to_id` = new. New: `booked`, `rescheduled_from_id` = old. Cancellation count for the week **does not** rise | K3, H2 |
| SC-14 | Must | E | Branch manager | C2's appointment starts 15:00. BM marks `no_show` at 14:50, then again at 15:20 | 14:50: rejected `TOO_EARLY_FOR_NO_SHOW`. 15:20: state `no_show`, `marked_by`, `marked_at` saved | P1 |
| SC-15 | Must | N | Any booker | Cancel an appointment already `cancelled`, or reschedule a `completed` one | Rejected: `INVALID_STATE_TRANSITION`. Only `booked` can move to cancelled / no_show / rescheduled / completed | K1 |
| SC-16 | Must | N | Receptionist | Central has a closed period Mon–Tue (Diwali). Book any service at Central on that Tue | Rejected: `BRANCH_CLOSED`, with the closure name shown | P3, D1 |
| SC-17 | Must | E | Owner | Owner adds that closure **after** 2 Tuesday bookings exist | Closure saved. The 2 bookings stay `booked` but appear in a **"Needs action"** list for Central. Nothing is cancelled automatically | P3, §8 D5 |
| SC-18 | Must | E | Branch manager | ST1 marked absent today 08:30, with 3 bookings | Absence saved; new bookings for ST1 today rejected (`STAFF_ABSENT`). The 3 bookings show in "Needs action". Reassigning one to ST2 keeps its history; cancelling uses reason `salon_initiated` and is **excluded** from customer late-cancel counts | P2, P1 |
| SC-19 | Must | N | Receptionist | Reschedule C1 into a slot that conflicts | Rejected. The original appointment is **unchanged** (still `booked`, same time). No half-done reschedule | K3, T1 |
| SC-20 | Must | N | Branch manager | BM-North requests the Central calendar. Then requests an appointment ID that belongs to Other Salon Ltd. | Central: `403`. Other org: `404` (do not confirm the record exists). Both attempts are logged | K4, P4, T2 |
| SC-21 | Should | N | Stylist | ST3 tries to cancel or edit ST1's appointment, or open another stylist's schedule | `403`. Stylists can view own schedule only in MVP | K4 |
| SC-22 | Should | E | Owner | ST2 leaves the company; has 4 future bookings | User deactivated (cannot log in). Past appointments keep ST2's name. Future ones go to "Needs action". No record deleted | P5 |
| SC-23 | Must | H | Owner | Owner opens the weekly summary | Per branch: counts of booked, completed, cancelled (late / not late / salon-initiated), no-show, rescheduled. *(Should, if time allows:)* **"Booked value (not collected)"**. No field or label says "revenue" | K5, H4, H5 |
| SC-24 | Must | E | Receptionist | 14:07: C3 walks in at Central with no booking and asks for a Haircut now. ST1 is on shift and free until 15:00 | Booking saved as `booked`, 14:07–14:52, using the same rules as any booking (hours, shift, closures, conflicts). A start time already in the past (for example 13:50, entered at 14:07) is rejected: `START_IN_PAST` *(new error code)* | — |
| SC-25 | Should | E | Branch manager | ST1's Hair colour runs 14:00–16:00; ST1's next booking is a Haircut at 16:00. At 16:00 the colour is still running and needs about 30 more minutes | The system does **not** move anything automatically. Changing the colour's end time to 16:30 is rejected with `STAFF_CONFLICT` while the 16:00 Haircut is still booked. The BM must first move the Haircut (SC-13 rules) or give it to another stylist on shift. Recording actual start/end times is **Later** | T1, P2 |
| SC-26 | Must | H | Receptionist | Sat 14:07: a walk-in at Central wants a Haircut now; Central has no free stylist until 17:00. R-Central searches for Haircut and types "Northtown" | Results list free Haircut slots from **all** branches, North first (its area matches), then the others. Each slot passed the same checks as normal booking (hours, shift, closures, absences, conflicts). R-Central books ST2 at North 14:30 → saved as `booked`, `created_by = R-Central`. *(Booking into another branch depends on D6)* | K9, P7, H8, D6 |
| SC-27 | Must | E | Receptionist | Same search, but the area typed is "  MIDTOWN " (capitals, spaces), then "Tambaram" (no branch serves it) | "  MIDTOWN " matches Central (capitals and spaces ignored). "Tambaram" shows **all** branches' free slots, not an error | K9, P7 |
| SC-28 | Must | N | Receptionist | C1 was created at North with phone `+91-90000-00001`. R-Central creates a "new" customer "C1 S." with the same phone | Rejected: `DUPLICATE_PHONE` *(new error code)*; the existing C1 record is offered instead. Still exactly one customer with that phone in Demo Salon Co. The same phone **can** exist once in Other Salon Ltd. (organizations are separate) | K7, P8, H9, D7 |
| SC-29 | Must | H | Stylist | ST1 (Central) saves C1's style record: "Clipper 2 on sides, 0 at the bottom". Next week C1 books with ST2 at North | ST2 sees the style record on C1's North appointment. ST3 (South, no appointment with C1) cannot open it: `403`. Text only, no photos | K8, P6, H7, D7 |
| SC-30 | Must | N | Receptionist | R-Central runs the slot search, then opens North's calendar directly, and opens the North booking from SC-26 | Search results show only branch, stylist and free time: no customer names, phones or booked value. North calendar: `403` (SC-20 unchanged). The SC-26 booking shows to R-Central as busy only | K4, K9, T2, D6 |

**Counts:** 31 rows (SC-01 to SC-30, plus sub-case SC-12b). Negative (N): SC-03, 07, 08, 09, 10, 11, 15, 16, 19, 20, 21, 28, 30 = **13**. Edge (E): SC-06, 12, 14, 17, 18, 22, 24, 25, 27 = **9**. Happy (H): **9**. Must: 28; Should: 3. *(SC-26 to SC-30 were added on 2026-11-12 to cover Day 1's P6–P8.)*

> Why so many negative cases? The growth focus is closed hours, conflicts, states and authorization. Those bugs show up only when the system **refuses** something. A happy-path demo would hide every one of them.

---

## 5. Appointment state model (from Day 1 K1–K3, made precise)

```
                 ┌──────────► completed      (after end time; by BM/receptionist)
                 │
  (create) ──► booked ──────► cancelled      (any time before start; reason: customer | salon_initiated; is_late computed)
                 │
                 ├──────────► no_show        (only at or after start time)
                 │
                 └──────────► rescheduled ──(link)──► new appointment in state booked
```

- **Terminal states:** `completed`, `cancelled`, `no_show`, `rescheduled`. Nothing leaves a terminal state (SC-15).
- **`rescheduled` is new on Day 2.** Day 1 said "rescheduled as a linked change" but listed only four states. Making it an explicit state is how the link is stored, and it keeps reschedules out of cancellation counts (H2). See §8 D2 — needs approval.
- **Late flag:** `is_late = (start_at − cancelled_at) < late_window`. It is computed and stored when the cancel happens, so later changes to the window don't rewrite history.

---

## 6. Hypotheses to validate (Day 1 H1–H9 + Day 2 additions H10–H12)

None of these is validated. Each has a **pass signal** decided **before** interviews so the result can't be bent afterwards. The target is 5 interviews (see §7); signals are written as "x of 5".

> **5 interviews give direction, not proof.** "3 of 5" tells us whether to keep going, change course, or dig deeper. It does not prove what most salons think. A hypothesis that passes is "supported so far", never "validated", and is re-checked with design partners later.

| ID | Hypothesis | Pass signal (decided in advance) | Fail / pivot signal | Interview Qs |
|---|---|---|---|---|
| H1 | Groups with 2–10 branches would use a scheduling tool **beside** their billing tool | ≥3 of 5 say they'd trial it without billing, and name what they'd keep billing in | ≥3 of 5 say "no billing = no deal" → revisit MVP boundary with founder | Q1, Q2 |
| H2 | Reschedules are done as cancel + rebook, and that hurts reports | ≥3 of 5 describe cancel + rebook today **and** say cancellation numbers are unreliable | Most already have a move action they trust | Q6 |
| H3 | Cross-branch stylists cause real double-bookings | ≥2 of 5 recall a specific clash in the last 3 months | No one recalls one → keep the check (it is cheap and safe) but drop it as a selling point | Q5 |
| H4 | Owners check branch workload before money | ≥3 of 5 name a workload measure (bookings, utilisation, who's idle) as their first Monday number | Most name sales first → summary leads with booked value (still labelled "not collected") | Q8 |
| H5 | Booked value gets mistaken for collected money | ≥2 of 5 can't say whether their "sales" number is received money | All clearly separate them → label still stays (K5) but it's not a differentiator | Q9 |
| H6 | Branch-limited access is a felt pain | ≥2 of 5 give a real example of someone seeing/changing another branch's data, or say they avoid giving access because of it | No examples → keep deny-by-default (safety), don't sell on it | Q4 |
| H7 *(Day 1, developer-proposed)* | A regular who visits a different branch gets an inconsistent result because the new stylist doesn't know their usual style (P6) | ≥2 of 5 describe this happening, or staff phoning the usual stylist to ask | Nobody describes it → style record (SC-29) moves to Later | Q11 |
| H8 *(Day 1, developer-proposed)* | Walk-ins who find a branch full are lost because staff can't quickly see free slots at other branches (P7) | ≥2 of 5 recall turning a walk-in away, or phoning other branches one by one, in the last month | Most already send walk-ins on easily, or get few walk-ins → slot search (SC-26, 27, 30) moves to Should | Q12 |
| H9 *(Day 1, developer-proposed)* | The same client ends up saved twice at different branches, splitting their history (P8) | ≥2 of 5 have found a client saved twice, or can't find a client from another branch | Nobody has → keep the phone rule (cheap and safe) but don't sell on it | Q13 |
| H10 *(new on Day 2)* | Front desk is a separate person from the branch manager in most 3+ branch salons | ≥3 of 5 have a dedicated receptionist at most branches | Mostly the manager books → receptionist role becomes Later | Q14 |
| H11 *(new on Day 2)* | Per-branch closures cause real wrong bookings (Differentiator 1) | ≥2 of 5 recall a booking on a closed day or a manual workaround (WhatsApp broadcast, blocking every stylist) | Nobody had the problem → drop as differentiator | Q10, Q15 |
| H12 *(new on Day 2)* | Owners would value an honest "branch reliability" view: late cancels, no-shows, salon-initiated cancels (Differentiator 2) | ≥3 of 5 rank it in their top 2 of the card sort (§7.4) | Ranked last by most → demote to Later | Q16 + card sort |

---

## 7. Interview plan and script (not yet conducted)

### 7.1 Gate before any contact
- ☐ **Founder approval** to contact anyone (live customer communication). *Requested by the developer from the founder on 2026-11-12; awaiting reply.*
- ☐ Founder approves the consent wording in §7.3.
- ☐ Agree where notes are stored. Notes use participant codes **P1–P5** only: no names, phone numbers, or customer details.
- ☐ Agree no recording unless the participant opts in on the call.

### 7.2 Who to talk to
5 sessions, 30–40 minutes each. Mix: at least 2 owners / ops managers (buyers), 2 branch managers or receptionists (daily users), 1 stylist who works at more than one branch. Profiles to recruit from are the design-partner profiles in [02-scope-and-risks.md §5](02-scope-and-risks.md#5-potential-early-design-partners-profiles-not-contacted).

### 7.3 Script

**Opening (2 min) — read as written**
> "Thanks for your time. I'm Mohamed, an intern at Webverse Arena. We're researching how multi-branch salons manage staff and appointments. I'm not selling anything today. There are no right answers; I want to hear about real recent events. I'll take notes without your name or any client details. Is it OK if I take notes? You can stop at any time or skip any question."

**Context (3 min)**
- Q0a. "How many branches do you run, and roughly how many staff per branch?"
- Q0b. "What's your role day to day?"

**Current tools (6 min)** — tests H1
- Q1. "Walk me through the software you use from opening to closing."
- Q2. "If your booking and billing were in separate tools, what would break?"
- Q3. "The last time you changed software, who suggested it, who tested it, and who paid?"

**Staff and branches (8 min)** — tests H3, H6, H10
- *(Ask first)* "Has anyone at one branch ever seen or changed something they shouldn't have?" **Only if yes:**
- Q4. "Tell me about a time someone at one branch saw or changed something they shouldn't have."
- Q5. "How often do stylists work at more than one branch?" *(Then ask)* "Have two bookings ever clashed?" **Only if yes:** "What happened the last time two bookings clashed?"
- Q14. *(new on Day 2)* "At your branches, who actually takes bookings — a receptionist, the manager, or the stylists?"

**Changes, cancellations, no-shows (7 min)** — tests H2, P1
- Q6. "Show me how you moved the last appointment. What did your reports show afterwards?"
- Q7. "How do you tell a late cancellation from a no-show today?"
- Q15. *(new on Day 2)* "When a stylist calls in sick in the morning, what happens to their bookings? Walk me through the last time."

**Closures (4 min)** — tests H11
- Q10. "Tell me about the last holiday or closure. How did you stop clients booking that day?"

**Numbers (5 min)** — tests H4, H5, H12
- Q8. "On Monday morning, what number do you look at first?"
- *(Ask first)* "What does your system show you as a day's sales?" Then:
- Q9. "When your system shows a day's sales, is that money already received?"
- Q16. *(new on Day 2)* "If you could see one thing about each branch every week that you can't see today, what would it be?"

**Clients across branches (4 min)** — tests H7, H8, H9 *(Day 1 questions, worded as in Day 1)*
- Q11. "When a regular client visits a different branch from usual, how does the new stylist know what they normally get? Tell me about the last time that happened."
- Q12. "When a walk-in arrives and you're fully booked, what do you do? Tell me about the last time. Did you send them to another branch?"
- Q13. "When a regular client visits a different branch, how does the front desk find their record? Have you ever found the same client saved twice?"

**Card sort (3 min)** — see §7.4

**Close (2 min).** Full script: 44 minutes (2 + 3 + 6 + 8 + 7 + 4 + 5 + 4 + 3 + 2). That is **over the 30–40 minutes promised to the founder**, so by default skip Q3 and Q16 (the card sort also tests H12). Time a practice run before the first real interview; if it is still over 40 minutes, also skip Q14 and ask only for the top 3 cards.
- "Is there anything I should have asked?"
- "Would you be open to looking at an early prototype in a few weeks? (No commitment.)" — *record yes/no only; no follow-up without founder approval.*

**Interviewer rules:** ask about **the last time** something happened, not "would you…". Don't describe our features before the card sort. Don't correct the participant. Write their words in quotes and our interpretation separately.

### 7.4 Card sort (tests H12 and the priority matrix)
Show 9 cards (text only, no screens). Ask: "Rank these by how much they'd help you this month."
1. Stop bookings when a branch is closed for a holiday
2. See which bookings need action when a stylist is absent
3. Stop one stylist being booked at two branches at once
4. Branch managers only see their own branch
5. Weekly branch report: late cancels, no-shows, salon-cancelled
6. Move an appointment without it counting as a cancellation
7. Find a free slot at another branch for a walk-in
8. A regular's usual style visible at every branch
9. One client record across all branches, found by phone

### 7.5 Findings template (fill **only** after real sessions)

| Participant | Role / branches | Date | H1 | H2 | H3 | H4 | H5 | H6 | H7 | H8 | H9 | H10 | H11 | H12 | Top 2 cards | Quote (anonymized) |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| P1 | | | | | | | | | | | | | | | | |
| P2 | | | | | | | | | | | | | | | | |
| P3 | | | | | | | | | | | | | | | | |
| P4 | | | | | | | | | | | | | | | | |
| P5 | | | | | | | | | | | | | | | | |

Mark each cell **S** (supports), **C** (contradicts), **–** (not discussed). A hypothesis only counts as supported if it meets the §6 pass signal.

---

## 8. Decisions needed (D1–D5 proposals; D6–D7 approved)

**Status (2026-11-14):** **D6 and D7 approved** by Razeen (reply: "Approved", reported by the developer). **D1–D5:** requested 2026-11-12, awaiting reply.

| # | Proposal | Why | Alternative | Owner |
|---|---|---|---|---|
| D1 | Add a **receptionist** role: book / reschedule / cancel / mark no-show for assigned branches; cannot edit staff, shifts, hours or closures | Today's mission names the receptionist; giving front desk full manager rights widens access for no reason | Receptionist = branch manager permissions (simpler, less safe) | Mentor |
| D2 | Add explicit state **`rescheduled`** with `rescheduled_to_id` / `rescheduled_from_id` | Implements Day 1's "linked change" without inflating cancellations | Edit time in place + audit log (simpler, but the report can't count reschedules easily) | Mentor |
| D3 | Cross-org access returns **404**; same-org, wrong-branch returns **403** | 404 hides whether another tenant's record exists; 403 inside the org is clearer for staff | 404 for both (hides more, harder to debug) | Mentor |
| D4 | Late window is one **org-level** setting, default 24 h (S4: 62% of cancels are < 24 h) | Simple, testable | Per-branch or per-service windows → Later | Founder |
| D5 | A new closure or absence **never** auto-cancels existing bookings; they go to "Needs action" | Auto-cancel without telling the customer is worse than a visible list; customer messaging is out of scope | Block saving the closure until bookings are cleared | Mentor |
| D6 | **Cross-branch slot search (K9):** any booking user may *search* free/busy times at every branch in the organization (no customer names, phones or booked value). A receptionist or branch manager may *book* a walk-in into a free slot at another branch **through the search only**; afterwards that booking shows to them as busy only (SC-26, SC-30) | Day 1 puts the front desk search in the MVP (P7). It is an exception to "staff see only their own branches" (K4), so it should be approved, not assumed | Search only: staff tell the client which branch is free, and that branch's own staff make the booking (no writes into another branch) | Founder |
| D7 | **Customers are shared across the organization (K7, K8):** one record per phone number; any branch user can find a customer by exact phone number; stylists see the text style record only for customers on their own schedule (SC-28, SC-29) | P8 (no duplicates) and P6 (style follows the client) both need one shared record | Customers kept per branch (stricter isolation, but duplicates return and style notes don't travel) | Founder |

---

## 9. How to verify this document
1. Count scenarios in §4 and check the type column: at least 12 total and at least 5 marked **N** or **E** (run `python "E:/webverse files/claude/salon/day-02/scripts/check_day02_docs.py"`).
2. Pick 3 scenarios and check that the expected outcome could be a pass/fail test (a state, an error code, or a count).
3. Check §6 has a pass signal **and** a fail signal for every hypothesis, and that none says "validated" or "confirmed".
4. Check §0 against Day 1 §8: K1–K9 match Day 1 (K7–K9 were added after Day 1's 2026-11-12 update); new items appear only in §8 as proposals.
5. Check §6 and §7.3 against Day 1: H7–H9 and Q11–Q13 mean the same here as in Day 1; Day 2's own items are H10–H12 and Q14–Q16.
