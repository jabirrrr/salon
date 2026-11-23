# 02 — MVP Scope, Differentiators, Dependencies & Risks

| Field | Value |
|---|---|
| Phase | Day 2 — Research: validate scope |
| Author | Mohamed Jabir (with AI pair-programmer assistance) |
| Date | 2026-11-12 |
| Companion doc | [02-workflows-and-validation-plan.md](02-workflows-and-validation-plan.md) (journeys, scenarios SC-01–SC-30, hypotheses H1–H12, interview script) |
| Status | Draft for mentor review. **Scope is a proposal until interviews are run** |

> **Honesty statement.** No interviews and no design-partner conversations have taken place. Priorities below are based on Day 1 desk research and the project's MVP brief. They should be re-ranked after the card sort in the workflows doc §7.4.

---

## 1. MVP boundary

| In the MVP (10-day build) | Not in the MVP |
|---|---|
| One organization per tenant, 2–10 branches, full tenant isolation | Multiple brands / franchise groups, franchise accounting |
| Roles: owner, branch manager, receptionist *(proposal D1)*, stylist; branch-scoped, deny-by-default | Custom roles / permission editor |
| Branch weekly hours + branch closed periods (holidays, closures) | Public holiday calendars imported automatically |
| Staff ↔ branch assignment, weekly shifts per branch, absences | Payroll, attendance, commissions |
| Services with fixed duration and one org-level price | Per-branch prices, service add-ons, resources (rooms, chairs, machines) |
| Customers: one record per person across the organization, found by phone; text-only style record (synthetic in prototype) *(D7, approved by Razeen 2026-11-14)* | Customer marketing, loyalty, memberships, packages; style photos |
| Appointments: book, reschedule (linked), cancel (late flag), no-show, complete, with server-side conflict prevention | Online self-booking by customers, waitlist, group bookings |
| Front desk "find next free slot" across branches, by service and typed area (no GPS) *(D6, approved by Razeen 2026-11-14)* | WhatsApp self-booking by clients; GPS / maps |
| Branch day/week calendar; stylist's own schedule | Drag-and-drop calendar, mobile apps |
| "Needs action" list (bookings hit by a later closure or absence) | Automatic SMS/WhatsApp to customers |
| Weekly summary: counts by state + **"Booked value (not collected)"** | POS, payments, deposits, GST invoices, revenue reports |

---

## 2. Must / Should / Later priority matrix

**Must** = the MVP is unsafe or useless without it. **Should** = in the MVP if days 6–9 allow. **Later** = after MVP, only if interviews support it.

| Area | Must | Should | Later |
|---|---|---|---|
| **Organization & branches** | Create org + branches; weekly hours per branch; tenant isolation on every query (SC-01, SC-20) | Edit branch details; archive (not delete) a branch | Multi-brand groups; per-branch currency or tax |
| **Roles & access** | Owner, branch manager, stylist; branch-scoped deny-by-default; 403 wrong branch / 404 other org (SC-02, SC-20) | Receptionist role. The bookings in SC-04 and SC-24 are Must either way; if D1 is rejected, the branch manager does them; stylist write-block tests (SC-21); access-denied audit log | Custom roles; SSO; per-field permissions |
| **Staff & hours** | Staff assigned to branches; weekly shifts per branch inside branch hours (SC-03); absences (SC-18) | Deactivate leaving staff, keep history (SC-22) | Shift templates, leave approval flow, attendance |
| **Closures** | Branch closed periods block booking (SC-16); existing bookings go to "Needs action" (SC-17) | Recurring yearly closures | Imported public-holiday calendars by state |
| **Services** | Name, duration, price (org-level) | Per-service buffer time | Per-branch price lists; resources/rooms; add-ons |
| **Customers** | One record per person across the organization; phone unique within the organization, so a duplicate is blocked and the existing record offered (SC-28); text-only style record visible at any branch (SC-29). Both depend on D7 (approved by Razeen 2026-11-14); synthetic data | — | Style photos (with consent); history view, consent records, import |
| **Booking & conflicts** | Book; whole service must fit hours + shift; cross-branch stylist conflict check; DB-level guarantee against double booking; start time can't be in the past, so walk-ins book "now" (SC-04, 06–11, 24); front desk "find next free slot" across all branches by service and typed area, free/busy only (SC-26, 27, 30; D6, approved by Razeen 2026-11-14) | — | Waitlist; online self-booking, including via WhatsApp; group bookings |
| **States & changes** | `booked → completed / cancelled / no_show / rescheduled`; late flag; reason `customer` vs `salon_initiated`; linked reschedule; invalid transitions rejected (SC-12–15, 19) | Undo a mistaken no-show within 15 min (with history entry); extend a running appointment, blocked if it would overlap the next booking (SC-25) | Record actual start/end times; cancellation fees, deposits (excluded: payments) |
| **Calendar & views** | Branch day view; stylist "my schedule" (SC-05) | Branch week view | Drag-and-drop; printable day sheet |
| **Summaries** | Weekly counts per branch by state, with cancellations split into late / not late / salon-initiated (SC-23; needed for Differentiator 2) | "Booked value (not collected)" figure | Trends, utilisation %, exports |
| **History** | Every state change stored with who/when; no hard deletes | History view on an appointment | Full audit export |
| **Notifications** | — | — | Email/SMS/WhatsApp reminders and change notices |
| **After-visit feedback** *(added 2026-11-13)* | — | — | When an appointment becomes `completed`, a WhatsApp message asks for feedback; the client replies with **their own** comment and/or photo, saved per appointment, stylist and branch. Sharing publicly (e.g. as a testimonial) only with the client's separate consent. Optional link to the salon's Google review page; **nothing posted to Google on the client's behalf, no pre-written reviews** |

