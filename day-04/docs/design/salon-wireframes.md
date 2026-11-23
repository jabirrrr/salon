# Salon MVP — Low-fidelity wireframes (Day 4)

| Field | Value |
|---|---|
| Project | Multi-Branch Salon Management MVP (fictional "Demo Salon Co.") |
| Day / phase | Day 4 — Design & Architecture (no feature code) |
| Date | 2026-11-20 |
| Based on | `day-03/docs/prd/salon-mvp-prd-v1.md` (content version 2.0). D1–D7 approved by Razeen on 2026-11-14; D8–D15 and the OQ defaults: **approval reported by the developer on 2026-11-20, evidence pending** (Razeen's written reply to be attached) |
| Status | **Draft — awaiting founder sign-off (§12) before any implementation** |
| Fidelity | Low: boxes, labels and rules only. No colours, fonts or final copy |
| Data | Every name, phone number and booking is fictional and taken from the PRD §30 seed (reference week 23–29 Nov 2026; `+91 90000 000xx` range) |

## 0. How to read this document

- Each screen has: **purpose**, **who can open it**, a **desktop** wireframe, a **mobile (375 px)** wireframe where the brief asks for one, the **fields and rules**, the **states** (empty, loading, error), and the **PRD links**.
- Error names in `CAPS` come from PRD §12 (or are new proposals listed in `docs/architecture/salon-api-contracts.md` §3). Staff see a plain sentence first and the error name in small text.
- Times are always **branch-local** on screen; the server stores UTC (PRD §11).
- Roles: **O** Owner · **BM** Branch manager · **R** Receptionist · **ST** Stylist. Customers never sign in (they use the simulated WhatsApp door, PRD §22).

### Screen and flow index

| # | Screen / flow | Desktop | Mobile | Roles | PRD source |
|---|---|---|---|---|---|
| W1 | Sign-in | ✔ | ✔ | All staff | §21.1 |
| W1b | First sign-in: choose a new password | ✔ (same card) | ✔ | Staff added by the owner or a branch manager | §21.1, audit M10/R3 |
| W2 | First-run onboarding checklist | ✔ | ✔ | O | §21.2–21.7 (new grouping) |
| W3 | Organization and branch selector | ✔ | ✔ | All staff | §6, §21.0 |
| W4 | Staff and services setup | ✔ | — | O; BM (staff at own branch, R-1) | §21.4, §21.5 |
| W5 | Working hours: branch hours, shifts, closures, absences | ✔ | — | O, BM | §21.2, §21.3, §21.6, §21.7 |
| W6 | Branch calendar (day view) | ✔ | ✔ | O, BM, R | §21.8 |
| W7 | Appointment creation (booking) | ✔ | ✔ (step by step) | O, BM, R | §21.9, §21.10 |
| W8 | Appointment detail and cancellation | ✔ | ✔ (cancel dialog is one frame for both) | O, BM, R | §21.11, §8 |
| W9 | Reschedule flow | ✔ | ✔ | O, BM, R | §8, §10 |
| W10 | Needs action list | ✔ | — | O, BM, R | §21.12 |
| W11 | Stylist schedule (phone page) | — | ✔ | ST | §21.15, D14 |
| W12 | Access denied / not found | ✔ (same card, centred) | ✔ | All staff | §21.18, D3 |

12 named screens and flows (brief minimum: 7). Mobile layouts are given for sign-in, the selector, the calendar, **booking**, detail/cancel, reschedule and the stylist page.

### Navigation map

```mermaid
flowchart LR
  W1[W1 Sign-in] -->|owner, first time| W2[W2 Onboarding checklist]
  W1 -->|first sign-in, one-time password| W1b[W1b New password]
  W1b --> W6
  W1 -->|O, BM, R| W6[W6 Branch calendar]
  W1 -->|ST| W11[W11 Stylist schedule]
  W2 --> W4[W4 Staff and services]
  W2 --> W5[W5 Working hours]
  W3[W3 Branch selector] --> W6
  W6 -->|free cell / + Book| W7[W7 Booking]
  W6 -->|click booking| W8[W8 Detail and cancel]
  W8 --> W9[W9 Reschedule]
  W6 --> W10[W10 Needs action]
  W10 --> W8
  W6 -.->|branch not assigned| W12[W12 Access denied]
```

---

## W1. Sign-in

**Purpose:** start a staff session. **Who:** anyone not signed in.

Desktop:
```text
+------------------------------------------------------------------+
|                         Demo Salon Co.                           |
|                                                                  |
|            Email     [ bm.north@example.test        ]            |
|            Password  [ ••••••••••                   ]            |
|                                                                  |
|                          [  Sign in  ]                           |
|                                                                  |
|            Prototype · fictional data only                       |
+------------------------------------------------------------------+
```

Mobile (375 px):
```text
+-----------------------------------+
| Demo Salon Co.                    |
|                                   |
| Email                             |
| [ st2@example.test              ] |
| Password                          |
| [ ••••••••                      ] |
|                                   |
| [          Sign in             ]  |
|                                   |
| Prototype · fictional data only   |
+-----------------------------------+
```

| Element | Rule |
|---|---|
| Email | Required; stored and compared lower-case |
| Password | Required; checked against a bcrypt hash |
| Sign in | Disabled while the request runs (no double submit) |

**States:** wrong email *or* password → one message, "Email or password is not correct" (does not reveal which). Inactive membership → same message. Session expired on any page → back here with "Please sign in again".
**After sign-in:** anyone still using a one-time password → **W1b first**; owner with an unfinished setup → W2; O, BM, R → W6 for their first accessible branch; ST → W11.
**Design note:** the session keeps **only the user id**; role and branches are re-read on every request (PRD audit fix A5). PRD §21.1 still says the session stores role and branches — flagged for correction in `salon-architecture.md` §11.
**W1b — first sign-in: choose a new password** (anyone added by the owner or their branch manager; audits M10, R3):
```text
+-----------------------------------+
| Welcome, ST2                      |
| Please choose your own password.  |
| One-time password you were given  |
| [ ••••••••••••                  ] |
| New password                      |
| [ ••••••••••••                  ] |
| Again                             |
| [ ••••••••••••                  ] |
| At least 12 characters.           |
| [        Save and continue      ] |
+-----------------------------------+
```
Until this is done, every other screen sends the person back here (the server answers `403` with `password_change_required` to other requests). A wrong one-time password shows "That isn't the one-time password you were given." (`422 VALIDATION_FAILED`, counted like a failed sign-in) — it does **not** sign the person out (audit R3).

**PRD:** US-02, US-14 · AC-03 · NFR-05.

---

## W2. First-run onboarding checklist (owner)

**Purpose:** guide the owner through the minimum setup before the front desk can book. There is **no public sign-up**: the organization and the owner account are created by the seed (subscriptions and self-service sign-up are out of scope).
**Who:** Owner. Shown after sign-in while any step is incomplete; reachable later from the menu.

Desktop:
```text
+--------------------------------------------------------------------------+
| Welcome, Owner · Demo Salon Co.                         Setup 3 of 6 done|
+--------------------------------------------------------------------------+
| [✔] 1. Organization settings   late-cancel window 24 h · horizon 14 d    |
| [✔] 2. Branches                3 branches (North, Central, South)        |
| [✔] 3. Opening hours           set for 3 of 3 branches                   |
| [ ] 4. Services                0 services            [ Add services → ]  |
| [ ] 5. Staff and branch access 1 user (you)          [ Add staff →    ]  |
| [ ] 6. Stylist shifts          0 shifts              [ Add shifts →   ]  |
+--------------------------------------------------------------------------+
| Booking is switched on when steps 2–6 are done.        [ Skip for now ]  |
+--------------------------------------------------------------------------+
```

Mobile (375 px):
```text
+-----------------------------------+
| Setup · 3 of 6 done               |
| [✔] Organization settings         |
| [✔] Branches (3)                  |
| [✔] Opening hours                 |
| [ ] Services            [ Add > ] |
| [ ] Staff and access    [ Add > ] |
| [ ] Stylist shifts      [ Add > ] |
+-----------------------------------+
```

| Element | Rule |
|---|---|
| Step status | Computed from data (e.g. "services ≥ 1"), never stored as a flag |
| Step 6 | Needs at least one stylist with a shift at one branch |
| Skip for now | Goes to W6; the day view then shows "No stylists on shift" until step 6 is done |

**States:** all done → the checklist disappears and the menu item reads "Setup ✔".
**PRD:** US-01, US-02, US-03 · §21.2–21.7.

---

## W3. Organization and branch selector

**Purpose:** show which organization the user is in and switch between the branches they may access. The organization is **shown, never chosen**: in the MVP each user belongs to exactly one organization (one membership), so there is nothing to select and no organization id is ever sent by the browser (PRD §38.0).
**Who:** all staff. It sits in the header of every staff screen.

Desktop (header):
```text
+--------------------------------------------------------------------------+
| Demo Salon Co.  |  Branch [ North     v ]  |  O1 (Owner)   [Sign out]    |
+--------------------------------------------------------------------------+
                     +------------------------+
                     | North       ✔ current  |
                     | Central                |   <- owner: all branches
                     | South                  |      others: only their branch_access
                     +------------------------+      (BM-North sees North only)
```

Mobile (header + bottom sheet):
```text
+-----------------------------------+
| ☰  Demo Salon Co.     North  v    |
+-----------------------------------+
| ...                               |
+-----------------------------------+
| Choose branch                     |
| (•) North                         |
| ( ) Central                       |
| ( ) South                         |
|                       [ Done ]    |
+-----------------------------------+
```

| Element | Rule |
|---|---|
| Organization name | From the server (`GET /api/auth/me`); display only |
| Branch list | `GET /api/branches` returns only accessible branches (owner: all; others: their `branch_access` rows) |
| Choice memory | The last branch is remembered in the browser for convenience only; the server re-checks access on every request |

**States:** user with **no** branch access (not owner) → "You have no branches yet. Ask the owner to give you access." and no calendar. A branch removed from the user's access while they are on its page → next request returns `403` → W12.
**PRD:** §6, D3, US-02 AC-02.2.

---

## W4. Staff and services setup (owner; branch manager for own-branch staff)

**Purpose:** add services (with duration and price) and staff (with one role and branch access).
**Who:** Owner: services and all staff. Branch manager: staff at their **own branch only** (can add receptionists and stylists, never owners or branch managers); services are read-only for them because they are shared by every branch (decision R-1, 2026-11-20).

Services (desktop):
```text
+--------------------------------------------------------------------------+
| Services                                             [ + Add service ]   |
+--------------------------------------------------------------------------+
| Name             Duration  Buffer  Price   On WhatsApp  Active           |
| Haircut          45 min    0 min   ₹ 400   Yes          Yes   [Edit]     |
| Hair colour      120 min   0 min   ₹ 1,800 Yes          Yes   [Edit]     |
| Bridal makeup    180 min   0 min   ₹ 6,000 No           Yes   [Edit]     |
+--------------------------------------------------------------------------+
| Add / edit service                                                       |
| Name [ Haircut        ]  Duration [ 45 ] min   Buffer [ 0 ] min          |
| Price ₹ [ 400 ]   [x] Bookable on WhatsApp            [Cancel] [Save]    |
+--------------------------------------------------------------------------+
```

Staff (desktop):
```text
+--------------------------------------------------------------------------+
| Staff                                                  [ + Add staff ]   |
+--------------------------------------------------------------------------+
| Name        Email                    Role            Branches     Active |
| BM-North    bm.north@example.test    Branch manager  North        Yes    |
| R-Central   r.central@example.test   Receptionist    Central      Yes    |
| ST2         st2@example.test         Stylist         North,Central Yes   |
+--------------------------------------------------------------------------+
| Add / edit staff                                                         |
| Name [ ST2 ]  Email [ st2@example.test ]                                 |
| Role (•) Stylist ( ) Receptionist ( ) Branch manager ( ) Owner           |
| Branch access [x] North [x] Central [ ] South                            |
| One-time password [ ••••••••••••      ] (they change it at first sign-in)|
| Active [x]                                          [Cancel] [Save]      |
+--------------------------------------------------------------------------+
```

| Field | Rule (PRD) |
|---|---|
| Service name | Unique in the organization (PRD §24.9); 1–60 characters *(new, proposed — F8)* |
| Duration | 5–600 minutes (§24.9) |
| Buffer | ≥ 0 minutes (PRD); upper limit 60 *(new, proposed — F8)*; *Should* |
| Price | ≥ 0, whole rupees in the UI; shown as **booked value**, never as revenue |
| Staff email | Unique across all organizations, stored lower-case |
| Role | Exactly one: Owner, Branch manager, Receptionist, Stylist |
| Branch access | Required for BM, R and ST; for a stylist it also means "may have shifts here" |
| Active | Unticking a stylist puts their future bookings into Needs action (W10); nothing is deleted |

**Actions:** editing a price never changes existing bookings (`price_at_booking` is a copy). There is **no Delete** button (PRD AC-12).
**States:** duplicate email → "This email is already used." Empty list → "No services yet — add the first one."
**PRD:** US-02, US-24 · §21.4, §21.5 · C4 (deactivation is Must).

---

## W5. Working hours: branch hours, stylist shifts, closures and absences

**Purpose:** define when a branch is open and when each stylist works where, plus whole-day closures and absences.
**Who:** Owner (all branches); Branch manager — **everything on this screen for their own branch**: opening hours, closures, shifts and absences (decision R-1, 2026-11-20).

Branch hours and closures (desktop, owner or this branch's manager):
```text
+--------------------------------------------------------------------------+
| Opening hours                                    Branch [ Central v ]    |
+--------------------------------------------------------------------------+
| Mon  [ ] Closed                        Fri  [x] Open  [10:00] – [20:00]  |
| Tue  [x] Open  [10:00] – [20:00]       Sat  [x] Open  [10:00] – [20:00]  |
| Wed  [x] Open  [10:00] – [20:00]       Sun  [x] Open  [10:00] – [20:00]  |
| Thu  [x] Open  [10:00] – [20:00]                         [Save hours]    |
+--------------------------------------------------------------------------+
| Closures (whole days)                                 [ + Add closure ]  |
| Diwali (test label)  Mon 30 Nov – Tue 1 Dec  2 bookings* → Needs action  |
|                                                            [Withdraw]    |
+--------------------------------------------------------------------------+
```

Stylist shifts (desktop, owner or BM):
```text
+--------------------------------------------------------------------------+
| Shifts for ST2 at  Branch [ North v ]                                    |
+--------------------------------------------------------------------------+
| Day   Start   End        (editable: North only)                          |
| Tue   10:00   19:00                                                      |
| Wed   10:00   19:00                                                      |
| Thu   10:00   19:00                                                      |
| [+ Add row]                                        [Cancel] [Save]       |
+--------------------------------------------------------------------------+
| Other branches (read only): Central Fri, Sat, Sun 10:00–19:00            |
+--------------------------------------------------------------------------+
| ✖ Overlaps ST2's Friday shift at Central (10:00–19:00). (SHIFT_OVERLAP)  |
+--------------------------------------------------------------------------+
| Absences   ST1  Fri 27 Nov – Fri 27 Nov  Sick     [ + Add absence ]      |
+--------------------------------------------------------------------------+
```

| Rule | Error |
|---|---|
| A shift must sit inside the branch's opening hours that weekday | `SHIFT_OUTSIDE_BRANCH_HOURS` |
| One stylist cannot have overlapping shifts at two branches | `SHIFT_OVERLAP` |
| A shift only at a branch in the stylist's branch access | `STAFF_NOT_ASSIGNED_TO_BRANCH` *(new, proposed)* |
| Save replaces this stylist's rows **at the chosen branch only**, all or none. Rows at other branches are shown read only and never changed (audit A2) | — |
| A branch manager can choose only their own branches here | `403` |
| Closures and absences are whole days; closures are withdrawn, never deleted | — |
| Editing hours, shifts or access that leaves a booking outside them → saved with a warning naming the bookings; they appear in Needs action (audit fix C1) | — |

\* *These two are seed rows **B01 and B02** (PRD §30.7, "Next week (closure test)"), booked before the closure was added (audit R1).*

**States:** BM opening another branch's shifts → `403` (W12). Saving a closure over existing bookings → "2 bookings are affected. They are listed in Needs action."
**PRD:** US-01, US-03, US-12, US-13 · AC-03, AC-06 · BR-026.

---

## W6. Branch calendar (day view)

**Purpose:** the front desk's main screen: one branch, one day, one column per stylist on shift.
**Who:** O (all branches), BM and R (their branches).

Desktop:
```text
+------------------------------------------------------------------------------+
| Branch [ North v ]  ◀ Thu 26 Nov ▶  [Today]  [Needs action (0)]  [+ Book]    |
+------------------------------------------------------------------------------+
| Time  | ST2 (North 10:00–19:00)                                              |
| 10:00 | ░ free                                                               |
| 14:30 | ■ Ravi (walk-in) · Haircut · booked · Desk                           |
| 15:15 | ■ Karthik · Haircut · booked · WhatsApp                              |
| 16:00 | ░ free                                                               |
| 19:00 | ▒▒ ST2 off shift (branch open until 20:00) ▒▒                        |
| 20:00 | ▒▒ closed ▒▒                                                         |
+------------------------------------------------------------------------------+
| [x] Hide cancelled and moved bookings      Legend: ■ booked  ✔ completed     |
+------------------------------------------------------------------------------+
```

Mobile (375 px) — agenda list, one stylist at a time:
```text
+-----------------------------------+
| ☰ North v          [ + Book ]     |
| ◀  Thu 26 Nov  ▶     [Today]      |
| Stylist: [ ST2 v ]  (1 on shift)  |
+-----------------------------------+
| 10:00–14:30  free         [Book]  |
| 14:30–15:15  ■ Ravi (walk-in)     |
|              Haircut · Desk       |
| 15:15–16:00  ■ Karthik            |
|              Haircut · WhatsApp   |
| 16:00–19:00  free         [Book]  |
+-----------------------------------+
| Needs action (0)                  |
+-----------------------------------+
```

| Element | Rule |
|---|---|
| Columns (desktop) / stylist picker (mobile) | Stylists with a shift at this branch that day, not absent, active |
| "Unassigned / needs action" column | Booked appointments of a stylist who is absent, deactivated or no longer on shift that day. Shown so they never vanish; each opens W8 to move or cancel (audit round 3) |
| Shading | Off shift and closed time are shaded and not clickable; a whole closed day shows "Closed: Diwali (test label)" |
| Block | Customer display name, service, state word, source (Desk / WhatsApp). State is never shown by colour alone |
| Bookings made at this branch by staff of another branch (slot search, D6) | Shown in full to this branch's staff; shown as "Busy" to the booker if they lack access here |
| Hide cancelled/moved | On by default: only `booked` and `completed` |
| Free cell / [Book] | Opens W7 with branch, stylist, date and time filled in |

**States:** loading → "Loading…" in the grid; no stylists on shift → "No stylists on shift at North today."; branch not accessible → W12.
**PRD:** US-22, US-24 · §14 · AC-03.

---

## W7. Appointment creation (booking)

**Purpose:** book a customer for a service with a stylist at a branch, finding the customer by phone first so no duplicate is created.
**Who:** O, BM, R at their branches; at another branch only via a slot from the search (server-stored, single-use `slot_token`, D6).

Desktop (one form):
```text
+--------------------------------------------------------------------------+
| New booking                                            Branch: North     |
+--------------------------------------------------------------------------+
| 1. Customer   Phone [ 90000 00001      ] [ Find ]                        |
|               ✔ Asha · customer since front desk (North)                 |
|               — not found? —  Name [            ] [ Create customer ]    |
| 2. Service    [ Haircut (45 min) v ]                                     |
| 3. Stylist    [ ST2 v ]    Date [ Thu 26 Nov ]   Time [ 15:30 ]          |
|               Ends 16:15 (branch time, North)                            |
|               [ Find next free times ]  ← opens slot search (§21.10)     |
| Note (optional) [                                              ]         |
|                                               [ Cancel ]  [ Book ]       |
+--------------------------------------------------------------------------+
| ✖ ST2 already has a booking 15:15–16:00. (STAFF_CONFLICT)                |
|   Next free at North: 16:00 ST2 · 16:45 ST2  [ Use 16:00 ]               |
+--------------------------------------------------------------------------+
```

Mobile (375 px) — the same form split into 4 short steps (prices on step 2 are booked values, not collected money):
```text
Step 1 of 4                        Step 2 of 4
+-----------------------------------+ +-----------------------------------+
| ← New booking · North             | | ← Service                         |
| Customer phone                    | | ( ) Haircut         45 min ₹400   |
| [ 90000 00001                   ] | | ( ) Hair colour    120 min ₹1,800 |
| [          Find               ]   | | ( ) Bridal makeup  180 min ₹6,000 |
| ✔ Asha                            | |                                   |
|   customer since front desk       | |                                   |
| [          Next →             ]   | | [          Next →             ]   |
+-----------------------------------+ +-----------------------------------+
Step 3 of 4                        Step 4 of 4
+-----------------------------------+ +-----------------------------------+
| ← Stylist and time                | | ← Check and book                  |
| Stylist [ ST2 v ]                 | | Asha                              |
| Date    [ Thu 26 Nov v ]          | | Haircut · 45 min                  |
| Free times:                       | | ST2 · North                       |
| [16:00] [16:45] [17:30] [18:15]   | | Thu 26 Nov, 16:00–16:45           |
| Note (optional) [               ] | | Booked value ₹400 (not collected) |
| [          Next →             ]   | | [          Book               ]   |
+-----------------------------------+ +-----------------------------------+
```

Mobile — new customer and error states (audit B13):
```text
Step 1b — phone not found              Step 4 — slot just taken
+-----------------------------------+ +-----------------------------------+
| ← New booking · North             | | ← Check and book                  |
| Customer phone                    | | ✖ Sorry, 16:00 was just taken     |
| [ 90000 00009                   ] | |   (STAFF_CONFLICT)                |
| No customer with this number.     | | Other free times with ST2:        |
| Name                              | | [16:45] [17:30] [18:15]           |
| [ Arun                          ] | | [    Pick another time        ]   |
| [      Create customer        ]   | |                                   |
+-----------------------------------+ +-----------------------------------+

Step 1 — duplicate phone               Step 3 — no free times
+-----------------------------------+ +-----------------------------------+
| ← New booking · North             | | ← Stylist and time                |
| ✖ 90000 00003 already belongs     | | Date [ Thu 26 Nov v ]             |
|   to Karthik (DUPLICATE_PHONE)    | | No free times for Haircut         |
| [     Use Karthik →           ]   | | with ST2 on this day.             |
|                                   | | [   Choose another day        ]   |
|                                   | | [   Any stylist               ]   |
+-----------------------------------+ +-----------------------------------+
```

| Element | Rule (PRD §9.2 check order) |
|---|---|
| Phone | Normalised to digits-only E.164 (`+919000000003`); exact match only; no name search |
| Create customer | Only if not found; a duplicate returns `DUPLICATE_PHONE` and offers the existing customer |
| Service | Active services of the organization |
| Stylist | Active stylists with access to this branch |
| Date/time | Branch-local; 15-minute steps; not in the past (`START_IN_PAST`) |
| Ends | Read-only: start + duration (+ buffer for the block) |
| Free times (mobile) | From `GET /api/slots` — the same search the desktop uses; a snapshot, so a slot can still be taken |
| Book | Sends one request; disabled after the first tap; the server runs checks 1–7 and the database constraint decides any race |

**Errors shown (first failing rule only):** `START_IN_PAST`, `BRANCH_CLOSED` (with closure name), `OUTSIDE_BRANCH_HOURS`, `STAFF_ABSENT`, `STAFF_NOT_ON_SHIFT_AT_BRANCH`, `STAFF_CONFLICT` (with the clashing time and next free times), `CUSTOMER_CONFLICT` *(new, OQ-19)*, `DUPLICATE_PHONE`, `403`. The form keeps everything filled in after an error.
**Success:** back to W6 with the new block highlighted; message "Booked: Asha, Haircut, ST2, 16:00–16:45". *(Asha, not Karthik: Karthik already holds N04 at 15:15, so booking him at 15:30 would hit `CUSTOMER_CONFLICT` — audit round 3.)*
**PRD:** US-04–US-08, US-17, US-23 · AC-01, AC-02, AC-09.

---

## W8. Appointment detail and cancellation

**Purpose:** see one booking with its history, and cancel, mark no-show, mark completed, or start a reschedule.
**Who:** O; BM and R at the booking's branch. A stylist sees their own bookings read-only on W11.

Desktop:
```text
+--------------------------------------------------------------------------+
| Appointment · booked                                    North · WhatsApp |
+--------------------------------------------------------------------------+
| Customer   Karthik            Service  Haircut (45 min)                  |
| Stylist    ST2                When     Thu 26 Nov, 15:15–16:00           |
| Booked value ₹400 (not collected)                                        |
+--------------------------------------------------------------------------+
| [ Reschedule ]  [ Cancel booking ]  [ No-show ]  [ Completed ]           |
+--------------------------------------------------------------------------+
| History                                                                  |
| Thu 26 Nov 13:52  created (booked) · WhatsApp · by WhatsApp bot          |
+--------------------------------------------------------------------------+
```

Cancel dialog (desktop and mobile):
```text
+-----------------------------------+
| Cancel this booking?              |
| Karthik · Haircut · Thu 15:15     |
|                                   |
| Who asked to cancel?              |
| (•) Customer                      |
| ( ) Salon (closure, absence, …)   |
|                                   |
| ⚠ Less than 24 h before start:    |
|   will be recorded as LATE        |
|                                   |
| Note (optional) [               ] |
|                                   |
| [ Keep booking ] [ Cancel it ]    |
+-----------------------------------+
```

| Button | Shown when | Rule | Error |
|---|---|---|---|
| Cancel booking | `booked` and start not passed | Reason required: `customer` or `salon_initiated`; late if customer cancels inside `late_cancel_window_hours` (default 24, D4); salon cancellations are never late | `CANCEL_AFTER_START`, `INVALID_STATE_TRANSITION` |
| No-show | `booked` and start passed | — | `TOO_EARLY_FOR_NO_SHOW` |
| Completed | `booked` and end time passed (`now ≥ end_at`, PRD §8) | Triggers one feedback request if the customer opted in (C6) | `TOO_EARLY_TO_COMPLETE` |
| Reschedule | `booked` and start not passed | Opens W9 | `MOVE_AFTER_START` |

**States:** final states (`cancelled`, `no_show`, `completed`, `rescheduled`) show no action buttons, only history — "Final states never change" (PRD §8). If someone else changed the booking a moment earlier → `INVALID_STATE_TRANSITION`: "This booking was just changed by someone else. Refresh to see it."
**Late-flag preview:** the dialog shows the warning from branch-local times, but the **server** decides `is_late` at the moment it saves.
**PRD:** US-09, US-10, US-11 · AC-04, AC-05 · §8.

---

## W9. Reschedule flow

**Purpose:** move a booking to a new time or stylist. The old booking becomes `rescheduled` (final) and a new `booked` appointment is linked to it — never edited in place.

Desktop:
```text
+--------------------------------------------------------------------------+
| Reschedule · Karthik · Haircut                                           |
| From: Thu 26 Nov 15:15–16:00 · ST2 · North                               |
+--------------------------------------------------------------------------+
| To:  Stylist [ ST2 v ]   Date [ Thu 26 Nov ]   Time [ 15:30 ]            |
|      Ends 16:15                                                          |
| Who asked to move it?  (•) Customer  ( ) Salon       Note [           ]  |
|                                          [ Back ]  [ Move booking ]      |
+--------------------------------------------------------------------------+
```

Mobile:
```text
+-----------------------------------+
| ← Reschedule                      |
| From Thu 15:15 · ST2              |
| Stylist [ ST2 v ]                 |
| Date    [ Thu 26 Nov v ]          |
| Free times:                       |
| [15:30] [16:00] [16:45]           |
| Who asked? (•) Customer ( ) Salon |
| Note (optional) [               ] |
| [       Move booking          ]   |
+-----------------------------------+
```

| Rule | Detail |
|---|---|
| Only before the start time | Once a booking has started it cannot be moved (`MOVE_AFTER_START`); it ends as completed or no-show (PRD §8) |
| Same checks as a new booking | §9.2 checks 1–7; the booking being moved is ignored in the conflict check (audit fix A9) |
| One transaction | old → `rescheduled`, new row `booked` with `rescheduled_from_id`, two history events — all saved or none |
| Same price | `price_at_booking` copied from the old booking |
| Same branch | The new time and stylist must be at the same branch; to change branch, cancel and book again (audit M7) |
| New booking's label | Source **Desk**, created by the staff member who moved it — also when the old booking came from WhatsApp (audit M3) |
| Who asked | Required: `customer` or `salon_initiated` (PRD §24.14); an optional note is kept separately |

**PRD:** US-10 · AC-04 · §8, §10.

---

## W10. Needs action list

**Purpose:** list `booked` appointments that a closure, absence, deactivation, or an edit to hours/shifts/access has left impossible — so a person decides (move or cancel). Nothing is cancelled automatically (D5).

```text
+--------------------------------------------------------------------------+
| Needs action                     Branch [ Central v ]        2 items     |
+--------------------------------------------------------------------------+
| Tue 1 Dec 11:00  Karthik  Haircut  ST1  Desk      Branch closed: Diwali  |
|                                              [ Move ] [ Cancel ]         |
| Tue 1 Dec 12:00  Ravi     Haircut  ST1  WhatsApp  Branch closed: Diwali  |
|                                              [ Move ] [ Cancel ]         |
+--------------------------------------------------------------------------+
```

*These are seed rows **B01 and B02** (PRD §30.7, "Next week (closure test)"): booked before the Central closure was added, so they appear here and stay `booked` (audit R1).* "Cancel" pre-selects reason **Salon** (never late). Empty state: "Nothing needs action at Central."
**PRD:** US-12, US-13 · AC-06 · BR-026 · C1.

---

## W11. Stylist schedule (phone page)

**Purpose:** a stylist sees their own week across branches on their phone. Not an installed app (D14).

```text
+-----------------------------------+
| My schedule · ST2       [Sign out]|
| ◀  Week of 23 Nov  ▶              |
+-----------------------------------+
| Thu 26 Nov · North                |
| 14:30  Ravi (walk-in) · Haircut   |
| 15:15  Karthik · Haircut          |
|        Note: skin fade #1,        |
|        scissor top 3 cm           |
+-----------------------------------+
| Fri 27 Nov · Central              |
| 14:00  Karthik · Haircut          |
| …  (rest of the week)             |
+-----------------------------------+
```

No phone numbers are shown. Read-only for bookings; style notes per PRD §21.15.
**PRD:** US-15, US-28 · D14 · NFR-07.

---

## W12. Access denied / not found

```text
+-----------------------------------+
| You don't have access to          |
| Central.                          |
|                                   |
| Ask the owner if you need it.     |
| [ Back to North ]                 |
+-----------------------------------+
```

`403` (same organization, branch not allowed) shows this page and is logged. A record from another organization, or one that does not exist, shows "Not found" (`404`) — the page never says which (D3).

---

## Accessibility and layout rules (all screens)

- Every control has a visible label; state is never shown by colour alone (a word or symbol is always present).
- Tap targets at least 44 × 44 px on phones; no horizontal scrolling at 375 px.
- Buttons that send data are disabled until the reply arrives.
- Money is always labelled **"booked value (not collected)"** — never "revenue" or "sales".

## How to verify these wireframes (developer checklist)

1. For each of W1–W12, find its PRD source in the index and confirm the roles match PRD §6.
2. Walk the **Thursday story** on paper with seed people only: Karthik's 15:15 booking at North (N04, made on WhatsApp) appears on BM-North's W6 → BM-North opens it (W8) → at 14:00 Karthik phones to cancel (1 h 15 min before 15:15, inside the 24 h window), so BM-North cancels with reason Customer → it is recorded as **late** → the 15:15 slot is free again on W6. *(A practice walk-through: in the seed, N04 ends as completed.)* Customers cannot cancel on WhatsApp (OQ-9), and R-Central cannot cancel at North (no access).
3. Check that no screen offers **Delete**, an organization picker, or a revenue figure.
4. Show the mobile booking steps (W7) to one person on a phone-sized screen and time how long a booking takes (target from PRD M-measures).
