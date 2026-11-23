# Integrations

Every external service the project uses or plans to use. **Nothing is connected to the app yet.** Items marked *to verify* are not confirmed from the provider's own documentation.

## 1. Meta WhatsApp Cloud API (planned, M6)
| Field | Detail |
|---|---|
| Decision | D10-R2: developer's choice on 2026-11-20; **needs Razeen's OK** (F10). Replaces the PRD's "simulated only" (D10, AC-20, NFR-09) |
| Purpose | Customers book inside WhatsApp (option B, D10-R1) using the same booking function as the front desk |
| Data sent | Reply text and buttons to the customer's number (team numbers only while on the test number) |
| Data received | Incoming message: sender number, text or button id, Meta message id (`wamid`), `phone_number_id` |
| Authentication | Outgoing: access token (temporary now; a system-user token later). Incoming: `X-Hub-Signature-256` HMAC with the app secret |
| Credentials / env | `META_ACCESS_TOKEN`, `META_APP_SECRET`, `META_VERIFY_TOKEN`, `META_PHONE_NUMBER_ID`, `WHATSAPP_ALLOWED_SENDERS` — names only; values only in `.env` / Vercel, entered by the developer |
| Endpoints (ours) | `GET /api/whatsapp/webhook` (verification), `POST /api/whatsapp/webhook` (messages) — API contracts §2.7 |
| Security | Raw-body signature check before JSON parsing, constant-time compare (audit S1); allowed-senders list (S3); never log raw message bodies; the webhook is the only route without the `Origin` check |
| Idempotency | `whatsapp_inbound (org_id, wamid)` unique; a repeat is skipped (S2) |
| Retries / timeouts | Meta retries undelivered webhooks (*to verify*: exact schedule). We answer `200` only after handling; outgoing send: timeout and retry rules **to decide in M6** |
| Failure behaviour | If our send fails, the booking stays as saved; the failure is logged; the customer can ask again ("My bookings") |
| Limits | Test number: up to 5 registered recipients (*to verify* — a search result says 5; Meta's get-started page does not state it). 24-hour customer-service window for free-form replies; outside it only approved templates |
| Sandbox | Meta's free test number (`salon-mvp-test` app), created by the developer on 2026-11-20 |
| Monitoring / logging | `message_log` + server log (no bodies); rate-limited logging of bad signatures |
| Testing | API §4 contract tests (signature, duplicate id, unknown sender); mixed-door concurrency AC-14 |
| Cost | Free on the test number (Meta's get-started guide). Real numbers: per-message pricing by category and country (Meta pricing page) |
| Lock-in | Medium: chat steps live in our `chat` module; only the adapter is Meta-specific |
| Privacy | Consenting team members' real numbers are stored in the demo database only and removed by re-seeding. Real customers need a privacy notice and provider agreement (PRD §13) |

## 2. Neon (planned, M6)
| Field | Detail |
|---|---|
| Decision | D15 (approval reported, evidence pending); version per DB-1 |
| Purpose | Hosted PostgreSQL for the online demo |
| Data | Fictional seed data only |
| Credentials / env | `DATABASE_URL` (pooled link for the app), `DATABASE_URL_UNPOOLED` (migrations, seed) |
| Risks | Free-plan limits (*to verify*); `btree_gist` availability and the PostgreSQL version offered (*to verify*, DB-1); database name — use `salon_demo` so the seed guard accepts it (M2 issue I4) |
| Lock-in | Low: plain PostgreSQL |

## 3. Vercel (planned, M6)
| Field | Detail |
|---|---|
| Decision | D15 (approval reported, evidence pending) |
| Purpose | Host the React screens and the Express server (as functions) |
| Risks | Free plan described as personal, non-commercial — **confirm with Razeen** (R-PRD-8); work after a response may not run (affects the webhook design, S2) |
| Env | All server secrets set in Vercel by the developer; never in `VITE_*` variables (those reach the browser) |

## 4. GitHub (planned)
Repository hosting, needed for Vercel's automatic deploys. Account `jabirrrr` (developer). Nothing pushed; the local repository has no commits yet.

## 5. Google Fonts (in use by the M1 prototype) — **kept by the developer (A-FONT, 2026-11-23)**
The prototype's `index.html` loads the **Outfit** font from Google Fonts. This sends each viewer's IP address to Google and was first chosen by the AI assistant to match the reference look; on 2026-11-23 the developer decided to **keep Google Fonts** (A-FONT). Fine for a fake-data demo; revisit before any real customer uses the app.

## 6. CDNs used only for documents
Mermaid (jsDelivr) is used to draw diagrams when building the Day 4 PDF — not part of the app.

## 7. Evaluated and not chosen
**AiSensy** (developer's existing account): the free plan offers only the one-way Campaign API; incoming-message webhooks need a paid plan, which needs Razeen's OK. Replaced by Meta's free test number (D10-R2). Record: `whatsapp-aisensy-plan.md`.
