# Real WhatsApp — plan and open questions

Status: **nothing connected to our app.** (Separately, the developer sent one test message from Meta's own dashboard to their own phone — `meta-whatsapp-setup.md`.) **Developer's choice 2026-11-20 (D10-R2), pending Razeen's OK (F10): Meta WhatsApp Cloud API with Meta's free test number**, option B (booking inside WhatsApp). The AiSensy notes below are kept as the record of why it was not chosen.

## Two very different things "WhatsApp API" can mean

| | A. Notifications only (one-way) | B. Booking bot (two-way) — what the PRD's WhatsApp door describes |
|---|---|---|
| What the customer gets | "Your haircut is booked for Tue 2 Dec, 11:00 at North." Reminders, cancellations | The customer types "Hi" and books, sees or cancels their bookings in the chat |
| AiSensy feature needed | Campaign API: send a Meta-approved **template** to a number (found in search results; key from the dashboard) | **Incoming-message webhook** to our server **and** an API to send replies. **Not confirmed**: the AI could not open AiSensy's developer docs (pages 404 or redirect) |
| Works on the laptop? | Sending, yes | No: receiving needs a public web address (Vercel, D15) |
| Effort | Small | Large; depends on what AiSensy allows on your plan |

## Meta rules that apply either way (general WhatsApp Business rules, not AiSensy-specific)
- Messages the business starts must use a **template approved by Meta**. Booking confirmations and reminders belong in the **Utility** category, not Marketing (the screenshot showed "MARKETING" selected).
- After a customer messages the salon, the business can reply freely for **24 hours**; after that only templates.
- Customers must have **opted in** to receive messages.

## Safety rules we keep
- During testing, messages go **only to team members' own numbers** (developer, Razeen) who agreed. Never real customers until Razeen says so in writing.
- The prototype data stays fake. A real phone number is used only for the test recipients who agreed.
- **The AiSensy API key is never pasted in chat or in any document.** The developer puts it in `.env` (git-ignored) themselves.
- The booking rules stay in one place: WhatsApp messages call the same booking function as the front desk (PRD §9.2, AC-13).

## Proposed build order for option B
*Updated 2026-11-21 to match `milestone-02-database-signin-access/milestone.md` (audit D5):*
1. **Milestones 2–5: back end** (Express + PostgreSQL, PRD §36–§39): database and sign-in, booking engine, states, search and summary. WhatsApp cannot be real before this exists.
2. **Milestone 6: WhatsApp adapter** (with going online). One module turns an incoming message into a chat step (the same flow as the simulator) and sends the reply. Two "plugs": the simulator (local, tests) and AiSensy (online). Booking rules are not copied.
3. **Online on Vercel** (D15), so Meta can reach our webhook address. Then test with team numbers only.
4. ~~If AiSensy cannot forward incoming messages…~~ Superseded: Meta's Cloud API is the chosen provider (D10-R2).

## Finding 2026-11-20 (developer, from the AiSensy Developer Hub)
AiSensy's Developer Hub has tabs **API Campaign Key**, **Project API Keys**, **Project Webhooks** and **Documentation**. The developer reports that **Project Webhooks needs a paid plan**. Buying a plan is a billing action, so it needs **Razeen's written OK** (amount, who pays, monthly or one-off). Nothing is purchased. Webhooks are only needed at Milestone 3, once the back end is online.

**Developer, 2026-11-20:** on the current (free) AiSensy plan only the **Campaign API** is available. That sends Meta-approved template messages one way. It **cannot** receive customer messages, so on its own it cannot run booking inside WhatsApp (option B). It could later send booking confirmations and reminders (option A), but each template message still uses the account's message credits.

## Free alternative found 2026-11-20: Meta WhatsApp Cloud API (direct, no AiSensy)
- Meta's get-started guide: a **free test business number** that can message **up to 5 recipient numbers** added in API Setup, with no charge while developing (https://developers.facebook.com/docs/whatsapp/cloud-api/get-started/).
- Webhooks for incoming messages are set up in the Meta app itself; the AI has not verified any cost for them, but none was mentioned for test use.
- Going live with real customers later means adding a real business number; message charges then follow Meta's pricing page (vary by message category and country).
- Needs: a Meta developer account and Meta Business setup (the developer creates these and enters secrets themselves), and the app online (webhook URL).
- This changes the provider decided in D10-R (AiSensy), so it needs **Razeen's OK**.
- **Not acceptable:** unofficial WhatsApp Web automation tools (for example OpenWA, whatsapp-web.js, Baileys). They are against WhatsApp's terms and the number can be banned.

## Questions to answer before building
1. ~~A or B?~~ **B, answered 2026-11-20.**
2. ~~(AiSensy only — no longer needed)~~ **Which WhatsApp number** is connected to AiSensy: the salon's business number or a test number? Is it verified and live? (The dashboard shows ₹50 credits, which may be a trial.)
3. ~~(AiSensy only — answered: webhooks need a paid plan)~~ **Plan and features:** in AiSensy's left menu, open **Developer** and **Integrations**. Do you see an API key, a "Webhooks" setting where you can enter your own URL, and anything about sending session or reply messages? A screenshot with the key hidden would answer this.
4. **Test recipients:** whose numbers may receive test messages?
5. **Evidence:** a screenshot or forward of Razeen's message saying to use the WhatsApp API, for the decision register.
6. **Privacy notice and opt-in wording** for customers. Needed before any real customer is messaged (PRD §13).
