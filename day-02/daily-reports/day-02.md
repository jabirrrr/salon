# Day 02 — Daily Report

| Field | Value |
|---|---|
| Date | 2026-11-12 |
| Developer | Mohamed Jabir |
| Phase | Research — map salon operations and validate scope |
| Status | **Complete.** Updated to match the Day 1 changes (P6–P8) and later decisions (§2a–§2d); the developer re-ran the check script on 2026-11-16 (25/25, §5). Research docs written with AI assistance. The §5 answers and traces and the §7 reflection are the developer's own words, with review edits marked or noted |

## 1. Summary
Turned the Day 1 research into journeys for 4 roles, a one-week walkthrough at a fictional 3-branch salon, and 31 testable scenarios (13 negative, 9 edge). Also added a Must/Should/Later matrix, 2 differentiators to test, 8 dependencies, 5 design-partner profiles, the top 3 technical and top 3 business risks, and an interview script with hypotheses H1–H12. Day 1 was updated on the evening of 2026-11-12 with three developer-proposed pains (P6 style record, P7 cross-branch walk-in search, P8 duplicate clients); Day 2 now covers them (see §2a). **No interviews or design-partner conversations were conducted.** All people, branches and customers are fictional.

## 2. Deliverables
| File | Contents |
|---|---|
| [day-02/research/02-workflows-and-validation-plan.md](../research/02-workflows-and-validation-plan.md) | Day 1 decisions K1–K6 (unchanged); fictional setup; one-week walkthrough; journeys for owner, branch manager, receptionist, stylist; scenarios SC-01 to SC-30 (+SC-12b); appointment state model; hypotheses H1–H12 with pass/fail signals; interview script and card sort; empty findings template; decisions D1–D7 |
| [day-02/research/02-scope-and-risks.md](../research/02-scope-and-risks.md) | MVP boundary; Must/Should/Later matrix; 2 differentiators; dependencies DEP-1 to DEP-8; design-partner profiles DP-1 to DP-5 (no real businesses named); risks T1–T3 and B1–B3 |
| [day-02/scripts/check_day02_docs.py](../scripts/check_day02_docs.py) | Re-runnable checks of the acceptance conditions |

## 2a. Update after the Day 1 changes (2026-11-12 evening)
Day 1 gained P6–P8, H7–H9, Q11–Q13 and three developer decisions. Day 2 was updated to match, with the developer's choice of **Must, pending approval**:
- **Day 1 decisions carried in** as K7 (one customer per phone), K8 (text-only style record), K9 (front desk slot search across branches by typed area).
- **Matrix:** "Next available slots" and the duplicate-phone rule moved from Should to Must; the style record moved from Later to Must. WhatsApp self-booking and style photos stay Later.
- **Scenarios SC-26 to SC-30** added (walk-in search, area matching, duplicate phone, style record at another branch, search shows free/busy only).
- **New proposals D6 and D7**, because these features let staff see past their own branch.
- **Renumbered** Day 2's own H7–H9 → H10–H12 and Q11–Q13 → Q14–Q16, because Day 1 now uses those IDs for different things.
- **Interview script** now includes Day 1's Q11–Q13; the full script is 44 minutes, so Q3 and Q16 are skipped by default to stay within 40.

## 2b. Update on 2026-11-13: after-visit feedback idea
Added one **Later** row to the scope doc's priority matrix: **after-visit WhatsApp feedback**. When an appointment is completed, the client is asked for feedback on WhatsApp and replies with their own comment and/or photo. Public sharing needs the client's consent, and nothing is posted to Google on the client's behalf. No Must/Should items, scenarios, hypotheses or decisions changed. Day 1 records it as a Later idea, not a pain point.

