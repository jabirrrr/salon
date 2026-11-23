# Day 01 — Daily Report (v2)

| Field | Value |
|---|---|
| Date | 2026-11-11 |
| Developer | Mohamed Jabir |
| Phase | Research — discover the salon problem and buyers |
| Status | **Submitted.** Research docs rewritten from scratch with AI assistance. All §6 checks were done by the developer, and the reflection in §8 is in the developer's own words |

## 1. Summary
Restarted the Day 1 research using **Salonist** as the anchor product, then compared it with five similar India-focused salon tools: MioSalon, DINGG, Zylu, Salon360 and Invoay. Rewrote the market/buyer research with fresh sources (Indian government/press, UK trade press, US BLS, user reviews). The earlier version was moved to `docs/_archive/v1-2026-11-11/` (now `day-01/backup/v1-2026-11-11/`), not deleted. **No interviews were conducted.**

## 2. Deliverables
| File | Contents |
|---|---|
| [day-01/research/01-competitor-matrix.md](../research/01-competitor-matrix.md) | 6 products, official sources dated 2026-11-11; capability matrix; published vs unknown pricing; vendor-claim spot-checks; review summary |
| [day-01/research/01-market-and-buyer-research.md](../research/01-market-and-buyer-research.md) | Evidence register (S1–S12, V1–V6); facts F1–F11, interpretations I1–I7, hypotheses H1–H9; 2 buyer segments + 1 user persona; evidence-backed pains P1–P5 plus developer-proposed P6–P8; assumptions A1–A6 with Q1–Q13; problem/opportunity map |

## 3. Acceptance conditions
| Condition | Status |
|---|---|
| ≥4 competitors with dated source URLs | Met: 6, each with a per-row accessed date |
| 3 persona workflows + 5 pains linked to evidence | Met: all 5 pains cite source IDs |
| 5 uncertain assumptions + interview questions | Met: 6 assumptions, 10 questions |
| Facts / interpretations / hypotheses separated | Met: research doc §2–§4 |

## 4. Key findings
- All six products bundle **billing/GST/POS** with booking, and all claim multi-branch login. That is table stakes.
- **Gaps:** none documents per-branch holidays or closed days. Only 2 of 6 limit staff to their own branch. Only Salonist documents a cancellation policy. Invoay's docs label cancelled appointments "Deleted".
- **Pricing (India + global, monthly + yearly, checked in a browser):** only 3 of 6 publish prices.
  - Salonist: ₹2,200 / ₹4,000 / ₹5,500 per month, or ₹19,800 / ₹36,000 / ₹49,500 per year, **per location**; USD $59 / $109 / $179 per month.
  - Zylu: ₹799–₹5,999 per month, or ₹625–₹4,999 per month billed yearly; USD $24–$249 per month.
  - Invoay: **yearly only**, ₹8,089 – ₹26,989 per year (Expand is **per branch**); USD $468 / $756 / $1,140 per year.
  - MioSalon and DINGG publish none. Salon360 has only a third-party listing (₹1,000/month per outlet).
- **Vendor claims failed spot-checks:** Invoay claims 4.9 on Trustpilot, but the site showed 3.3 from 90 reviews.
- **Weak spots:** no-show figures are UK and vendor-sourced; India attrition data is old (≈2017); no recent independent India market-structure numbers were found.
- **My own pain-point ideas (added 2026-11-12, labelled as hypotheses until interviews):**
  - **P6, style record across branches:** a regular's usual style (e.g. clipper levels 0/1/2/3, notes) is saved once and visible at every branch, so another stylist can repeat it. Text-only in the MVP; photos later, with consent.
  - **P7, find the next free slot across branches:** when a walk-in finds a branch full, search all branches by service and the **area name the client types** (e.g. "Tambaram"; no GPS). One search engine with two doors: the **front desk screen in the MVP**, **WhatsApp later**.
  - **P8, duplicate client records across branches:** the same client saved twice under different names at different branches splits their history and style notes. Fix idea: one record per client across the salon, matched by phone number. Who can see client phone numbers was folded into P4 (access).
  - **Decision (2026-11-13): P6 and P7 are the product's headline features.** They are built after the safety core and one-record-per-client, and stay hypotheses until interviews confirm them (details in the Day 2 scope doc §3).
  - **Later idea (2026-11-13), after-visit WhatsApp feedback:** when an appointment is completed, the client gets a WhatsApp message and replies with their own comment and/or photo, saved per stylist and branch. Public sharing only with the client's consent; an optional Google review link, but nothing posted to Google for them. Not a pain point (competitors already offer it, and messaging is outside the MVP).

