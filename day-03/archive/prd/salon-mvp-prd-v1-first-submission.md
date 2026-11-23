# Product Requirements Document: Multi-Branch Salon Management MVP

## Document control

| Field | Value |
|---|---|
| Document ID | SALON-PRD-001 |
| Product | Multi-Branch Salon Management SaaS (prototype) |
| Version | 1.0 (draft) |
| Status | **Draft — awaiting founder sign-off (§19).** Not yet approved |
| Author | Mohamed Jabir, Developer Intern (prepared with AI assistance) |
| Approver | Razeen, Founder |
| Created | 2026-11-16 |
| Last updated | 2026-11-17 |
| Related documents | [01-market-and-buyer-research.md](../../../day-01/research/01-market-and-buyer-research.md) · [02-workflows-and-validation-plan.md](../../../day-02/research/02-workflows-and-validation-plan.md) (K1–K9, SC-01–SC-30, D1–D7) · [02-scope-and-risks.md](../../../day-02/research/02-scope-and-risks.md) (Must/Should/Later, T1–T3, B1–B3) |
| Diagrams | Figure 1 booking lifecycle (§8), Figure 2 booking flow (§9.2), Figure 3 concurrency (§10), Figure 4 end-to-end system flow (Appendix C) — files in `day-03/docs/diagrams/` |
| Companion document | [salon-user-stories-and-acceptance.md](../../docs/prd/salon-user-stories-and-acceptance.md) (US-01 to US-22, Given/When/Then) |

## Executive summary

Salon groups operating 2–10 branches rely on booking tools designed for a single location. As a result, stylists who work across branches are double-booked, branch-specific closures are not enforced, cancellations and reschedules are not reliably recorded, and staff access cannot be limited to the branches they work in.

This document specifies a 10-day prototype that addresses these gaps for a single salon organization. The prototype provides branch and staff setup, role-based access scoped to branches, customer records, and appointment booking with server-side conflict prevention, explicit cancellation and rescheduling states, and a weekly operational summary. Payments, point-of-sale, voice booking and mobile apps are explicitly out of scope (§4).

Figure 4 (Appendix C) shows the complete end-to-end flow of the system by role.

The prototype is complete when all acceptance criteria in §15 pass on seeded, fictional data, with particular emphasis on three guarantees: **no double booking**, **closed means closed**, and **staff see only their own branches**.

## Evidence basis

No customer interviews or design-partner conversations have been conducted yet (interviews are approved but not started). Requirements are derived from Day 1 desk research and approved product decisions, and are hypotheses until validated. All people, branches, customers and phone numbers in this document are **fictional**.

## Decision register

| ID | Decision | Status | Notes |
|---|---|---|---|
| D1 | Receptionist role (books, moves and cancels for assigned branches; cannot edit staff, shifts, hours or closures) | **Approved** 2026-11-14, with D6–D7 (reported by the developer 2026-11-16) | — |
| D2 | Explicit `rescheduled` state, linked to the replacement booking | **Approved** 2026-11-14, with D6–D7 (reported by the developer 2026-11-16) | — |
| D3 | Another organization's record returns `404`; another branch in the same organization returns `403` | **Approved** 2026-11-14, with D6–D7 (reported by the developer 2026-11-16) | — |
| D4 | One organization-level late-cancellation window, default 24 hours | **Approved** 2026-11-14, with D6–D7 (reported by the developer 2026-11-16) | — |
| D5 | A new closure or absence never cancels existing bookings automatically; affected bookings are listed under "Needs action" | **Approved** 2026-11-14, with D6–D7 (reported by the developer 2026-11-16) | — |
| D6 | Cross-branch slot search (free/busy only), including walk-in booking through the search | **Approved** 2026-11-14 | — |
| D7 | Customers shared across the organization, one record per phone number; stylists see the style record only for their own customers | **Approved** 2026-11-14 | — |
| D8 *(new)* | PostgreSQL exclusion constraint enforces "no double booking" | **Proposed** (§10) | Alternative if rejected: serializable transactions with retry (more code, same guarantee) |
| D9 *(new)* | HTTP status code mapping for rule violations | **Proposed** (§12) | Alternative if rejected: codes change; error names remain |

Rules introduced by this PRD that were not part of the Day 2 research are marked *(new)*. No previously approved decision has been changed.

---

## 1. Problem statement

Salon groups with 2–10 branches typically run bookings in tools built around a single branch and bundled with billing. Day 1 research identified four gaps that specifically affect multi-branch operators:

1. **Shared stylists are double-booked.** Each branch sees only its own calendar, so a stylist working at two branches can be booked at both at the same time (P2, H3).
2. **Closures are not branch-specific.** None of the six competitors reviewed documents per-branch closed days; a user review describes a booking made on a closed day (F7, S11).
3. **Cancellations and reschedules are not reliably recorded.** One tool labels cancelled appointments "Deleted", and reschedules are performed as cancel-and-rebook, so reports overstate lost customers (F8, P1, P5).
4. **Access control is all-or-nothing.** Only two of six tools restrict staff to their own branch (P4).

