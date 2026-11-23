Hi Razeen,

I've updated the PRD to v2 and need your review before I start building.

**What changed:** I drew my own flowchart of how the product should work and rebuilt the PRD from it. The main change is that customers can **book on WhatsApp** from home, as a second "door" next to the front desk. Both doors use the **same slot search and the same safety check**, so a stylist can never be double-booked, whichever way the booking comes in. It also adds a **stylist phone page** (style notes, photos only with the customer's consent), and a **one-tap rating plus a thank-you message** after each completed visit.

**What stays the same:** D1–D7 are unchanged. POS/payments, voice booking and installed mobile apps are still out. WhatsApp is **simulated on screen** in the prototype, so no real messages are sent unless you approve a real connection.

**One correction:** v1 said the brief excludes WhatsApp self-booking. It doesn't. The brief only excludes AI voice booking and marketplace discovery among those items. v2 fixes this.

**What I need from you:**
1. Approve, change or reject the new decisions **D10–D14** (PRD v2, decision register): WhatsApp booking in the MVP, instant confirmation without front desk approval, photos with consent, one-tap feedback, and a stylist phone web page instead of an app.
2. Are the **defaults for OQ-9 to OQ-16** OK? The main ones: customers can't cancel or move on WhatsApp (they contact the branch), 30 min minimum notice, booking up to 14 days ahead.
3. v2 is a bigger scope for six build days. If time runs short, which should go first: **photos, "tomorrow" suggestions, or the feedback comment** (§17)?
4. Still open from v1: **D8/D9 and the stack**: Node.js, Express and PostgreSQL, with **React (Vite + Tailwind CSS)** for the screens. I know React basics, so I'd like to use it instead of plain HTML/CSS/JS.
5. **Online demo (D15):** you said a live version would be better. I propose putting the prototype online on **Vercel + Neon** (free plans) with **fictional data only** and the WhatsApp chat still **simulated**; development stays on my laptop. Can you confirm that "live" means this online demo and not real WhatsApp messages? Vercel's free plan is described as for personal, non-commercial use: is that acceptable for this project? (PRD §36.18) The full technology proposal, with reasons and costs, is in PRD v2 §36; Appendix E has each open question with my recommendation.

**Attached:**
- The revised PRD, `salon-mvp-prd-v1` (version 2.0, PDF, 86 pages; file name kept as the brief requires): Part I requirements (§1–20); Part II detailed specifications (§21–35: screens and wireframes, WhatsApp script, 121 business rules, data dictionary, 92 permission tests, journeys, messages, privacy, security, seed data, test strategy, demo script, assumptions, competitors, roadmap); Part III technical design (§36–39: technology stack, architecture with diagrams, API, workflow); decision records and an open-question briefing in the appendices
- User stories, `salon-user-stories-and-acceptance` (PDF): all 32 stories; US-23 to US-32 are new
- Flowchart v2 (PDF, one page)

I can also show you the clickable flowchart.

No interviews have been held yet, so all of this is still our assumption. Nothing has been built or tested.

Thanks,
Jabir