## 5. Validation performed
- Scripted checks: 6 competitor rows with dates; 3 personas; 5 pains all citing evidence IDs; 6 assumptions; Q1–Q9 matched (Q10 also present); fact, interpretation and hypothesis sections present; internal link resolves.
- No code exists yet, so there are no automated tests.
- Capterra, G2 and GoodFirms blocked automated access. DINGG's help site and MioSalon's pricing returned no readable content.

## 6. My verification (developer completes)
- [x] Opened 3 competitor URLs and checked the cited wording (2026-11-11):
  - **Salon360** appointment page: found. Slot "blocked for every channel, every device and every location."
  - **Invoay** features page: found both "store-wise permissions" and "no double booking."
  - **DINGG** chain-management page: "managers see their branch" **not found** there. I then found it on DINGG's homepage, in the "The right access for the right person" section: "Owners see everything, managers see their branch, stylists see their day." The matrix citation was corrected to point to the homepage.
- [x] Checked Salonist's pricing page by hand (2026-11-11):
  - With **Annual** selected, the plan cards showed Essential ₹1,650, Advance ₹3,000 and Expert ₹4,125 per month.
  - In the calculator (Advance, Annual, 6 staff), setting **Locations to 2** gave **INR 6,000/mo, "INR 72,000 billed yearly"**, double the 1-location price, with the note "Groups of 2 locations get custom pricing, migration and per-branch training." This confirms Salonist's list price is **per location**.
- [x] Checked Invoay's pricing and Trustpilot score (2026-11-11):
  - **(a) Pricing: confirmed.** Expand shows "₹2,249/month, billed yearly", "₹26,989 a year + GST = ₹31,847" (list ₹29,988), and "For 2 to 9 branches. **Price is per branch**." Start (₹674) and Grow (₹1,349) are also labelled "/month, billed yearly". The billing selector offers only **1 year (save 10%), 2 years (save 20%) and 3 years (save 30%), paid upfront, with no monthly option**. Expand per branch: 2 years ₹47,981 + GST (₹1,999/mo); 3 years ₹62,975 + GST (₹1,749/mo). The full 1/2/3-year table was added to matrix §3.4.
  - **(b) Trustpilot: confirmed.** TrustScore **3.3 ("Average") from 90 reviews**, versus Invoay's own claim of "4.9 on Trustpilot". Trustpilot also shows "No recent history of asking for reviews… reviews may not be representative" and "Hasn't replied to negative reviews". The visible reviews date from 2021, including a 1-star review about sales promises and slow support.
- [x] Can explain why "cancelled shown as Deleted" matters for our reports. In my words: *"The manager loses cancellation history, so reports are wrong. We never delete it; we mark it cancelled with who, when, and whether it was late."*
- [x] Can explain why per-branch closed days are an opportunity. In my words: *"None of the six competitors document it, and clients get booked when the branch is closed"* (see S11).

## 7. Blockers / open items
1. Interviews need founder approval (live customer communication).
2. India market-structure and attrition data needs a primary source (B&WSSC/KPMG skill-gap report).
3. Review sites need manual reading in a browser.
4. Prices for MioSalon, DINGG, Zylu and Salon360 need a demo or quote.

## 8. Reflection (developer writes)
- What I learned: Salonist prices per location, not per account. I confirmed it myself: setting Locations to 2 doubled the price.
- What I'm unsure about: whether salons will use a tool without billing. All six competitors bundle billing/GST, and our MVP excludes it (assumption A1; to test in interviews, Q1–Q2).
- Decision I'd defend: cancel is never delete. Keeping the cancelled appointment, with who cancelled, when, and whether it was late, keeps the history so the branch reports stay true.

## 9. Day 2 plan
Turn the opportunity map into PRD acceptance criteria: appointment states (booked, cancelled with late flag, no-show, rescheduled as a linked change), branch closed periods, conflict rules, and branch-scoped authorization. Label summaries "booked value", never "revenue".