As a result, an owner cannot trust the calendar or the weekly figures without visiting every branch.

## 2. Target customer and persona

**Primary buyer — owner / operations manager (illustrative persona "Priya", fictional).** Operates three branches (North, Central, South) in one city, with 3–6 stylists per branch, two of whom rotate between branches. Already uses a billing/GST tool and intends to keep it (DEP-7, H1 — untested). Currently monitors branches by phone and WhatsApp. Primary need: *"Every branch booked correctly without me being there, and a Monday number I can believe."*

**Daily users:** branch manager (1–2 branches), receptionist / front desk (D1), stylist (views own schedule).

### 2–10 branch positioning
- **Fewer than 2 branches:** single-branch tools are cheaper and sufficient; cross-branch capabilities add no value.
- **2–10 branches:** large enough for shared stylists, branch closures and access control to cause real problems; small enough that one owner makes decisions and franchise accounting is not required.
- **More than 10 branches / franchises:** require multi-brand support, per-branch pricing, procurement and security reviews — out of scope.
- The prototype does **not** enforce a branch limit; seed data uses three branches (OQ-6).

## 3. Goals

| # | Goal | Measured by (§16) |
|---|---|---|
| G1 | No double booking under any circumstances, including simultaneous requests | M1, M2 |
| G2 | "Closed means closed": no booking outside branch hours, closures, shifts or absences | M1 |
| G3 | Users access only what their role and branch assignment allow; organizations are fully isolated | M3 |
| G4 | Every booking ends in one explicit, recorded state; no record is deleted | M4 |
| G5 | The owner receives a weekly per-branch summary that can be verified by hand and is never labelled as revenue | M5, M6 |
| G6 | Headline capabilities: a style record that follows the customer (P6) and the next free slot at any branch (P7) | M7 |

## 4. Non-goals (explicitly out of the MVP)

| Out of scope | Rationale |
|---|---|
| **POS, payments, deposits, invoices, GST, refunds, cancellation fees** | Excluded by the project brief; customers keep their existing billing tool (B1) |
| **AI voice booking, chatbots, WhatsApp self-booking** | Excluded by the project brief; WhatsApp self-booking is a Later item |
| Inventory, payroll, attendance, commissions | Excluded by the project brief |
| Subscriptions or SaaS billing for this product | Excluded by the project brief |
| Marketplace discovery, online booking by customers | Excluded by the project brief |
| Loyalty, memberships, packages, marketing campaigns | Excluded by the project brief |
| Franchise accounting, multi-brand groups | Excluded by the project brief |
| Mobile apps | Excluded by the project brief; web on laptop or tablet, with the stylist schedule usable in a phone browser |
| SMS, email or WhatsApp notifications to customers | Requires an external service and live customer communication |
| Revenue reporting of any kind | Governance (K5): the product cannot know what was collected |
| Per-branch prices, service add-ons, rooms/chairs/equipment | Later |
| Drag-and-drop calendar, waitlist, group bookings | Later |
| Style photos | Later, and only with customer consent |
| Real customer or staff data (seed, tests or demos) | Governance |
| Public deployment | Requires founder approval (DEP-8) |

## 5. User roles

| Role | Scope | Responsibility |
|---|---|---|
| **Owner** | Entire organization (all branches) | Configure branches, staff and services; review the weekly summary |
| **Branch manager (BM)** | Assigned branches only | Manage the daily calendar, shifts and absences for assigned branches |
| **Receptionist (R)** *(D1)* | Assigned branches only | Find or create customers; book, move and cancel appointments; record outcomes |
| **Stylist (ST)** | Own appointments only | View own schedule across all branches and the style records of own customers |

Access principles:
- **Deny by default (K4).** A user with no branch assignment has access to no branch.
- `organization_id` is always taken from the authenticated **session**, never from the request.
- Each user holds exactly **one** role in the MVP.

## 6. Permissions matrix

Legend: **All** = every branch in the user's organization · **Asg** = assigned branches only · **Own** = records where the user is the stylist · **—** = denied (`403`). Any record belonging to **another organization** returns `404` for every role (D3).