**Why this split:** everything in the Must column is either (a) part of the MVP brief, (b) needed to stop one of the three technical risks in §6, or (c) a Day 1 developer decision (K7–K9: one customer record, style record, cross-branch slot search); D6/D7 approved by Razeen 2026-11-14. Anything that only adds convenience is Should. Anything that needs outside services (messaging, payments) or that the brief excludes is Later.

**Consistency rule:** this matrix and the scenario table (workflows doc §4) must agree. Every scenario's priority matches the row it appears in. Checked on 2026-11-12, after fixing two mismatches (SC-23 and the summary split) found by the developer and AI while reviewing against the mentor's checklist. Checked again on 2026-11-12 after Day 1 added P6–P8: "Next available slots" and the duplicate-phone rule moved from Should to Must, and the style record ("Notes") moved from Later to Must (SC-26 to SC-30).

---

## 3. Two differentiators worth testing

Day 1 found that multi-branch login, roles, billing and reminders are table stakes (Day 1 I1). Our two candidate differentiators come from documented gaps, not from features competitors already sell.

### Differentiator 1 — Branch-aware availability ("closed means closed")
- **What:** One availability rule for every booking: branch hours + branch closed periods + the stylist's shift **at that branch** + absences + cross-branch conflicts. When a closure or absence is added later, affected bookings appear in a "Needs action" list instead of silently staying (or silently vanishing).
- **Evidence for the gap:** 0 of 6 competitors document per-branch closed days (Day 1 F7); one user review describes a booking on a closed day (S11). **Weak to medium** evidence — one review plus a documentation gap.
- **Test:** H11 and H3 in interviews (pass: ≥2 of 5 recall a real incident or workaround). Prototype measure: in the seeded test suite, 100% of bookings inside a closure, off-shift or overlapping are rejected (SC-07–11, 16).

### Differentiator 2 — Honest branch reliability report
- **What:** Because cancels are never deletes and reschedules are linked (Day 1 K1–K3), the weekly report can show per branch: late cancellations, no-shows, salon-initiated cancellations (absences, closures), and reschedules **as separate numbers**, next to "Booked value (not collected)".
- **Evidence for the gap:** only DINGG says it logs cancellations; Invoay labels them "Deleted"; no vendor documents no-show marking (Day 1 F8, matrix §2).
- **Test:** H2, H5, H12 (pass: ≥3 of 5 put card 5 in their top 2). Prototype measure: for a seeded week, report counts match a hand-calculated expected table exactly.

**Not added as a third differentiator:** Day 1's P7 (front desk search across branches by typed area) was also not seen documented by competitors. It is a candidate if interviews support H8, but the requirement is 2 and these two are unchanged.

### Headline features (developer decision, 2026-11-13)
The developer chose **P6 and P7 as the product's headline features**, the main things we'd show and sell. The two differentiators above stay unchanged; the headline features are **built on top of them**.

| Headline feature | Salon story | Day 1 / Day 2 IDs | Status |
|---|---|---|---|
| **Style record that follows the client** (P6) | Arjun's usual fade ("2 on the sides, 0 at the bottom") is saved once; when Ravi is off, the stylist at another branch sees it and repeats the cut | Day 1 P6 / H7 / Q11; Day 2 K8, SC-29; **D7 approved** (2026-11-14) | Must; text-only in MVP |
| **Find the next free slot at any branch** (P7) | Karthik walks into a full Tambaram branch; the receptionist types "haircut, Tambaram" and books him at Chromepet, 3:30, in seconds | Day 1 P7 / H8 / Q12; Day 2 K9, SC-26, 27, 30; **D6 approved** (2026-11-14) | Must; front desk only in MVP (WhatsApp later) |