## 2c. Decision on 2026-11-13: P6 and P7 are the headline features
I chose **P6 (style record that follows the client)** and **P7 (find the next free slot at any branch)** as the product's **headline features**. They were already Must; this makes them the main things we show and sell. Recorded in the scope doc §3:
- The two differentiators are **unchanged**; the headline features are built on top of them.
- **Build order:** safety core (T1–T3) → one client record per phone → P6 and P7. "Headline" doesn't mean "built first", because P7 needs the conflict and closed-hours checks, and P6 needs one record per client.
- Both are still **hypotheses (H7, H8)** until interviews (Q11, Q12) confirm them.
- **D6 and D7 were sent to Razeen and approved** (reply: "Approved", 2026-11-14), so both headline features are cleared to build.

## 2d. Workflow at a glance (added 2026-11-15)
One flowchart of the whole system, from setup to the weekly summary, so the workflow can be explained in one picture. The step-by-step explanation is in the workflows doc §1a.

![Complete salon workflow: setup, booking, safety checks, outcomes and weekly summary](../research/02-workflow-flowchart.svg)

## 2e. Workflow by role: swimlane flowchart (added 2026-11-17, redone after mentor feedback)
The mentor wanted to see **what the owner, the branch manager and the receptionist each do**, with arrows that follow the process. I replaced the earlier detailed chart with a **swimlane** chart: one column per role (owner, branch manager, receptionist, stylist, system checks, system rejections), 67 boxes and 76 arrows in 8 steps, from setup to the weekly summary, plus a "Who can do what" table. It uses Day 2 research only, not the Day 3 PRD. The chart and a step-by-step table are in the workflows doc §1b; **the full chart is printed on the last A3 pages of this PDF**, and an editable draw.io copy is in the zip.

## 3. Acceptance conditions
| Condition | Status |
|---|---|
| ≥12 realistic scenarios, ≥5 negative/edge | Met: 31 scenarios, 13 negative + 9 edge. SC-24 (walk-in) and SC-25 (service overrun) were added during the review against the mentor's checklist (developer + AI) so the set covers common front-desk situations. SC-26 to SC-30 were added after the Day 1 update (§2a) |
| Clear Must/Should/Later priority matrix | Met: scope doc §2. During the review against the mentor's checklist (developer + AI), the matrix was cross-checked against the scenario table and two mismatches were fixed: SC-23 (weekly summary) moved from Should to Must, and the late / salon-initiated cancellation split moved into Must (needed for Differentiator 2). SC-24 and SC-25 were added to the matrix. All 26 scenario priorities then matched their matrix rows. After the Day 1 update (§2a), three matrix items moved to Must and SC-26 to SC-30 were added; all 31 priorities match |
| 3 most important technical and business risks with mitigations | Met: T1–T3 and B1–B3, each with a mitigation and a warning signal. During the review against the mentor's checklist (developer + AI), likelihood/impact ratings were added to the business risks, along with a "why these 3" note for each table and an "Other risks considered" table (too much to build in 10 days; customer privacy). B2's status was updated to "approval requested" |
| Interview script and hypotheses, not fabricated findings | Met: script in workflows doc §7.3; H1–H12 in §6; findings template left empty. During the review against the mentor's checklist (developer + AI): the script was trimmed from 43 to 40 minutes to match the 30–40 minutes promised to the founder; neutral "has it ever happened?" questions were added before Q4, Q5 and Q9 (their wording is unchanged); the approval status in §7.1 was updated to "requested"; and a note was added that 5 interviews give direction, not proof. After the Day 1 update (§2a), Day 1's Q11–Q13 were added, so the full script is 44 minutes; Q3 and Q16 are skipped by default, and a practice run must confirm it fits in 40 |