| Action | Owner | Branch manager | Receptionist *(D1)* | Stylist |
|---|---|---|---|---|
| Edit organization settings (late window, default timezone) | All | — | — | — |
| Create/edit branch, weekly hours, area names | All | — | — | — |
| Add/remove branch closure | All | — *(OQ-3)* | — | — |
| Invite users; set role and branch assignment | All | — | — | — |
| Deactivate a user *(Should)* | All | — | — | — |
| Create/edit services (name, duration, buffer, price) | All | — | — | — |
| Create/edit a stylist's shift at a branch | All | Asg (shift's branch) | — | — |
| Record a stylist absence | All | Asg (stylist works at one of the BM's branches) *(new)* | — | — |
| Find customer by exact phone; create customer *(D7)* | All | Yes (organization-wide) | Yes (organization-wide) | — |
| View customer phone number | All | Yes | Yes | — (hidden) |
| Read style record *(D7)* | All | Yes | Yes | Own (customer has an appointment with the stylist) |
| Edit style record | All | Yes | — | Own |
| View branch calendar (day view; week view is Should) | All | Asg | Asg | — |
| View "My schedule" | n/a | n/a | n/a | Own (all branches, branch labelled) |
| Book / reschedule / cancel | All | Asg | Asg | — |
| Mark `no_show` / `completed` | All | Asg | Asg | — |
| Cross-branch slot search, free/busy only *(D6)* | All | All (free/busy) | All (free/busy) | — |
| Book a walk-in at another branch through the search *(D6)* | All | Yes (via search only) | Yes (via search only) | — |
| View a booking the user created at another branch | All | Busy only | Busy only | — |
| View "Needs action" list | All | Asg | Asg | — |
| View weekly summary | All | Asg *(new, OQ-4)* | — | — |

**Verification:** a single table-driven test exercises every row for every role using seeded users (O1, BM-North, BM-Central, R-Central, ST1–ST3, and a user in Other Salon Ltd.) and asserts the response: permitted → `2xx`; denied → `403`; other organization → `404`.

## 7. Entities (data model)

Every table except `organization` carries `organization_id`. No table permits hard deletes.

| Entity | Key fields | Rules |
|---|---|---|
| **Organization** | id, name, `late_cancel_window_hours` (default 24, D4), `default_timezone` | One tenant |
| **Branch** | id, org, name, `timezone` (IANA, e.g. `Asia/Kolkata`), `area_names[]`, `archived_at` *(Should)* | Archived, never deleted |
| **BranchWeeklyHours** | branch, weekday (Mon–Sun), `open_time`, `close_time` or `closed=true` | Seven rows per branch; local wall-clock times |
| **BranchClosure** | branch, name (e.g. "Diwali"), `start_date`, `end_date` (inclusive, local dates), created_by | Whole days only in the MVP |
| **User** | id, org, name, role, `active` | One role per user |
| **BranchAssignment** | user, branch | No assignment = no branch access |
| **Shift** | stylist, branch, weekday, `start_time`, `end_time` (local) | Must fall within branch hours for that weekday (`SHIFT_OUTSIDE_BRANCH_HOURS`). *(new)* A stylist's shifts at two branches on the same weekday may not overlap (`SHIFT_OVERLAP`) |
| **Absence** | stylist, `start_date`, `end_date` (inclusive), reason, created_by | Whole days only in the MVP; applies at every branch |
| **Service** | id, org, name, `duration_minutes`, `buffer_minutes` (default 0, *Should*), `price` | Organization-level price |
| **Customer** | id, org, `display_name`, `phone_e164` | `UNIQUE(organization_id, phone_e164)` → `DUPLICATE_PHONE` |
| **StyleRecord** | customer, `text` (≤ 1,000 characters), updated_by, updated_at | One current record per customer; text only |
| **Appointment** | id, org, branch, stylist, customer, service, `start_at`, `end_at`, `block_end_at`, `status`, `price_at_booking`, created_by, created_at; `cancelled_at`, `cancelled_by`, `cancel_reason` (`customer`/`salon_initiated`), `is_late`; `marked_by`, `marked_at`; `rescheduled_from_id`, `rescheduled_to_id`, `reschedule_reason` (`customer`/`salon_initiated`) *(new)* | Stored in UTC. `end_at = start_at + duration`; `block_end_at = end_at + buffer` |
| **AppointmentEvent** | appointment, from_status, to_status, actor, at, note | Written for every state change (audit history) |
| **AccessDeniedLog** | user, org, resource type, resource id, code (403/404), at | Minimal log required by SC-20 (Must); a viewing screen is Should |

**Price snapshot:** `price_at_booking` is copied from the service at booking time, so later price changes never alter historical figures.

## 8. Booking status lifecycle

![Figure 1. Booking status lifecycle](../diagrams/03-booking-lifecycle.svg)

*Figure 1. Booking status lifecycle: every booking ends in exactly one final state and is never deleted.*

### Allowed transitions

| From | To | Who | When | Recorded | Error if rule broken |
|---|---|---|---|---|---|
| (none) | `booked` | Owner, BM, R (§6) | `start_at ≥ now` and all §9 checks pass | created_by, price_at_booking | See §9 |
| `booked` | `cancelled` | Owner, BM, R | `now < start_at` | cancelled_at, cancelled_by, cancel_reason, `is_late` | `CANCEL_AFTER_START` *(new)* |
| `booked` | `rescheduled` | Owner, BM, R | `now < start_at`; new slot passes §9 | rescheduled_to_id, reschedule_reason; new row receives rescheduled_from_id | §9 errors; original unchanged |
| `booked` | `no_show` | Owner, BM, R | `now ≥ start_at` | marked_by, marked_at | `TOO_EARLY_FOR_NO_SHOW` |
| `booked` | `completed` | Owner, BM, R | `now ≥ end_at` | marked_by, marked_at | `TOO_EARLY_TO_COMPLETE` *(new)* |
| `cancelled` / `no_show` / `completed` / `rescheduled` | Any | — | Never (terminal) | — | `INVALID_STATE_TRANSITION` |

- **Active states** (occupy a stylist's time): `booked`, `completed`. **Inactive states:** `cancelled`, `no_show`, `rescheduled`.
- **Late flag (K2, D4):** `is_late = cancel_reason = 'customer' AND (start_at − cancelled_at) < late_cancel_window_hours`. Calculated once at cancellation and stored. A `salon_initiated` cancellation is never late.
- **"Needs action" is not a state (D5).** A `booked` appointment appears on the list when its time falls within a branch closure or stylist absence, or its stylist has been deactivated. The list is **derived by query**, not stored, so it cannot become inconsistent. An appointment leaves the list when it is moved, reassigned (a reschedule with `reschedule_reason = salon_initiated`) or cancelled as `salon_initiated`.
- **Once an appointment has started, it cannot be cancelled or moved.** It must be closed as `no_show` or `completed` (OQ-2).

## 9. Scheduling rules

### 9.1 Time and intervals
- An appointment occupies the **half-open** interval `[start_at, end_at)`. 10:00–10:45 and 10:45–11:30 do not overlap (SC-06).
- Two intervals overlap when `a.start < b.end AND b.start < a.end`.
- **Service duration and buffers (Should):** for the stylist-conflict check only, the occupied interval is `[start_at, block_end_at)`. The buffer represents cleanup time and **may** extend past branch closing; the service itself may not. The default buffer is 0, so the Must scope behaves exactly as specified in Day 2 (OQ-5).

### 9.2 Bookability checks — one shared function for booking and rescheduling

![Figure 2. Booking flow](../diagrams/03-booking-flow.svg)

*Figure 2. Booking flow: seven ordered checks, then the database guarantee. Any failure saves nothing.*

Checks run in the order below. The first failure is returned and **nothing is saved**.

| # | Check | Error |
|---|---|---|
| 1 | Caller is permitted to book at this branch (§6) | `403` |
| 2 | `start_at ≥ now` (walk-ins book at the current time) | `START_IN_PAST` |
| 3 | Branch is not closed on that local date | `BRANCH_CLOSED` (with closure name) |
| 4 | Entire `[start_at, end_at)` falls within branch hours for that local weekday | `OUTSIDE_BRANCH_HOURS` |
| 5 | Stylist is not absent on that local date | `STAFF_ABSENT` |
| 6 | Entire `[start_at, end_at)` falls within the stylist's shift **at this branch** | `STAFF_NOT_ON_SHIFT_AT_BRANCH` |
| 7 | No active appointment for this stylist at **any** branch overlaps `[start_at, block_end_at)` | `STAFF_CONFLICT` (with the conflicting time) |
| 8 | Database constraint (§10) — final guarantee for check 7 | `STAFF_CONFLICT` |

### 9.3 Shifts, closures, absences
- Shifts are weekly, per stylist, per branch and per weekday, in branch-local time (SC-03, SC-08).
- A closure blocks **new** bookings for whole local dates (SC-16). Adding a closure never changes existing bookings (D5, SC-17).
- An absence blocks new bookings for that stylist at **every** branch; existing bookings are listed under "Needs action" (SC-18).
- An appointment cannot span midnight (enforced by check 4).

## 10. Concurrency: two users booking the same slot

**Scenario.** Saturday, 13:59:59. R-Central (handling a phone call) and BM-Central (handling a walk-in) both select ST1 at 14:00. Both screens show the slot as free.

![Figure 3. Two users booking the same slot](../diagrams/03-concurrency.svg)

*Figure 3. Two users booking the same slot: both pass the application checks, and the database accepts exactly one.*

**Required behaviour (SC-11):**
1. Both requests pass checks 1–7, because neither has been saved.
2. Both attempt to save. **The database accepts exactly one.**
3. The other request receives `409 STAFF_CONFLICT` with the time of the accepted booking, and nothing is saved for it. The user's screen refreshes the slot as busy.
4. The database **never** holds two overlapping active appointments for the same stylist.

**Implementation (D8, proposed):** a PostgreSQL exclusion constraint:
```sql
CREATE EXTENSION IF NOT EXISTS btree_gist;
ALTER TABLE appointment ADD CONSTRAINT no_stylist_overlap
  EXCLUDE USING gist (
    stylist_id WITH =,
    tstzrange(start_at, block_end_at, '[)') WITH &&
  ) WHERE (status IN ('booked', 'completed'));
```
The application maps PostgreSQL error `23P01` (exclusion violation) to `STAFF_CONFLICT`. Application check 7 is retained only to return a clear message earlier.

**Related cases:**

| Case | Required behaviour |
|---|---|
| Reschedule into a conflicting slot (SC-19) | Single transaction: original → `rescheduled`, replacement inserted. If the insert fails, the transaction rolls back and the original remains `booked` at its original time |
| Move a booking 15 minutes later with the same stylist (overlaps itself) | Permitted: within the same transaction, the original becomes `rescheduled` (inactive) **before** the replacement is inserted |
| Cancellation and a new booking for the freed slot at the same moment | If the cancellation commits first, the booking succeeds; otherwise it receives `STAFF_CONFLICT`. Both are never active together |
| Double-click on "Book" | The second request receives `STAFF_CONFLICT`. The interface disables the button after the first click |
| Closure added while a booking inside it is being saved | The booking may be saved; it then appears under "Needs action", because that list is derived from current data (§8) |
| Two users record `cancelled` and `no_show` for the same appointment simultaneously | The update applies only `WHERE status = 'booked'`; the second request receives `INVALID_STATE_TRANSITION` |

**Verification:** an automated test sends 10 parallel booking requests for ST1, Saturday 14:00, repeated 50 times. Pass criteria: exactly 1 success and 9 `STAFF_CONFLICT` responses in every run, and a database query returns 0 overlapping active rows.

## 11. Timezones

- All instants are stored in **UTC** (`timestamptz`). Branch hours, shifts and closures are stored as **branch-local** times and dates.
- Conversion uses the **branch's** IANA timezone. All seed branches use `Asia/Kolkata` (UTC+05:30, no daylight saving).
- "Now" is the server clock in UTC. "Today", weekdays and summary weeks (Monday 00:00 to Sunday 24:00) follow the **branch's** local calendar.
- Every displayed time identifies its branch; the cross-branch search shows each branch's local time.
- **Boundary cases:** a booking at 00:30 IST is stored on the previous UTC date (19:00Z) and still belongs to the IST day; a booking starting exactly at opening time, or ending exactly at closing time, is permitted.
- **Not tested in the MVP:** branches in different timezones or with daylight saving. The data model supports them.

## 12. Errors and HTTP status codes (D9, proposed)

| HTTP | Meaning | Error names |
|---|---|---|
| 401 | Not authenticated | — |
| 403 | Same organization; not permitted for this role or branch | — (logged) |
| 404 | Another organization's record, or record does not exist | — (logged) |
| 409 | Conflicts with existing data | `STAFF_CONFLICT`, `INVALID_STATE_TRANSITION`, `DUPLICATE_PHONE`, `SHIFT_OVERLAP` |
| 422 | Violates a scheduling or time rule | `START_IN_PAST`, `BRANCH_CLOSED`, `OUTSIDE_BRANCH_HOURS`, `STAFF_ABSENT`, `STAFF_NOT_ON_SHIFT_AT_BRANCH`, `SHIFT_OUTSIDE_BRANCH_HOURS`, `TOO_EARLY_FOR_NO_SHOW`, `TOO_EARLY_TO_COMPLETE`, `CANCEL_AFTER_START` |

## 13. Customer data

- **Stored:** `display_name`, `phone_e164`, style record text. **Not stored:** email, address, date of birth, gender, identity numbers, photos.
- **Phone numbers** are normalised before saving (spaces and dashes removed; a 10-digit number receives the `+91` prefix) and are unique per organization (SC-28). The same number may exist once in **another** organization.
- **Lookup** is by exact phone number only (D7). There is no cross-branch name search and no customer list export.
- **Stylists** never see phone numbers (SC-05) and see the style record only for customers on their own schedule (SC-29).
- **Prototype data** is synthetic only. Phone numbers use the reserved fake range `+91-90000-000xx`; a seed check rejects any other pattern.
- **Deletion and anonymisation requests:** Later; required before any real pilot.

## 14. Branch management and calendar views

**Branch management (owner):** create a branch with name, timezone, area names (used by the slot search) and seven weekly-hours rows; add or remove closures; archive a branch *(Should)*.

| View | Users | Content | Priority |
|---|---|---|---|
| **Branch day view** | Owner, BM, R (§6) | One column per stylist on shift at the branch that day; times in branch-local time; closed and off-shift time shaded; active appointments with customer name, service and state. Cancelled and rescheduled appointments hidden by default | Must |
| **My schedule** | Stylist | Own appointments for the week at **every** branch, each labelled with its branch; customer name, service and style record; no phone number | Must |
| **Needs action list** | Owner, BM, R | Booked appointments affected by a closure, absence or deactivation, with the reason | Must |
| **Cross-branch slot search** | Owner, BM, R | Input: service and typed area (trimmed, case-insensitive). Output: next free slots per branch, matching area first; branch, stylist and local time only | Must (D6) |
| **Branch week view** | Owner, BM, R | Seven-day grid | Should |
| **Weekly summary** | Owner (BM: own branches, OQ-4) | Per branch, by appointment start date within the week: still `booked` (not yet closed), `completed`, `cancelled` split into **late / not late / salon-initiated**, `no_show`, `rescheduled`. *(Should)* **"Booked value (not collected)"** = sum of `price_at_booking` for `booked` and `completed` | Must (counts) |

**Governance (K5):** no field, label, API key or column may contain the word "revenue". The summary displays the note: *"Booked value is not money received. Check your billing tool for collections."*

## 15. Acceptance criteria and non-functional requirements

### 15.1 Product acceptance criteria
Each criterion is a pass/fail test. Story-level Given/When/Then tests are in the companion document.

| # | Criterion | Test method | Stories |
|---|---|---|---|
| AC-01 | 100% of seeded invalid bookings (closure, outside hours, off-shift, absent, overlap, past start) are rejected with the exact error name, and 0 rows are saved | Table-driven test over SC-07–10, 16, 18, 24 | US-05, 06, 08 |
| AC-02 | Parallel booking test: exactly 1 success out of 10, in each of 50 consecutive runs; 0 overlapping active rows | §10 test | US-07 |
| AC-03 | Every row of §6 for every role returns the expected code; another organization always returns `404` | Table-driven authorization test | US-14–16 |
| AC-04 | Every disallowed transition in §8 returns `INVALID_STATE_TRANSITION` or the named timing error; every allowed transition writes an `AppointmentEvent` | State-machine test | US-09–11 |
| AC-05 | A failed reschedule leaves the original appointment unchanged, field for field | SC-19 test | US-10 |
| AC-06 | Adding a closure or absence changes 0 existing appointment rows and lists exactly the affected appointments under "Needs action" | SC-17, SC-18 tests | US-12, 13 |
| AC-07 | The weekly summary for the seeded week matches a hand-calculated table, cell for cell | SC-23 test and expected table in the repository | US-21 |
| AC-08 | Cross-branch search responses contain no customer name, phone or price field (verified on JSON keys) | SC-30 test | US-19 |
| AC-09 | A second customer with the same phone in one organization returns `DUPLICATE_PHONE`; the same phone in another organization is accepted | SC-28 test | US-17 |
| AC-10 | A repository-wide search finds "revenue" in no UI string, API field or column name | Script check | US-21 |
| AC-11 | Seed data contains only fictional names and `+91-90000-000xx` phone numbers | Script check | — |
| AC-12 | No endpoint deletes an appointment, customer, branch or user row | Route review and test | US-09 |

### 15.2 Non-functional requirements
These consolidate quality requirements already stated in this document, so they can be reviewed in one place.

| # | Requirement | Source | Verified by |
|---|---|---|---|
| NFR-01 | **Tenant isolation:** every query is filtered by the session's `organization_id` | §5, D3 | AC-03 |
| NFR-02 | **Data integrity:** no double booking is possible, enforced by the database; state changes are transactional; no hard deletes | §7, §10 | AC-02, AC-05, AC-12 |
| NFR-03 | **Privacy and data minimisation:** only the customer fields in §13 are stored; stylists never see phone numbers; synthetic data only | §13 | AC-08, AC-11 |
| NFR-04 | **Auditability:** every state change and every denied access is recorded with actor and time | §7 | AC-04, AC-03 |
| NFR-05 | **Authentication:** server-side sessions; passwords stored only as salted hashes | §5 | Code review |
| NFR-06 | **Time correctness:** UTC storage, branch-local display and rules, half-open intervals | §9, §11 | AC-01, boundary tests |
| NFR-07 | **Usability:** the front-desk walk-in flow completes within 60 seconds; the stylist schedule is usable in a phone browser | §14, §16 | M7 |
| NFR-08 | **Environment:** the prototype runs locally only; no public deployment without founder approval | §4 | Founder sign-off |

## 16. Success measures

**Prototype (measured on Day 10 from recorded test output):**

| # | Measure | Target |
|---|---|---|
| M1 | Seeded invalid bookings rejected | 100% (AC-01) |
| M2 | Concurrent double bookings saved | 0 across 50 runs (AC-02) |
| M3 | Authorization matrix tests passing | 100% (AC-03) |
| M4 | Appointment rows deleted by any flow | 0 (AC-12) |
| M5 | Summary cells matching the hand-calculated table | 100% (AC-07) |
| M6 | "revenue" labels | 0 (AC-10) |
| M7 | Front-desk walk-in flow (phone lookup → cross-branch search → booked) in a timed run with seed data | ≤ 60 seconds, measured by the developer and recorded |

**Product (after a real pilot — hypotheses, not measured during the internship):** at least 2 of 5 interviewed groups recall a cross-branch clash or a closed-day booking (H3, H11); a pilot salon records 0 double bookings over 4 weeks; the owner uses the weekly summary on at least 3 of 4 Mondays.

## 17. Scope plan for Days 4–10

The 28 Must scenarios from Day 2 are ranked so the safety core is delivered first.

| Tier | Scenarios | Rationale |
|---|---|---|
| **A — Safety core (T1–T3)** | SC-01, 02, 03, 04, 06, 07, 08, 09, 10, 11, 15, 16, 19, 20, 24 (15) | Without these, the product breaks its three core guarantees |
| **B — States and records** | SC-05, 12, 12b, 13, 14, 17, 18, 23, 28 (9) | Reliable history and one record per customer; prerequisites for Tier C |
| **C — Headline (P6, P7)** | SC-26, 27, 29, 30 (4) | Built on Tiers A and B |
| Should (only if time permits) | SC-21, 22, 25; buffers; week view; booked value; branch archive; access-log viewer | — |

| Day | Build | Exit criteria |
|---|---|---|
| 4 | Confirm stack (D8); schema for all §7 tables with the exclusion constraint; synthetic seed (Demo Salon Co. and Other Salon Ltd.); sign-in with organization and branch assignment in the session | Migrations run; seed check (AC-11) passes |
| 5 | Organization, branches, hours, closures; users, roles, assignments; shared authorization function; 403/404 with logging | SC-01, 02, 03, 20 tests pass; AC-03 skeleton |
| 6 | Bookability function (§9.2); booking endpoint; database constraint mapping; concurrency test | SC-04, 06–11, 16, 24 pass; AC-01, AC-02 |
| 7 | State machine: cancel (late flag), reschedule (atomic), no-show, complete; history; Needs action | SC-12–15, 17–19 pass; AC-04–06 |
| 8 | Customers (phone rule), style record, branch day view, My schedule | SC-05, 28, 29 pass; AC-09 |
| 9 | Cross-branch slot search and walk-in booking; weekly summary | SC-23, 26, 27, 30 pass; AC-07, 08, 10 |
| 10 | Full test run and fixes; timed demo (M7); Should items only if all Must tests pass; Day 10 report | All acceptance tests green, with recorded output |

**Descoping order if behind schedule at the end of Day 7:** (1) all Should items; (2) SC-27 area matching — search lists all branches unsorted; (3) cross-branch *booking* through search — search only (D6 alternative); (4) style record editing by stylists — branch managers edit only. **Never descoped:** Tier A, AC-02, AC-03.

## 18. Risks and open questions

### Risks
| # | Risk | Mitigation |
|---|---|---|
| T1 | Double booking under concurrency | Database constraint and parallel test (§10) |
| T2 | Authorization leak across branches or organizations | Single authorization function and table-driven test (§6); cross-branch search returns free/busy only (D6) |
| T3 | Errors in time rules | One bookability function (§9.2); UTC storage with branch timezone (§11); boundary tests |
| B1 | No billing means no adoption | Non-goal retained; test H1 in interviews |
| B2 | No real-world validation yet | Interviews approved, not yet started; reported in every daily report |
| B3 | Differentiators are easy to copy | Compete on accuracy (M1–M3) rather than features |
| R-PRD-1 *(new)* | D1–D5 not approved | **Closed:** D1–D5 approved 2026-11-14 (reported 2026-11-16) |
| R-PRD-2 *(new)* | 28 Must scenarios in six build days | Tiered plan and descoping order (§17) |
| R-PRD-3 *(new)* | Cross-branch booking (D6) allows a receptionist to create data they cannot fully view afterwards | Booker sees it as busy only; the target branch's staff own it; tested by SC-30 |

### Open questions (for founder)
| # | Question | Default if unanswered |
|---|---|---|
| OQ-1 | Approval of D1–D5 | **Closed:** approved 2026-11-14 |
| OQ-2 | After an appointment's start time, may staff still cancel it (e.g. a salon emergency), or only record no-show or completed? | Only no-show or completed |
| OQ-3 | May branch managers add closures for their own branches? | Owner only |
| OQ-4 | May branch managers view the weekly summary for their own branches? | Yes, own branches only |
| OQ-5 | Should buffers be Must? May a buffer extend past closing time? | Should; yes |
| OQ-6 | Should the product enforce the 2–10 branch range, or is it positioning only? | Positioning only |
| OQ-7 | May a stylist mark their own appointment `completed`? | No (stylists are read-only) |
| OQ-8 | Is PostgreSQL acceptable for the prototype (D8)? Proposed stack: Node.js, Express and PostgreSQL with plain HTML/CSS/JS screens, running locally (the developer has basic HTML/CSS/JS experience). Are there hosting constraints? | PostgreSQL, local only |

## 19. Founder review questions and sign-off checklist

### Questions for Razeen (Founder)
1. D1–D5 were approved on 2026-11-14. Does that approval still stand now that they appear in the full PRD?
2. Is the non-goals list (§4) complete? Is anything missing, or listed that should be in scope?
3. Are the Day 4–10 plan and the descoping order (§17) acceptable? Which item should be protected first if the schedule slips?
4. Do you agree that an appointment cannot be cancelled after it starts (OQ-2)?
5. Are success measures M1–M7 the right measures for the Day 10 demo?
6. Do you approve D8 (PostgreSQL, local only) and D9 (HTTP status codes)?
7. Are the defaults for OQ-3 to OQ-7 acceptable?

### Sign-off checklist (founder completes)
- [ ] Problem statement and 2–10 branch positioning (§1–2) are correct
- [ ] Non-goals (§4) explicitly exclude POS/payments and voice, and no excluded item has re-entered scope
- [ ] Permissions matrix (§6) is acceptable, including the D6/D7 exceptions
- [ ] Booking lifecycle and transitions (§8) are acceptable
- [ ] Concurrency behaviour (§10) is acceptable
- [ ] D1–D5 approval (2026-11-14) still stands after review of the full PRD
- [ ] D8 and D9 decided
- [ ] Open questions OQ-2 to OQ-8 answered, or defaults accepted
- [ ] Scope plan and descoping order (§17) accepted
- [ ] Synthetic-data-only and no-public-deployment rules confirmed
- [ ] Signed: ____________ Date: ________

## 20. Verification of this document
1. Run `python "E:/webverse files/claude/salon/day-03/scripts/check_day03_prd.py"` (structure and wording checks).
2. Walk through SC-11 using §10 with two people "booking" on paper: which request succeeds, what the other user sees, and what the database holds.
3. Select one row of §6 and identify which seeded user should receive `403` and which should receive `404`.
4. Confirm that every Must scenario ID appears exactly once in the §17 tiers.

---

## Appendix A. Glossary

| Term | Meaning |
|---|---|
| Active appointment | An appointment in state `booked` or `completed`; it occupies the stylist's time |
| Bookability checks | The ordered rules in §9.2 that every new or moved booking must pass |
| Exclusion constraint | A PostgreSQL rule that rejects any row overlapping an existing row on the same key (here: same stylist, overlapping time) |
| Half-open interval | `[start, end)` — includes the start time, excludes the end time, so back-to-back appointments do not overlap |
| Late cancellation | A customer cancellation made less than the late window (default 24 hours) before the start time |
| Needs action | A derived list of booked appointments affected by a closure, absence or deactivation |
| Salon-initiated | A cancellation or reschedule caused by the salon (closure, absence), never counted as late |
| Tenant / organization | One salon business; its data is fully isolated from every other organization |
| Transaction | A group of database changes that succeed or fail together |

## Appendix B. Traceability

| Goal | Requirements | Acceptance criteria | User stories |
|---|---|---|---|
| G1 No double booking | §9.2 check 7–8, §10 | AC-01, AC-02, AC-05 | US-06, 07, 10 |
| G2 Closed means closed | §9.2 checks 2–6, §9.3, §11 | AC-01, AC-06 | US-05, 08, 12, 13 |
| G3 Access control and isolation | §5, §6, §12 | AC-03, AC-08 | US-02, 14, 15, 16, 19 |
| G4 Explicit states, no deletes | §7, §8 | AC-04, AC-05, AC-12 | US-09, 10, 11 |
| G5 Honest weekly summary | §14 | AC-07, AC-10 | US-21 |
| G6 Headline capabilities | §13, §14 (search, style record) | AC-08, AC-09 | US-17, 18, 19 |

## Appendix C. End-to-end system flow

![Figure 4. How the salon booking system works](../diagrams/03-system-flowchart.png)

*Figure 4. End-to-end system flow by role, in six phases: setup, sign-in and access, booking, booking outcomes, salon changes, weekly summary. Full-size version: `day-03/docs/formatted/03-system-flowchart.pdf`.*

## Appendix D. Change history

| Version | Date | Change |
|---|---|---|
| 1.0 draft | 2026-11-16 | Initial PRD and companion user stories |
| 1.0 draft | 2026-11-16 | D1–D5 recorded as approved (2026-11-14); risk R-PRD-1 and OQ-1 closed |
| 1.0 draft | 2026-11-17 | Editorial revision: document control, executive summary, consolidated non-functional requirements (§15.2), glossary, traceability. No change to approved decisions, rules or scope |
| 1.0 draft | 2026-11-17 | Added Figures 1–3 (lifecycle, booking flow, concurrency), replacing the text-only state diagram; files moved to `day-03/docs/`. No change to rules or scope |
| 1.0 draft | 2026-11-18 | Added Figure 4, end-to-end system flowchart (Appendix C). No change to rules or scope |
