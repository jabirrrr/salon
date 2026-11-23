# 01 — Market & Buyer Research: Multi-Branch Salon Operations

| Field | Value |
|---|---|
| Phase | Day 1 — Research (fresh start, v2) |
| Author | Mohamed Jabir (with AI pair-programmer assistance) |
| Evidence accessed | 2026-11-11 |
| Companion doc | [01-competitor-matrix.md](01-competitor-matrix.md) (Salonist + 5 similar products) |
| Likely first market | India (assumption, based on the developer's chosen anchor product and competitor set) |
| Status | Draft for mentor review |

> **Evidence honesty statement.** **No first-hand interviews have been conducted.** The persona workflows are *reconstructed* from government, trade, press, vendor, and user-review sources. Interviews need founder approval before anyone is contacted (live customer communication). No real customer or staff personal data was collected or used.

---

## 1. Evidence register

Every claim below cites one of these IDs. **Type** tells you how much weight it carries.

| ID | Source (publisher, date) | Type | Loaded? | What it says (paraphrased) |
|---|---|---|---|---|
| S1 | [Devdiscourse — Beauty & Wellness sector to provide opportunities to close to 3 crore people by 2030](https://www.devdiscourse.com/article/business/2995444-beauty-wellness-sector-to-provide-opportunities-to-close-to-3-crore-people-by-2030-jayant-chaudhary) (25 Jun 2024) | Press reporting a **government** (Skills Ministry) statement | Yes | ~3 crore job opportunities by 2030 in a ~₹5 lakh crore sector; women ~66% of the workforce; PMKVY placement rate 49%. **Projections, not measurements** |
| S2 | [Bizz Buzz — B&WSSC conducts skill gap study](https://www.bizzbuzz.news/industry/bwssc-conducts-skill-gap-study-on-indias-beauty-wellness-sector-1209152) (3 Apr 2023) | Press quoting the **sector skill council** | Yes | Sector growing ~18% CAGR toward ~₹5 lakh crore by 2030. The study's workforce numbers are not published in the article |
| S3 | [Entrepreneur India — Makeover masters of beauty and wellness](https://india.entrepreneur.com/lifestyle/meet-these-two-makeover-masters-of-beauty-and-wellness/294262) (undated, likely 2017) | Independent press | Yes | Salon industry attrition quoted at "50- 100 per cent a year"; a chain (Enrich) then had 60 centres and 1,000+ technicians. **Old; no primary data** |
| S4 | [Professional Beauty — 1 in 3 clients have never considered the impact of cancelling](https://professionalbeauty.co.uk/beauty-appointment-cancellations-income-loss-survey) (9 Feb 2026) | UK trade press reporting a **vendor-commissioned** (Fresha) survey; 200+ businesses, 500 clients | Yes | ~7% of monthly revenue lost to cancellations/no-shows; 62% of clients cancel with <24h notice; 30% of businesses face them 1–2×/week, 14% 3+×/week; only 8% never do |
| S5 | [HJi — Client no-shows: the worst areas](https://hji.co.uk/client-no-shows-the-worst-areas-for-missed-appointments) (9 Jul 2021) | UK trade press reporting **vendor** (Phorest) data | Yes | ~5% national no-show rate after April 2021 reopening; ~10% in some regions. Post-lockdown, no sample size |
| S6 | [Professional Beauty — 21% of salons operating at a loss, says NHBF](https://professionalbeauty.co.uk/nhbf-stats-salon-losses-recruitment-drop-2025) (14 May 2025) | Trade press reporting a **trade-body** survey (430+ businesses) | Yes | 21% of UK salons loss-making; only 8% plan to hire |
| S7 | [US BLS — Occupational Outlook: Barbers, Hairstylists, Cosmetologists](https://www.bls.gov/ooh/personal-care-and-service/barbers-hairstylists-and-cosmetologists.htm) (modified 27 Aug 2026) | **Government** | Yes | ~80,300 openings/yr, many replacing leavers; evening/weekend work common; ~48% of hairstylists self-employed |
| S8 | [Salon Today — Managing Multiple Locations](https://www.salontoday.com/articles/managing-multiple-locations-how-to-keep-thriving-and-stay-sane-as-your-brand-grows) (28 Feb 2024) | Trade press; **author works for a software vendor (Boulevard)** | Yes | Booking, client history and packages should work across all branches; cross-branch consistency takes deliberate effort. Opinion, no data |
| S9 | [Trustpilot — Phorest, 1-star reviews](https://www.trustpilot.com/review/phorest.com?stars=1) | User reviews | Yes | UK salons report a freeze that deleted appointments (Dec 2023) and a lockout hiding the day's bookings (Nov 2024) |
| S10 | [Trustpilot — Vagaro, 1-star reviews](https://www.trustpilot.com/review/vagaro.com?stars=1) | User reviews | Yes | A salon lost past appointment history after **reassigning staff calendars** (7 Oct 2026; vendor reply confirms the cause) |
| S11 | [Trustpilot — Fresha reviews](https://www.trustpilot.com/review/fresha.com) | User reviews | Yes | A client was booked on a date the salon was **closed** (29 Oct 2026, UK); other complaints dispute cancellation/no-show fees. No clear double-booking complaints |
| S12 | [Trustpilot — Invoay](https://www.trustpilot.com/review/invoay.com) | User reviews (90) | Yes | 3.3 overall; setup delays, slow post-purchase support, sync/stock errors (Indian vendor) |
| V1–V6 | Official pages of Salonist, MioSalon, DINGG, Zylu, Salon360, Invoay | Vendor docs / marketing | Yes | See [competitor matrix](01-competitor-matrix.md) §1 |

**Gaps we could not fill (stated, not guessed):**
- No recent, independent India figures for salon staff attrition, organized vs unorganized share, or how many groups run 2–10 branches. Figures such as "80% unorganized" appeared only in search snippets or blogs, so they are **not used**. The NSDC skill-gap PDF timed out. Next step: obtain the B&WSSC/KPMG skill-gap report directly.
- No India-specific no-show data. S4 and S5 are UK and vendor-sourced.
- Capterra, G2 and GoodFirms blocked automated reading. App-store reviews were not checked.

---

## 2. Facts (directly stated by a source)

| ID | Fact | Source |
|---|---|---|
| F1 | UK salons surveyed in Dec 2025 *reported* losing ~7% of monthly revenue to cancellations/no-shows, and 62% of clients cancel with under 24 hours' notice | S4 (vendor-commissioned) |
| F2 | India's government projects ~3 crore beauty & wellness job opportunities by 2030; women are ~66% of the workforce | S1 |
| F3 | A 2017-era Indian press source quotes salon staff attrition of 50–100% a year | S3 (old) |
| F4 | Many US stylist job openings come from replacing workers who leave; ~48% of hairstylists are self-employed | S7 |
| F5 | All six competitors claim multi-branch management under one login, and all six bundle billing/POS | V1–V6 |
| F6 | Only DINGG and Invoay state that staff can be limited to their own branch | V3, V6 |
| F7 | None of the six documents per-branch closed days or holidays | V1–V6 |
| F8 | Only Salonist documents a cancellation policy with a minimum notice time. Only DINGG says cancellations are logged in an audit trail. Invoay's docs show cancelled appointments with a "Deleted" status | V1, V3, V6 |
| F9 | Only Salonist, Zylu, and Invoay publish prices. Salonist prices **per location** (₹2,200–₹5,500/month, or ₹19,800–₹49,500/year, per location; groups get custom pricing). Invoay's multi-branch plan is ₹26,989/year **per branch** (ex-GST; yearly billing only). Zylu publishes ₹799–₹5,999/month without stating a per-store basis | V1, V4, V6; matrix §3 |
| F10 | Users of established salon software report lost appointment history after staff-calendar reassignment, appointments deleted in a freeze, and bookings on a day the salon was closed | S9, S10, S11 |
| F11 | Invoay claims a 4.9 Trustpilot rating; Trustpilot showed 3.3 from 90 reviews on 2026-11-11 | V6, S12 |

## 3. Interpretations (our reasoning; could be wrong)

| ID | Interpretation | Based on |
|---|---|---|
| I1 | Multi-branch login, roles and billing are **table stakes** in this market; a new product cannot win on them | F5 |
| I2 | Staff churn is high and staff move between branches, so **availability data goes stale quickly**. Correct shifts, branch hours and transfers matter more than booking-page polish | F2, F3, F4; vendors building "staff transfer" (V1, V3, V6) |
| I3 | Late cancellations are the costly kind, so a product should record **when** and **by whom** a cancellation happened, not just *that* it happened | F1, F8 |
| I4 | Treating a cancellation as a deletion (F8) destroys exactly the data an owner needs to see cancellation and no-show trends per branch | F8, F10 |
| I5 | **Branch-level closed days** are an under-served detail that causes real client-facing errors | F7, F10 (S11) |
| I6 | Per-branch pricing means a 2–10 branch owner feels cost growth directly, so price will be compared branch by branch | F9 |
| I7 | Vendor ratings and outcome claims cannot be used as evidence without checking them | F11 |

## 4. Unsupported hypotheses (no direct evidence yet; to test)

| ID | Hypothesis | How to test |
|---|---|---|
| H1 | Indian salon groups with 2–10 branches would use a scheduling/operations tool **beside** their billing tool if it fixes branch-level problems | Interviews Q1, Q2 |
| H2 | Branch managers reschedule by cancel + rebook, which inflates cancellation counts and loses the link to the original booking | Interviews Q6; trial-account test of a competitor |
| H3 | Stylists who work at more than one branch cause real double-bookings | Interviews Q5. **Weakened:** no loaded review mentioned double-booking (S9–S11) |
| H4 | Owners look at **branch workload** (who is busy or idle where) before money figures | Interviews Q8 |
| H5 | Owners treat booked value as collected money in current tools, leading to wrong decisions | Interviews Q9 |
| H6 | Branch managers want staff access limited to their branch, but most tools don't enforce it (F6) | Interviews Q4 |
| H7 | Regular clients who visit a different branch get an inconsistent result because the new stylist doesn't know their usual style (clipper levels, what was done) — *proposed by the developer, 2026-11-12* | Interviews Q11 |
| H8 | Walk-ins who find a branch full are lost because staff can't quickly see free slots at nearby branches — *proposed by the developer, 2026-11-12* | Interviews Q12 |
| H9 | The same client ends up with duplicate records at different branches, which splits their history and style notes — *from the developer's pain-point list, 2026-11-12* | Interviews Q13 |

---

## 5. Buyer segments and persona workflows

These are **reconstructed** from desk research, not interviews. Persona labels are roles, not real people.

### Segment A — Owner-operator of a 2–4 branch salon brand (India, metro/tier-2) · *economic buyer*
- **Who:** Founder who still visits branches, approves software spend, and probably already pays for a billing/GST tool (F5).
- **Daily job:** *"Keep every branch's chairs filled and staffed, without being at every branch."*
- **Workflow (reconstructed):**
  1. Morning: checks each branch's bookings and who turned up. Staff churn makes absences common (F3, I2).
  2. Moves a stylist from a quiet branch to a busy one. Vendors now build "staff transfer" for exactly this (V1, V3, V6).
  3. Sets branch holidays and festival closures, and has to make sure online booking respects them (F7, S11).
  4. Weekly: compares branches on bookings, cancellations and no-shows (I3).
- **Pains:** P1, P2, P3.

### Segment B — Operations / area manager of a 5–10 branch chain · *evaluator & champion*
- **Who:** Reports to the owners. Owns staff onboarding, access, service menu and standards across branches.
- **Daily job:** *"Keep access, hours and services consistent across branches, and catch the branch that's slipping."*
- **Workflow (reconstructed):**
  1. Gives new staff access only to their branch, and removes it when they leave. High churn makes this frequent (F3, F6).
  2. Keeps branch hours and closed days correct in the system (F7).
  3. Reviews cross-branch workload and cancellation reports. Needs those numbers to be trustworthy (I4).
- **Pains:** P4, P2, P5.

### Persona C — Branch manager / front desk · *daily user & influencer (not the buyer)*
- **Who:** Runs one branch's calendar all day: phone, WhatsApp, walk-ins.
- **Daily job:** *"Keep today's calendar accurate as clients cancel, move, or don't show."*
- **Workflow (reconstructed):**
  1. Moves an appointment to a slot that fits the stylist's shift and the branch's hours.
  2. Records a cancellation, ideally noting whether it was late (F1).
  3. Marks a no-show once the start time has passed. No vendor clearly documents this step (matrix §2).
  4. Must not see other branches' calendars unless allowed.
- **Pains:** P1, P3, P5.

*Secondary user:* the **stylist**, who views their own day. They may be self-employed or on chair rental (F4), which limits what data they should see.

---

## 6. Pains linked to evidence

| # | Pain | Who | Evidence | Strength |
|---|---|---|---|---|
| **P1** | Late cancellations and no-shows waste stylist time, and are poorly recorded (reminders exist, explicit no-show states don't) | A, C | F1 (S4), S5; matrix §2 no-show row | **Medium.** The data is vendor-sourced and UK-based |
| **P2** | Staff churn and staff moving between branches make availability unreliable | A, B | F2, F3, F4; staff-transfer features (V1, V3, V6) | **Medium** for churn (old India figure); weak for frequency |
| **P3** | Branch closed days and holidays aren't handled per branch, so clients get booked when a branch is closed | A, C | F7; S11 | **Weak to medium**: one user report plus a clear documentation gap |
| **P4** | Staff can see or change other branches' data; branch-limited access is rare. This includes **who can see client phone numbers** (MioSalon offers "masking customer contacts" on Premium; Fresha has a "client names only" permission) | B | F6; S8 | **Medium (supply-side).** No buyer quote yet |
| **P5** | Appointment history gets lost or overwritten (cancel = delete; calendar reassignment wipes history), so reports become untrustworthy | B, C | F8, F10 (S9, S10) | **Medium** |

### Developer-proposed pains (hypotheses, added 2026-11-12)

These came from the developer's own thinking, not from a source or an interview. They are therefore **hypotheses (H7–H9)**, not evidence-backed pains, until interviews confirm them.

| # | Pain | Who | Supporting signals (not proof) | Strength |
|---|---|---|---|---|
| **P6** | **A regular's "usual style" doesn't travel between branches.** *Story:* Arjun always gets "2 on the sides, 0 at the bottom" from Ravi at Koramangala. Ravi is off, so Arjun visits Indiranagar; the new stylist guesses, and Arjun leaves unhappy. | Client, stylist, owner | S8 says client history should be visible at every branch; Salonist (Expert) and Zylu offer before/after photos; Salonist offers notes. **Structured, cross-branch style records (e.g. clipper levels) were not seen documented** | **Hypothesis** (H7) |
| **P7** | **A walk-in finds the branch full and has to hunt for a slot.** *Story:* Karthik needs a haircut before an interview. Tambaram is full; he phones other branches one by one and gives up, while Chromepet had a free 3:30 slot. | Client, front desk, owner | Salon360 claims "one synchronised calendar" across locations; Salonist sells a WhatsApp booking assistant (add-on); DINGG reschedules via WhatsApp. **"Next free slot across all branches, nearest area first" was not seen documented** | **Hypothesis** (H8) |
| **P8** | **The same client has duplicate records at different branches.** *Story:* Priya books at Tambaram as "Priya S" and later at Chromepet as "Priya Suresh". The salon now has two records: her visit history is split, her style notes (P6) don't follow her, and reports count her as two clients. | Client, stylist, ops manager | Every competitor has a client list (CRM), but **how duplicates are prevented or merged across branches was not seen documented**. S8 says client history should be visible at every location | **Hypothesis** (H9) |

---

## 7. Uncertain assumptions and interview questions

**Interview status:** none conducted. Proposed: 5–8 calls (owners, ops managers, branch managers) from salon groups with 2–10 branches, mostly in India. **Requires founder approval and a consent script before any contact. Record no client data.**

| # | Uncertain assumption | Why it matters | Interview questions (open, non-leading) |
|---|---|---|---|
| A1 | Groups will adopt a tool **without billing/POS** (MVP exclusion) when every competitor bundles billing (F5) | If false, our scope fails in this market | Q1 "Walk me through the software you use from opening to closing." · Q2 "If your booking and billing were in separate tools, what would break?" |
| A2 | The buyer is the owner in 2–4 branch groups, and the ops manager in 5–10 branch chains | Decides whose success metrics the PRD serves | Q3 "The last time you changed software, who suggested it, who tested it, and who paid?" |
| A3 | Branch-limited access is a felt pain, not just a vendor feature (H6) | Justifies investing in authorization boundaries | Q4 "Tell me about a time someone at one branch saw or changed something they shouldn't have." |
| A4 | Stylists working across branches cause real conflicts (H3) | Decides effort on cross-branch conflict checks | Q5 "How often do stylists work at more than one branch? What happened the last time two bookings clashed?" |
| A5 | Reschedules are done as cancel + rebook, and managers care about the lost link (H2) | Drives explicit reschedule and cancel states | Q6 "Show me how you moved the last appointment. What did your reports show afterwards?" · Q7 "How do you tell a late cancellation from a no-show today?" |
| A6 | Owners want workload by branch first, and know booked value isn't collected money (H4, H5) | Shapes the summaries and their labels | Q8 "On Monday morning, what number do you look at first?" · Q9 "When your system shows a day's sales, is that money already received?" |

(Six assumptions are listed; the requirement is five.) Bonus question for P3: **Q10** "Tell me about the last holiday or closure. How did you stop clients booking that day?"

Questions for the developer-proposed pains (added 2026-11-12):
- **Q11** (P6 / H7): "When a regular client visits a different branch from usual, how does the new stylist know what they normally get? Tell me about the last time that happened."
- **Q12** (P7 / H8): "When a walk-in arrives and you're fully booked, what do you do? Tell me about the last time. Did you send them to another branch?"
- **Q13** (P8 / H9): "When a regular client visits a different branch, how does the front desk find their record? Have you ever found the same client saved twice?"

---

## 8. Problem / opportunity map

| Pain | What competitors offer (matrix §2) | Opportunity for our MVP (hypothesis) | Candidate measurable acceptance criterion (refine in Day 2 PRD) |
|---|---|---|---|
| P1 Cancel / no-show | Reminders everywhere; deposits (Salonist); a policy (Salonist only); no explicit no-show state | **Explicit states:** `booked → completed / cancelled / no_show`, with `cancelled_at`, `cancelled_by`, and a computed `is_late` | 100% of cancellations store who, when, and late/not-late; a no-show can only be set after start time on an active appointment |
| P2 Staff availability | Shifts and leave (4/6); staff *transfer* (3/6) | Staff ↔ branch assignment with shifts that must sit inside branch hours | A shift outside its branch's hours is rejected; a stylist can't be booked at a branch they aren't assigned to |
| P3 Branch closures | No per-branch holidays documented (0/6) | **Branch closed periods** (holiday, renovation) that block booking | Booking inside a branch closed period is rejected with a clear error, in 100% of seeded test cases |
| P4 Access | Branch-scoped access in 2/6 | **Deny-by-default** branch scoping: owner (all), branch manager (assigned branches), stylist (own schedule); organizations fully isolated | Automated tests: a branch manager gets 403/404 on another branch's and another organization's data |
| P5 History | Cancel shown as "Deleted" (Invoay); audit trail (DINGG only) | **Append-only history**; reschedule links old ↔ new; nothing hard-deleted | Every change creates a history entry; a reschedule references the original slot; 0 hard deletes |
| P6 Style continuity *(hypothesis)* | Before/after photos and notes (Salonist, Zylu); not structured or shown to be cross-branch | **Shared style record** on the customer (organization-wide): structured text fields such as clipper levels (0/1/2/3), what was done, and notes, visible to stylists at **any** branch. **Photos later**, only with the client's consent | A style record saved at Branch A is visible to a stylist at Branch B in 100% of test cases; a branch user still cannot see another branch's calendar or sales |
| P7 Walk-in, branch full *(hypothesis)* | Synchronised calendar (Salon360); WhatsApp assistants (Salonist add-on, DINGG) | **"Find next free slot" across all branches**, filtered by service and sorted by the **area name the client types** (e.g. "Tambaram"). Each branch lists the areas it serves; matching ignores capital letters; if nothing matches, show all branches. **No GPS.** Other branches show **free/busy only** (no client names or sales) | For a service and a typed area, results list free slots from all branches, matching-area branches first; every suggested slot passes the same conflict checks as normal booking; unknown area → all branches shown, not an error |
| P8 Duplicate client records *(hypothesis)* | Client lists everywhere; duplicate handling not documented | **One client record per person across the whole organization**, matched by **phone number** (unique within the organization). Booking at any branch finds the existing record instead of creating a new one. Prototype uses fake numbers only | Creating a client with a phone number that already exists in the organization is blocked (or offers the existing record) in 100% of test cases; the same client's visits from two branches appear in one history |
| (Governance) | n/a | Summaries say **"Booked value (not collected)"** | No UI label or API field calls booked amounts "revenue" |

**Out of scope (unchanged):** POS/payments, deposits, inventory, payroll, loyalty, marketing, marketplace, mobile apps. Deposits appear above only as competitor context.

**Developer decisions for P6 and P7 (2026-11-12):**
- **One search engine, two doors.** The cross-branch "find next free slot" search is built once. **Door 1, the front desk screen, is in the MVP.** **Door 2, WhatsApp self-booking by clients, comes later** (an external messaging integration that needs founder approval), on top of the same engine and rules.
- **Typed area name, no GPS.** Clients (or the receptionist) type an area such as "Tambaram". Simpler to build, and no location tracking.
- **Style records are text-only in the MVP.** No photos and no stylist mobile app (mobile apps are excluded). Prototype uses fake data only.

**Later idea (developer, 2026-11-13): after-visit WhatsApp feedback.** Not a pain point: competitors already offer review collection (Zylu "Google Review Collection"; MioSalon Premium "Increase Google 5 star ratings and reviews"), and it needs messaging, which is outside the MVP. Recorded so it isn't lost:
- *Story:* after Arjun's fade, he gets a WhatsApp message asking how it went. He replies with his own comment and a selfie. It's saved against that appointment, Ravi and the branch.
- **Trigger:** the appointment moves to `completed` (already in the MVP state model).
- **The client's own words only.** We store exactly what the client sends; nothing is pre-written or edited.
- **Public sharing needs separate consent** (e.g. "Can we share this?" → client replies YES). Photos are personal data.
- **Google:** the message may include a link to the salon's Google review page, but **nothing is posted to Google on the client's behalf**. Google reviews can only come from the client's own account, and pre-written reviews break Google's rules.

---

## 9. How to verify this document
1. Open any 3 URLs from §1 and the matrix §1, and confirm the cited statement is still there. Note the date you checked.
2. Check that each pain in §6 cites at least one F/S/V ID, and that §4 hypotheses cite **no** source as proof.
3. Check that every number in §2 has a source *type*. Vendor-sourced numbers must say so.
4. Before any interview, get founder approval. Then replace "reconstructed" persona notes with real, anonymized findings.
