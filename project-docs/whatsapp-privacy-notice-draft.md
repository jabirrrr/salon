# WhatsApp privacy notice (DRAFT — not approved, not in use)

*Drafted by the AI assistant on 2026-11-25 for decision W-LIVE. Needs Razeen's written approval before any real customer sees it (PRD §13). Plain words, short enough for one WhatsApp message.*

## Short version (sent by the bot on a customer's first message, before asking their name)

> 🔒 Before we start: Demo Salon keeps your WhatsApp number, your name and your bookings so we can manage your appointments. We use them only for that. We don't sell them or send you marketing. To see or delete your details, call us or tell us at the desk. Carrying on means you're OK with this.

*`Demo Salon` is replaced by the salon's name automatically. The same text is in `salon-app/src/services/whatsapp-chat.js` (`privacyNotice`): change both together. It is only sent when `WHATSAPP_OPEN_TO_ALL=yes`, which stays off until Razeen approves.*

## What the notice must stay true to (check before approving)

| Promise in the notice | Is it true in the app today? |
|---|---|
| Keeps number, name, bookings | Yes: `customers` (name, number), `appointments`, `whatsapp_messages` (our replies; customers' own texts are **not** stored, see `whatsapp-safety.md`), **plus** the rating and optional review comment after a visit (D13-W). Razeen: should the notice mention reviews? |
| Used only to manage appointments | Yes: no marketing feature exists |
| Not sold, no marketing | Yes, and must stay so |
| Delete on request at the desk | **Partly:** staff can't delete a customer from the screens yet. Needs a desk procedure or a small "remove customer" feature before going live |
| Our providers | Not named in the short version. Data passes through **Kapso** (WhatsApp provider), **Meta** (WhatsApp) and **Neon** (database, Singapore). Razeen to decide whether to name them in a longer notice |

## Open questions for Razeen
1. Is the short version enough, or do we need a longer notice (a web page) the bot links to?
2. Who handles "delete my details" requests, and how fast?
3. How long do we keep a customer's details after their last visit?
4. Does the salon's legal name go in the notice instead of the display name?
