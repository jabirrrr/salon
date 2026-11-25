# WhatsApp door: safety defaults (who the bot may talk to)

Decision WA-1 (Meta Cloud API, free test number). Decision **APP-15 is waiting** for Razeen's written list of named people; until it arrives the list stays empty and the code does nothing.

## The rule in one line
The server answers **only** phone numbers written in `WHATSAPP_ALLOWED_SENDERS` (in `.env`). Empty list = the bot answers **nobody** and stores **nothing**.

## What the code does
| Situation | What happens |
|---|---|
| `WHATSAPP_ALLOWED_SENDERS` empty or missing | Every message is ignored. No reply, no row in any table. The only trace is the log line `[whatsapp] sender not allowed` (no number, no text). |
| Sender not on the list | Same: ignored, nothing stored. |
| Sender on the list, number new | Bot asks for a name, then creates **one** customer (`created_via = whatsapp`, name and number only). |
| Sender on the list, number known | Greets by name (same record the front desk finds). |
| Signature wrong | `401`, nothing read from the body, nothing stored, logged without the body (rate-limited). |

The list is read on every request, so editing `.env` and restarting is enough. Entries must be E.164 (`+` then digits); malformed entries are dropped silently, so a typo means "nobody", never "everybody".

## The one place the fake-phone rule is relaxed
Everywhere else the project keeps the fake-number rule (`+919000000xxx`, only fictional data). The WhatsApp door is the **only** exception, and **only for allow-listed senders**: a real number of a named, consenting team member may become a customer row, **in the test/demo database only**. Nothing else changes: no real customer, no real customer data, no message to anyone who is not on the list.

Consequences:
- Removing a person: take the number out of `WHATSAPP_ALLOWED_SENDERS`; delete their customer row and `whatsapp_sessions` row (re-seeding the demo database removes everything).
- Meta's test number can only message the (up to 5) recipients registered in Meta's API Setup, so Meta enforces a second, independent limit.
- What we keep per message: Meta's message id (so a retry is handled once), our own reply text, the kind of reply. We do **not** keep the text people send, and we never log numbers, texts, tokens or secrets. **Since D13-G (2026-11-26) no new ratings or comments are collected** (the after-visit message is a thank-you with the branch's Google review link). **Earlier exception (D13-W, 2026-11-26):** the optional comment a customer writes after rating a visit is saved on that appointment (`rating_comment`, max 500 characters), because keeping it is the purpose of the review; staff see it, it is never made public without separate consent.

## Decision APP-15 (answered in part, 2026-11-25)
Razeen approved in writing (WhatsApp chat, 8:50 PM, reply "Proceed with it", seen as a screenshot) to the developer's request of 8:37 PM: add **only the developer's own phone number** to the test allow-list, to test the booking chat. No customer numbers and nobody else. Earlier he also said okay on a phone call.
- Allowed list now: the developer's own number only, entered by the developer in `.env` (the number is not written in these documents).
- Still open: any other named person needs a new written OK from Razeen. Decision status: Razeen to confirm in the tracker.