**Build order (why "headline" doesn't mean "first"):**
1. **Safety core:** no double booking (T1), branch walls (T2), closed means closed (T3).
2. **One client record per phone** (Day 1 P8, SC-28).
3. **Headline features P6 and P7.**

P7 can only offer a slot safely if the conflict and closed-hours checks already work; P6 only works if each client has one record. So the headline features come straight after the foundations they depend on.

**Risks of this choice:**
- **Both are still hypotheses (H7, H8).** No salon has confirmed them yet. If interviews (Q11, Q12) show salons don't care, the headline changes. The two differentiators above remain the fallback.
- **Founder approval: done.** D6 (cross-branch free/busy search) and D7 (customers shared across branches) were sent to Razeen and **approved** (reply: "Approved", reported by the developer on 2026-11-14).

**What would kill them:** if interviewees say their billing tool already does this well enough, or rank these cards last, we treat them as hygiene features and stop selling on them.

---

## 4. Key dependencies

| # | Dependency | Type | Needed by | Status / owner |
|---|---|---|---|---|
| DEP-1 | **Founder approval** to contact interviewees and design partners | Business / governance | Day 3 (so interviews can run during build) | Requested from the founder 2026-11-12; awaiting reply — developer |
| DEP-2 | Mentor/founder decisions D1–D7 (workflows doc §8) | Product | Day 3 data model | D1–D5 requested 2026-11-12, awaiting reply; D6–D7 approved 2026-11-14 — mentor/founder |
| DEP-3 | Tech stack choice with a database that can **enforce** no-overlap (e.g. PostgreSQL range types + exclusion constraint, or serializable transactions) | Technical | Day 3–4 | Not decided (Day 3 task) |
| DEP-4 | Authentication with server-side sessions/tokens carrying `organization_id` and branch list | Technical | Day 4 | Not decided |
| DEP-5 | Timezone handling (store UTC, show branch timezone `Asia/Kolkata`) | Technical | Day 4 | Standard library; decide in Day 3 design |
| DEP-6 | **Synthetic seed data** for Demo Salon Co. + Other Salon Ltd. (the workflows doc §1) | Data / governance | Day 4 tests | To write; no real data allowed |
| DEP-7 | Customers keep their existing **billing tool** (we don't replace it) | Market | Adoption | Assumption A1/H1 — untested |
| DEP-8 | Hosting for a demo (not production) | Technical | Day 9–10 | Needs founder approval before deploying anything public |

---

## 5. Potential early design partners (profiles, not contacted)

These are **profiles to recruit**, not named businesses. I deliberately did not list real salons: we have no relationship or consent yet, naming them could look like they agreed to something, and contacting them needs founder approval (DEP-1). Real names go in a private list kept by the founder, not in the repo.

| # | Profile | Why they're useful | Tests mainly | Must have | Disqualify if |
|---|---|---|---|---|---|
| DP-1 | Owner-operator, **3 branches**, tier-2 city, already uses a billing/GST tool | Our core buyer (Day 1 Segment A); tests "beside billing" | H1, H4, H5 | Owner is reachable directly; 2–4 branches | Wants us to replace billing now |
| DP-2 | **Operations manager** of a 6–10 branch metro chain | Evaluator/champion (Segment B); feels access and consistency pain | H6, H9, H10, H12 | Manages staff access for several branches | Corporate procurement needs security review we can't do in 10 days |
| DP-3 | 2–3 branch salon where **stylists rotate between branches** weekly | Real test of cross-branch conflicts | H3, H7, Differentiator 1 | ≥2 stylists working at 2+ branches | All staff fixed to one branch |
| DP-4 | Bridal/makeup or spa-heavy group with **long services** (2–4 h) and festival-season closures | Long services expose closing-time and closure edge cases | H11, SC-07, SC-16/17 | Regular closures; services ≥ 2 h | — |
| DP-5 | 2–4 branch group still running on **paper / WhatsApp / spreadsheets** | Non-consumer; tests whether the problem is felt without any tool | H1, H2 | Willing to try a web tool on a laptop | Expects a mobile app (excluded) |

**Possible sourcing channels (each needs founder approval first):** founder's and company's own network; local salon or beauty-trade associations; beauty-skills training institutes that place staff in multi-branch salons. **Not used:** scraping reviewers or contacts from competitor review sites.

**What we'd ask of a design partner (if approved):** one 30–40 min interview now; one 30 min prototype walk-through around Day 9 using synthetic data only; no live customer data, no payment, no commitment.

---

## 6. Top 3 technical risks

| # | Risk | What goes wrong | Likelihood / impact | Mitigation | How we'll know it works |
|---|---|---|---|---|---|
| **T1** | **Double booking under concurrency** | Two people book the same stylist at the same time. App code checks "is it free?" for both, both see free, both save | Medium / **High** (core promise broken) | Enforce at the **database**: an exclusion constraint on (stylist, time range) for active states, or a serializable transaction with retry. App-level check stays only for friendly error messages. Reschedule = one transaction (old → `rescheduled`, new → `booked`) | SC-11 automated test fires parallel requests: exactly 1 success. SC-19: failed reschedule leaves the original untouched |
| **T2** | **Authorization leak** across organizations or branches | A branch manager reads another branch's calendar, or any user reaches another tenant's data by changing an ID in the URL | Medium / **High** (privacy + trust) | Every query filtered by `organization_id` from the session, never from the request. Branch scope checked in one shared function, not per page. Deny when the branch list is empty. Tests for every role × resource. The cross-branch slot search (D6) returns free/busy only, from one function that never selects customer fields | SC-02, SC-20, SC-21, SC-30 tests: 403 for wrong branch, 404 for other org, for every endpoint in a table-driven test |
| **T3** | **Time-rule errors** (hours, closures, timezones) | A 120-min service is booked 30 min before closing; a closure added later is ignored; times shift because of UTC vs IST | High / Medium | Half-open intervals everywhere; store UTC, convert using the branch timezone; one `is_bookable()` rule used by book **and** reschedule; "Needs action" list for later closures/absences | SC-06, SC-07, SC-16, SC-17, SC-18 tests, including boundaries (exactly at open, exactly at close) |

**Why these 3:** each one breaks a promise the product makes. T1 breaks "no double bookings", T2 breaks "staff see only their branch", and T3 breaks "closed means closed". Each also maps to the developer's growth focus (conflicts, authorization, closed hours). Other technical risks, such as slow pages, are inconvenient but don't harm customers or leak data.

## 7. Top 3 business risks

| # | Risk | Why it's real | Likelihood / impact | Mitigation | Early warning |
|---|---|---|---|---|---|
| **B1** | **No billing = no adoption.** All 6 competitors bundle billing/GST (Day 1 F5); salons may refuse two tools | Directly challenges the MVP boundary | Medium / **High** (no users at all) | Position as an operations layer **beside** billing (DEP-7). Test H1 first in every interview. If ≥3 of 5 reject it, escalate to founder with evidence — **do not** add billing silently | H1 fail signal |
| **B2** | **No real validation in time.** Interviews need founder approval and salon owners are busy; we could build 10 days on desk research only | Day 1 and Day 2 both have zero interviews | **High** / Medium (we build the wrong details, not the wrong product) | Approval requested from the founder on 2026-11-12 (DEP-1); awaiting reply. Short 30-min script. Keep findings template ready. Report "unvalidated" honestly in every daily report until sessions happen | No approval by Day 4 → flag as blocker |
| **B3** | **Differentiators are too small or easy to copy.** Per-branch closures could be shipped by a competitor quickly; price comparison is per branch (Day 1 I6) | Our edge is reliability, not a big feature | Medium / Medium (harder to sell, but the product still works) | Test whether the *pain* is real (H11, H12) before polishing. Keep the MVP cheap to run so price per branch can be competitive. Measure accuracy (0 wrong bookings in seeded tests) as the selling point | Card sort ranks cards 1 and 5 low |

**Why these 3:** B1 decides whether anyone uses the product at all. B2 decides whether we know what to build. B3 decides whether anyone would switch from their current tool. They are ordered by how early they could stop the project.

### Other risks considered (not in the top 3)

| Risk | Why it isn't in the top 3 | How it's handled |
|---|---|---|
| **Too much to build in 10 days.** There are 28 Must scenarios across 12 areas, and Days 3–10 also include planning and testing | It's a delivery risk for this internship, not a risk to the product or its customers. It is still serious | On Day 3, rank the Must list. If time runs short, protect the core safety rules first: no double booking (T1), branch access (T2), and closed days and hours (T3). Report any cut openly in the daily report |
| **Customer privacy.** Real customer or staff data could end up in the prototype | The prototype uses only fictional, synthetic data (DEP-6), so this risk is designed out for now. It returns before any real salon uses the product | No real data in seeds, tests or demos. Customer phone numbers are hidden from stylists (SC-05). Shared customer and style records (D7) and the slot search (D6) widen who sees what, so they are tested (SC-29, SC-30). Review again before any pilot |

**Governance risk (always on):** a summary that looks like revenue could mislead owners (K5). Mitigation: label "Booked value (not collected)" everywhere; a test asserts no API field or UI label contains "revenue".

---

## 8. How to verify this document
1. Check §2: every row has something in Must, and nothing in Must contradicts the MVP exclusions (no payments, inventory, payroll, mobile, marketplace).
2. Check §3: each differentiator cites a Day 1 evidence ID and has a pass/fail test.
3. Check §6–§7: exactly 3 technical and 3 business risks, each with a mitigation and a signal.
4. Check §5: no real business or person is named.
5. Run `python "E:/webverse files/claude/salon/day-02/scripts/check_day02_docs.py"`.
