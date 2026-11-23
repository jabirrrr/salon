# 01 — Competitor Matrix: Salonist and Similar Salon Software

| Field | Value |
|---|---|
| Phase | Day 1 — Research (fresh start, v2) |
| Author | Mohamed Jabir (with AI pair-programmer assistance) |
| Evidence accessed | 2026-11-11 (every source in this document) |
| Anchor product | [Salonist](https://salonist.io/), chosen by the developer as the reference product |
| Previous version | Archived at `day-01/backup/v1-2026-11-11/` (not used as a source for this version) |
| Status | Draft for mentor review. No vendor sales calls or trial accounts. Nothing here was hands-on tested. |

## How to read this document

| Label | Meaning |
|---|---|
| **C** (Confirmed) | Stated on the vendor's own page or help article, fetched 2026-11-11. The vendor *claims* it; we have not tested it. |
| **P** (Partial) | Something related is stated, but not the full capability (e.g. staff can be *transferred* between branches, but fixed branch assignment isn't described). |
| **C\*** | Claimed in a single marketing line with no detail on how it works. |
| **NF** | Not found on the pages we read. It does **not** mean the product lacks it. |
| **U** (Unknown) | Not published, or our sources conflict. Needs a quote, a demo, or a re-check. |
| **V-claim** | A vendor's numeric marketing claim. Not independently verified. |

**How competitors were chosen:** products similar to Salonist, meaning all-in-one salon software for small and mid-sized businesses, selling in India (some also in the Gulf and elsewhere), with appointments, billing, and multi-branch support. Candidates came from search results and review-site "alternatives" lists. Global enterprise tools (Zenoti) and US-first tools (Vagaro, Boulevard) were deliberately left out to keep the comparison like-for-like.

**Scope:** we compare only what our MVP covers (branches, roles, staff, services, hours, booking, conflicts, reschedule, cancellation, no-shows, summaries). Billing/POS/inventory is noted as context only, because our MVP excludes it.

## 1. Competitors and sources

| # | Product | Company / market | Official pages fetched | Accessed |
|---|---|---|---|---|
| SN | **Salonist** (anchor) | India + Gulf; INR pricing shown | [Pricing](https://salonist.io/pricing) · [Locations](https://salonist.io/features/locations) · [Employee](https://salonist.io/features/employee) · [Appointment](https://salonist.io/features/appointment) · [Help: booking settings](https://help.salonist.io/en/collections/9077305-booking-settings) · [Help: other settings](https://help.salonist.io/en/collections/9549493-other-settings) | 2026-11-11 |
| MS | **MioSalon** | India-origin; claims 50+ countries | [Home](https://www.miosalon.com/) · [Pricing](https://www.miosalon.com/pricing) · [Multi-location](https://www.miosalon.com/features/manage-multi-location) · [Staff](https://www.miosalon.com/features/staff-management) · [Appointments](https://www.miosalon.com/features/schedule-appointment) · [Support](https://support.miosalon.com/support/home) | 2026-11-11 |
| DG | **DINGG** | India; claims 16 countries | [Home](https://dingg.app/) · [Salon chain management](https://dingg.app/in/features/salon-chain-management-software) · [Staff management](https://dingg.app/features/salon-staff-management-software) · [Pricing (demo page)](https://dingg.app/pricing) | 2026-11-11 |
| ZY | **Zylu** | India; INR and USD pricing | [Home](https://zylu.co/) · [Pricing](https://zylu.co/pricing-salon-growth-management-software/) · [Features](https://zylu.co/features/) · [FAQ](https://zylu.co/faq/) | 2026-11-11 |
| S3 | **Salon360** (HarRise Technologies OPC Pvt Ltd) | India | [Home + FAQ](https://salon360app.com/) · [Appointment booking](https://salon360app.com/features/appointment-booking/) · [Staff](https://salon360app.com/features/staff-management/) · [Reports](https://salon360app.com/features/analytical-reports/) · [POS](https://salon360app.com/features/point-of-sale/) | 2026-11-11 |
| IV | **Invoay** | India first; also UAE, KSA, UK, US | [Salon software](https://invoay.com/salon-management-software/) · [Pricing](https://invoay.com/pricing/) · [Features](https://invoay.com/software-features/) · [Docs: SimplePOS](https://docs.invoay.com/simplepos/) · [Docs: appointments](https://docs.invoay.com/simplepos/appointments/) | 2026-11-11 |

Fetch notes: some pages were read through a summarizing fetch tool, so short phrases are close paraphrases. DINGG's help site and MioSalon's pricing table appear to load by script and returned no content. Salon360 has no pricing page (404) and no help centre.

## 2. Capability matrix (MVP-relevant only)

| Capability | Salonist | MioSalon | DINGG | Zylu | Salon360 | Invoay |
|---|---|---|---|---|---|---|
| Multiple branches, one account | C | C ("multiple locations in a single login") | C ("one login… all your branches") | C ("Multi-Store Access") | C ("one synchronised calendar") | C ("every branch… on one dashboard") |
| Staff assigned to branches | P (help article: transfer staff to another outlet) | NF | P (transfer staff between branches) | NF | P (stylist availability tracked per location) | P (staff transfer across branches) |
| Roles / permissions | C | C | C | C | C | C |
| …**scoped by branch** | NF | NF | **C** ([homepage](https://dingg.app/): "managers see their branch"; the chain page only says "role-based access") | NF | NF | **C** ("store-wise permissions") |
| Service prices differ per branch | NF | NF | P (location-specific pricing) | NF | NF (third-party only) | P (branch price list) |
| **Branch** hours / closed days / holidays | P (days off auto-block; booking-page hours). Per-branch: NF | NF (staff hours only) | NF | NF | NF (staff days off only) | NF |
| Staff shifts / leave | C | C | C (rosters, time-off approval) | NF (attendance only) | P (shifts; absence blocks) | C |
| Double-booking prevention | NF on vendor pages (a G2 reviewer praises it) | C (wording also says staff can "accommodate double bookings") | P (rooms/machines only) | C\* (no mechanism described) | **C** (slot blocked "for every… location") | **C** (staff + room; buffer time) |
| Rescheduling | C | C (drag-and-drop) | P (via WhatsApp assistant) | NF | C (client self-service) | C (client via reminder; staff move) |
| Cancellation policy / notice window | **C** (policy text, minimum cancellation time) | NF | NF | NF | NF | NF |
| Cancellation recorded as status / history | NF | NF | C (logged in audit trail) | NF | NF | P (docs show cancelled appointments with a **"Deleted"** status) |
| No-show handling | P (deposit at booking; no-show marking NF) | NF (reminders only) | NF | NF | NF (reminders only) | C\* ("no-show tracking", deposit) |
| Waitlist | C (**Expert plan only**; confirmed in browser) | NF | C | NF | C | C\* |
| Cross-branch reporting | C (**Expert plan only**) | C ("centralized reports") | C (compare branches) | NF (third-party only) | P (POS page oversight) | C (branch-wise + consolidated) |
| Billing / GST / POS / inventory bundled (context) | Yes | Yes (GST NF) | Yes | Yes | Yes | Yes |

### What the matrix shows (interpretation, not fact)
1. **Multi-branch login, roles, and some reporting are table stakes.** All six claim them.
2. **Branch-scoped access is rare.** Only DINGG and Invoay say staff are limited to their branch. The other four describe roles, but not branch limits.
3. **Branch-level closed days and holidays are a gap.** None of the six documents per-branch holidays. Where hours exist, they are per staff member or for the whole booking page.
4. **Cancellation handling is shallow.** Only Salonist documents a cancellation policy. Only DINGG says cancellations are logged in an audit trail. Invoay's docs label cancelled appointments "Deleted", which mixes up *cancelled* with *removed*. That is exactly the distinction our growth focus targets.
5. **No-shows get reminders, not states.** No vendor clearly documents marking an appointment as a no-show and reporting on it.
6. **Everyone bundles billing/GST.** In this market, billing is the core product, and scheduling is one module of it.

## 2b. Pros and cons by product

"Pros" are mostly **vendor claims** (not hands-on tested). "Cons" come from **gaps found**, **review complaints**, or **pricing**. Items marked *(dev-verified)* were checked by the developer on 2026-11-11.

### What every product highlights (table stakes)

| Common feature | Seen in |
|---|---|
| Multi-branch management from one login | All 6 |
| Online booking (website, Google, Instagram, WhatsApp) | All 6 |
| Billing / POS, with GST in India | All 6 |
| Staff roles and permissions | All 6 |
| Reminders to reduce no-shows (WhatsApp/SMS) | All 6 |
| Memberships, packages, loyalty | Nearly all |
| Reports (sales, staff, appointments) | All 6 |
| Inventory / product stock | Nearly all |

### Common gaps

- Per-branch holidays / closed days documented: **0 of 6**
- Explicit no-show marking and reporting: **0 of 6** clearly documented
- Cancellation policy with a notice window: **only Salonist**
- Staff limited to their own branch: **only DINGG and Invoay**

### Salonist (anchor)

| Pros | Cons |
|---|---|
| Clear published prices; unlimited staff on every plan | **Priced per location**: 5 branches cost about 5× *(dev-verified)* |
| Cancellation policy and deposits documented (only one of the six) | Multi-branch reporting and waitlist are **Expert plan only** (₹5,500/mo) |
| 7-day free trial, no card, no contract | No documented branch-limited access or per-branch holidays |
| 40+ integrations, 13 languages, Gulf payment options | Rating badges don't match review sites (claims G2 5.0; G2 shows ~4.6) |

### MioSalon

| Pros | Cons |
|---|---|
| Multi-location and central reports in the **base (Standard) plan** | **No prices published**; quote only |
| Drag-and-drop rescheduling; claims double-booking prevention | The same page also says staff can "accommodate double bookings" (contradictory) |
| Free trial, no card | Plan names conflict on the same page; thin public documentation |

### DINGG

| Pros | Cons |
|---|---|
| **Branch-limited access**: "managers see their branch" *(dev-verified, homepage)* | **No prices published**; demo only |
| Audit trail logs cancellations | Double-booking prevention claimed only for rooms and machines |
| Waitlist; staff transfer between branches; location-specific pricing | Rescheduling mentioned only via its WhatsApp assistant |
| Positioned for chains ("160+ multi-branch brands", vendor claim) | Help docs didn't load; few reviews (~10–12) |

### Zylu

| Pros | Cons |
|---|---|
| **Cheapest published entry**: ₹799/mo, or ₹625/mo billed yearly | Staff capped per plan (4 / 10 / 15 / 50) |
| Multi-store access on **all** plans | Role permissions from Standard only; data-level permissions Premium only |
| Clear India and USD prices; 14-day trial; free self-setup | Claims to avoid double bookings with no mechanism described |
| — | Doesn't say whether each extra store costs more; few reviews |

### Salon360

| Pros | Cons |
|---|---|
| **Strongest conflict claim**: slot blocked "for every channel, every device and every location" *(dev-verified)* | **No pricing page**; only a third-party listing (₹1,000/mo per outlet) |
| Waitlist; clients can reschedule themselves | No cancellation policy or no-show handling documented |
| GST-compliant billing built in | Small and newer: no help centre, few reviews |

### Invoay

| Pros | Cons |
|---|---|
| **Fully transparent pricing**: 1/2/3-year terms, India plus 20 countries *(dev-verified)* | **No monthly plan**; multi-branch only on Expand, **per branch** *(dev-verified)* |
| Branch-limited permissions: "store-wise permissions" *(dev-verified)* | **No free trial**; demo only |
| Explicit double-booking prevention with buffer time *(dev-verified)* | Docs show cancelled appointments as **"Deleted"** (loses history) |
| Shifts, leave, staff transfer, consolidated reports | **Trustpilot 3.3** vs claimed 4.9 *(dev-verified)*; reviews cite slow support and setup delays |

### What this means for us (interpretation)

- **Don't compete on** multi-branch login, billing or reminders. Every product has them.
- **Our opening** is the common gaps: per-branch closed days, proper cancel / no-show / reschedule records, branch-limited access, and reliable cross-branch conflict checks.
- **Pricing lesson:** per-branch pricing is common, so growing salons pay more. Ask owners about this (Q3).

## 3. Pricing: India vs global, monthly vs yearly

**How this was collected (2026-11-11):** each pricing page was opened in a real browser (from India), the Monthly/Yearly toggles were clicked, and where a page hides other-country prices in its own code, those figures were read from the page source (Salonist's price calculator, Zylu's hidden USD table, Invoay's country table and structured data). Global prices are therefore **the vendor's own published figures**, but we did not see them as a visitor from those countries.

**Labels:** **V** = shown on the vendor page · **VS** = in the vendor page's own code or structured data, not visible to an Indian visitor · **calc** = we multiplied a vendor figure (e.g. ×12) · **3P** = third-party listing only (weak) · **—** = not published.

### 3.1 Summary

| Product | India prices | Global prices | Monthly billing? | Yearly billing? | Pricing basis | Multi-branch included in |
|---|---|---|---|---|---|---|
| **Salonist** | V | VS (USD in homepage FAQ) | Yes | Yes (save 25%) | **Per location** (calculator × locations); unlimited staff; groups "get custom pricing" | All paid plans list "Multi-location"; **multi-branch reporting & waitlist: Expert only** |
| **Zylu** | V | VS (hidden USD table) | Yes | Yes (save up to 22%) | Not stated (per store vs per account unknown); staff caps per tier | "Multi Store Access" on **all tiers**; role permissions from Standard |
| **Invoay** | V | VS (country table, 20 countries + USD) | **No** | Yes: 1, 2 or 3 years in India; **1 year only** abroad | **Per branch** on Expand (2–9 branches); unlimited users | **Expand** and Enterprise only |
| **Salon360** | 3P only | — | 3P says monthly | — | 3P: per outlet | — |
| **MioSalon** | — | — | — | — | — | Standard plan (feature list only) |
| **DINGG** | — | — | — | Yearly subscription (FAQ) | "Based on your branches and the modules you need" (FAQ) | — |

**Interpretation:** only **3 of 6** publish real prices (Salonist, Zylu, Invoay). Two of those three (Salonist, Invoay) price **per branch**, so a 5-branch group pays roughly five times the single-branch price before any custom-quote discount.

### 3.2 Salonist — [salonist.io/pricing](https://salonist.io/pricing)

| Plan | India monthly | India yearly | India yearly ÷ 12 | Global (USD) monthly | Key features added at this tier |
|---|---|---|---|---|---|
| Market Place Listing | Free | Free | — | — | 50 appointments/month, online booking, calendar, staff shifts, marketplace, staff reports |
| Essential | ₹2,200 | ₹19,800 | ₹1,650 | $59 | Unlimited appointments, POS, sales & appointment reports, reminders, client history, memberships, commissions |
| Advance (most chosen) | ₹4,000 | ₹36,000 | ₹3,000 | $109 | **Login permissions**, timesheets, room calendar, inventory, WhatsApp/SMS, loyalty, gift cards, campaigns |
| Expert | ₹5,500 | ₹49,500 | ₹4,125 | $179 | **Multi-branch management reporting**, **waitlists**, multi-location inventory pooling, rebooking reminders, Google Calendar, API, dedicated account manager |

- **Per location:** the page's calculator multiplies the plan price by the number of locations (VS); with 2+ locations it says groups get "custom pricing, migration and per-branch training".
- Yearly saves 25% (V). Unlimited staff, no setup fee, no contract, 7-day free trial, no card (V).
- Global USD monthly prices come from the homepage FAQ ($59 / $109 / $179). The FAQ says annual billing "saves you about two months" (~17%), which **conflicts** with the pricing page's 25%. USD yearly prices were not seen.
- Extra: 15% one-time fee on a brand-new marketplace client's first visit; add-ons such as Digital Wallet Cards "from $39/mo"; AI receptionist by quote. GST treatment not stated.

### 3.3 Zylu — [zylu.co/pricing](https://zylu.co/pricing-salon-growth-management-software/)

| Plan | Staff incl. | India monthly | India yearly (per month) | India yearly total (calc) | Global monthly (USD) | Global yearly (per month, USD) | Global yearly total (calc) |
|---|---|---|---|---|---|---|---|
| Lite | 4 | ₹799 | ₹625 | ₹7,500 | $24 | $19 | $228 |
| Grow | 10 | ₹1,599 | ₹1,249 | ₹14,988 | $59 | $49 | $588 |
| Standard (most popular) | 15 | ₹2,499 | ₹1,999 | ₹23,988 | $89 | $69 | $828 |
| Premium | 50 | ₹5,999 | ₹4,999 | ₹59,988 | $249 | $199 | $2,388 |

- Features by tier (V, from the comparison table): Lite has 300 appointments/month and 25 product SKUs; others unlimited. **Multi Store Access on all four tiers. Role-level permissions: Standard and Premium. Data-level permissions: Premium only.** Standard/Premium include WhatsApp API and attendance subscriptions (shown as "₹9,999 worth" etc.).
- Done-for-You setup ₹1,999 + GST (India) or $249 (global); self-setup free. 14-day satisfaction guarantee on annual plans. 18% GST applies in India (per earlier page read).
- **Not stated:** whether each extra store costs more.

### 3.4 Invoay — [invoay.com/pricing](https://invoay.com/pricing/)

**India (₹, ex-18% GST; no monthly billing):**

All prices are "paid upfront" for the whole term. Shown per month, then total ex-GST and (incl. 18% GST). Verified by the developer from screenshots on 2026-11-11.

| Plan | Branches | 1 year (save 10%) | 2 years (save 20%) | 3 years (save 30%) | Key features |
|---|---|---|---|---|---|
| Start | 1 | ₹674/mo · ₹8,089 (₹9,545) | ₹599/mo · ₹14,381 (₹16,969) | ₹524/mo · ₹18,875 (₹22,272) | GST billing, client records, stock, expenses, GST reports |
| Grow | 1 | ₹1,349/mo · ₹16,189 (₹19,103) | ₹1,199/mo · ₹28,781 (₹33,961) | ₹1,049/mo · ₹37,775 (₹44,574) | **Appointments**, memberships, staff attendance & commission, reminders |
| Expand | **per branch**, 2–9 | ₹2,249/mo · ₹26,989 (₹31,847) | ₹1,999/mo · ₹47,981 (₹56,617) | ₹1,749/mo · ₹62,975 (₹74,310) | **One dashboard for all branches**, staff transfer across branches, shared memberships, online booking |
| Enterprise | 10+ | Quote | Quote | Quote | ERP sync, e-invoicing, white label |

List prices (before discount): 1 yr ₹8,988 / ₹17,988 / ₹29,988; 2 yr ₹17,976 / ₹35,976 / ₹59,976; 3 yr ₹26,964 / ₹53,964 / ₹89,964 (Start / Grow / Expand). Example: a 3-branch group on Expand for 1 year pays 3 × ₹26,989 = ₹80,967 + GST (calc; matches the vendor's own example).

**Global (VS; yearly billing only, no multi-year discount, local taxes extra):**

| Region | Start / month | Grow / month | Expand / month (per branch) | Start / Grow / Expand per year |
|---|---|---|---|---|
| USA & "other countries" | $39 | $63 | $95 | $468 / $756 / $1,140 (also in page structured data) |
| UK | £29 | £47 | £69 | calc ×12 |
| Europe | €35 | €55 | €85 | calc ×12 |
| UAE / Saudi / Qatar | AED/SAR/QAR 119 | 199 | 319 | calc ×12 |

- No free trial (demo only). A one-time ₹5,000 per-branch setup fee applies only if you cancel in the first month. WhatsApp CRM (Wabixo) is a separate yearly add-on.

### 3.5 Salon360, MioSalon, DINGG — not published

| Product | What we found | Source |
|---|---|---|
| Salon360 | Vendor site has **no pricing page** (404) and no prices; "free demo". Techjockey lists **₹1,000/month per outlet + GST (₹1,180 incl. GST)**; an older snippet said ₹833. No yearly or global prices | [Techjockey](https://www.techjockey.com/detail/salon360) (3P) |
| MioSalon | Pricing page lists **Standard** and **Premium** features only, no prices, no currency. Multi-location management and centralized reports are in **Standard**; Premium adds reminders, Google review tools, lead management, security alerts, a success manager. "Free trial, no credit card required." SMS is pay-as-you-go | [miosalon.com/pricing](https://www.miosalon.com/pricing) (V) |
| DINGG | `/pricing` redirects to a demo-booking page; regional pricing URLs return 404. FAQ: yearly subscription "based on your branches and the modules you need", no booking commission | [dingg.app/pricing](https://dingg.app/pricing) (V) |

**Third-party price listings were seen to conflict with vendor pages for MioSalon, Zylu, and Salon360, so they are only used where the vendor publishes nothing (Salon360), and are labelled 3P.**

## 4. Vendor claims and spot-checks

| Vendor | Claim (V-claim) | Spot-check result |
|---|---|---|
| Invoay | "4.9" on Trustpilot | **Contradicted:** [Trustpilot](https://www.trustpilot.com/review/invoay.com) showed **3.3 from 90 reviews** on 2026-11-11 (only 4 in the last 12 months; vendor flagged as not replying to negative reviews) |
| Salonist | G2 rating "5.0" | **Doesn't match:** G2 search snippet shows 4.6 from 8 reviews (page not loaded, so weak) |
| Salonist | "15,000+" businesses, "60+" countries | Unverified |
| MioSalon | "3000+" salons, "15M+" appointments | Unverified |
| DINGG | "4.9 stars from 1,614 Google reviews"; "160+ multi-branch brands" | Unverified |
| Salon360 | Reminders "reduce no-shows by up to 50%" | Unverified; no method given |
| Zylu | "30%" more revenue; "4-5x" retention | Unverified |

**Lesson:** two of the rating claims we could check didn't match the review site. Vendor badges are marketing, not evidence.

## 5. Independent reviews (what users say)

| Product | Source | Rating as shown | Themes | Weight |
|---|---|---|---|---|
| Salonist | [Techjockey](https://www.techjockey.com/reviews/salonist) (loaded) | 5/5 from 9 | Easy to use; online booking and reminders; one reviewer reports slow loading at peak times | Low: all reviews 5/5 |
| MioSalon | [Toolradar](https://toolradar.com/tools/miosalon) (loaded; aggregator) | 4.2 from 39 (aggregated) | Broad features; basic booking-page customization | Low: aggregator summary |
| Invoay | [Trustpilot](https://www.trustpilot.com/review/invoay.com) (loaded) | 3.3 from 90 | Easy to use, good training; **but** setup delays, slow support after purchase, sync/stock errors | Medium: largest sample |
| Salon360 | [Techjockey](https://www.techjockey.com/detail/salon360) (loaded) | 4.9 from 10 | Themes not returned | Low |
| DINGG, Zylu | Capterra / G2 / Software Advice | Search snippets only (sites blocked automated access) | Too few to judge | Very low |

## 6. Positioning hypothesis (unsupported; to test)

> **H-POS:** Salon groups with 2–10 branches in India already own a billing/GST tool. They would add (or switch to) a product whose main promise is **"no double-bookings across branches, holidays per branch, clear cancel/reschedule/no-show records, and staff see only their branch"**. They would do this only if it doesn't force them to replace their billing tool.

What would refute it: interviewees who say their current tool already does these well, or who refuse any tool that isn't also their billing system.

## 7. Limitations

1. Every capability cell comes from vendor-written pages. Nothing was tested in a trial account.
2. "NF" is common for Zylu, MioSalon and Salon360 partly because their documentation is thin or loads by script. Absence of evidence is not evidence of absence.
3. Capterra, G2 and GoodFirms blocked automated access. Review evidence is thin and mostly small samples.
4. Prices were seen as an Indian visitor and may differ by region. Salonist explicitly localizes prices.
5. Global prices were read from the vendors' own page code (hidden tables, structured data), not seen as a visitor from those countries. Final checkout prices could differ.
6. Other similar products (e.g. Salonify, Feelaxo, Easy Salon) were not assessed in this version.