**Check script output** (run by the AI assistant on 2026-11-12 after the Day 1 update in §2a; the developer's own runs are recorded in §5):
```
25/25 checks passed
exit=0
```
This checks structure and wording only, not whether the scenarios are realistic. No app code exists yet, so there are no app tests.

## 4. Decisions needing approval (D1–D5 awaiting reply; D6–D7 approved)
| # | Proposal | Approver |
|---|---|---|
| D1 | Add a receptionist role (books, moves and cancels for assigned branches; cannot edit staff, shifts, hours or closures) | Razeen |
| D2 | Explicit `rescheduled` state, linked to the new booking | Razeen |
| D3 | Another organization's data returns 404; another branch in the same organization returns 403 | Razeen |
| D4 | One org-level late-cancellation window, default 24 h | Razeen |
| D5 | A new closure or absence never auto-cancels bookings; they go to a "Needs action" list | Razeen |
| D6 | Cross-branch slot search: staff see other branches' free/busy times only, and may book a walk-in into another branch's free slot through the search | Razeen: **Approved** 2026-11-14 |
| D7 | Customers shared across the organization: one record per phone; stylists see the text style record only for customers on their own schedule | Razeen: **Approved** 2026-11-14 |

Razeen is both mentor and founder, so D1–D5 went to Razeen in one message on 2026-11-12. D6 and D7 were added later that evening (after the Day 1 update), sent to Razeen as a follow-up, and **approved on 2026-11-14** (reply: "Approved"). D1–D5 are still awaiting a reply.

## 5. My verification (developer completes)
- [x] Ran `python scripts/check_day02_docs.py` myself. First run (2026-11-12, before the checklist-review changes): 25/25 checks passed
- [x] Re-ran it (2026-11-12, after the checklist-review changes, before the Day 1 update): all 25 lines PASS, "26 found" scenarios, `25/25 checks passed`. (An earlier attempt failed with "No such file or directory" because of a wrong relative path; it was re-run with the full path.)
- [x] Re-ran it on 2026-11-16, after the Day 1 update (§2a) and the later changes (§2b–§2d), from the repo root in PowerShell: all 25 lines PASS, "31 found" scenarios (N=13, E=9), 12 hypotheses, `25/25 checks passed`. Full output:
  ```
  PS E:\webverse files\claude\salon> python "E:/webverse files/claude/salon/scripts/check_day02_docs.py"
  [PASS] At least 12 scenarios -> 31 found
  [PASS] At least 5 negative/edge -> N=13, E=9
  [PASS] Scenario IDs unique
  [PASS] Every scenario has a priority
  [PASS] Journey for Owner
  [PASS] Journey for Branch manager
  [PASS] Journey for Receptionist
  [PASS] Journey for Stylist
  [PASS] Walkthrough mentions /3 branches|North, \*\*Central\*\*, \*\*South/
  [PASS] Walkthrough mentions /cross-branch/
  [PASS] Walkthrough mentions /cancel/
  [PASS] Walkthrough mentions /absent|sick/
  [PASS] Walkthrough mentions /closure|holiday/
  [PASS] Walkthrough mentions /STAFF_CONFLICT/
  [PASS] Must/Should/Later matrix
  [PASS] 3 technical risks -> 3
  [PASS] 3 business risks -> 3
  [PASS] 2 differentiators
  [PASS] 5 design-partner profiles
  [PASS] Dependencies listed
  [PASS] Interview script present
  [PASS] Hypotheses with pass signals -> 12 hypotheses
  [PASS] Findings template is still empty (no fabricated findings) -> 5 rows
  [PASS] No claims of validation
  [PASS] 'revenue' used only in a warning context

  25/25 checks passed
  ```
- [x] Traced 3 scenarios to a pass/fail test (IDs: SC-07, SC-14, SC-20). My traces:

  **SC-07 (service must fit before closing)**
  - Setup: Central closes at 20:00. The Hair colour service takes 120 minutes.
  - Action: Request Hair colour at 18:30.
  - Pass if: The request returns `OUTSIDE_BRANCH_HOURS` and no booking is saved.
  - Why: The service would end at 20:30, after Central closes.
  - *(Review note by the AI pair-programmer: the setup should also say a stylist is on shift at Central until 20:00 and free that evening, so the test can only fail on closing hours, not with `STAFF_NOT_ON_SHIFT_AT_BRANCH`.)*

  **SC-14 (no-show only after start)**
  - Setup: An appointment is in state `booked` and starts at 15:00.
  - Action (14:50): Try to mark the appointment as a no-show.
  - Pass if: The request returns `TOO_EARLY_FOR_NO_SHOW` and the appointment stays `booked`.
  - Action (15:20): Try to mark the same appointment as a no-show.
  - Pass if: The appointment is saved in state `no_show`, with `marked_by` and `marked_at` recorded.
  - Why: Staff can mark an appointment as a no-show only after its scheduled start.

  **SC-20 (branch and organization isolation)**
  - Setup: Sign in as a manager assigned only to Central. Seeded test data includes a booking in another branch of the same organization and a booking in a different organization.
  - Action (same organization): Request the booking from the unassigned branch.
  - Pass if: The API returns HTTP `403` with no booking data, and the attempt is logged.
  - Action (different organization): Request the booking from the other organization by ID.
  - Pass if: The API returns HTTP `404` with no booking data, and the attempt is logged.
  - Why: Under D3, `403` signals that the manager lacks access to a branch within their own organization, while `404` prevents a caller from confirming that a booking ID exists in another organization.

  *(Review edits by the AI pair-programmer: exact error codes in SC-14, `marked_by`/`marked_at` in SC-14, "seeded test data" and "attempt is logged" in SC-20.)*
- [x] Explained why the database must block double bookings (T1, SC-11). In my words:
  *"At .150 and .170, both requests get 'ST1 is free' because each check happens before either request saves a booking. If the app relies on those checks alone, both bookings are in the database after .220. With the database enforcing the overlap rule, A's save succeeds and B's save at .220 is rejected because A's active booking already overlaps it, even though B's earlier check passed."*
- [x] Explained why `rescheduled` is its own state (D2, H2). In my words:
  *"Cancel + rebook gives Central a weekly cancellation count of 18, and the owner can't tell from the summary which customers were actually lost. With a `rescheduled` state and a link to the new booking, the owner sees 10 cancellations and 8 reschedules and can tell them apart. Any move made within 24 hours would also inflate the late-cancellation count under cancel + rebook, unfairly treating a customer who moved their appointment as one who cancelled late. This tests Day 1 hypothesis H2: branch managers use cancel + rebook today, losing the link between bookings and distorting cancellation statistics."*
  *(Review edit by the AI pair-programmer, agreed by the developer: removed "and no-show" from the last sentence, because a reschedule happens before the start time and cannot change no-show counts.)*

## 6. Blockers / open items
1. **Founder approval** to contact interviewees and design partners (DEP-1), including the consent wording. Requested from Razeen 2026-11-12 (one combined message with item 2); awaiting reply.
2. **Mentor decisions D1–D7.** These are needed before the Day 3 data model. D1–D5 requested 2026-11-12; awaiting reply. **D6–D7 approved 2026-11-14.** If there's no reply on D1–D5 by Day 3, the PRD will mark them as "assumed".
3. **Database choice** that can enforce "no overlap" (DEP-3). This is a Day 3 task.
4. The Day 1 open items (primary India data, manual review-site reading, competitor pricing quotes) are still open.

## 7. Reflection (developer writes)
- What I learned: Two receptionists can both check a stylist's slot and see it as free before either booking is saved. When the overlap rule is enforced in the database, the database catches the conflict when the second request tries to save.
- What I'm unsure about: H10, whether most salons with 3 or more branches have dedicated receptionists. I'd ask who actually takes care of booking at each branch, to see whether we need a separate receptionist role in the MVP. *(Review edit by the AI pair-programmer, agreed by the developer: "H7" renumbered to "H10" because Day 1 now uses H7 for the style record.)*
- Decision I'd defend: D2, because linking the original appointment to its replacement preserves booking history. Without that link and the `rescheduled` state, cancel + rebook would inflate the weekly cancellation count and make moved appointments look like lost bookings.

## 8. Day 3 plan
1. **Rank the Must list first.** There are 28 Must scenarios (5 added after the Day 1 update), which may be too many for Days 4–10. Mark which ones protect the core safety rules (T1 double booking, T2 branch access, T3 closed days and hours), so those are built first if time runs short.
2. Write PRD acceptance criteria and the data model based on D1–D7 (marked "assumed" if not yet approved). Add the new error codes `START_IN_PAST` and `DUPLICATE_PHONE`.
3. Choose the stack and database so the double-booking rule (T1) is enforced at write time.
