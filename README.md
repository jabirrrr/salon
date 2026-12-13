# Salon Desk

Multi-branch salon booking software: one calendar for every branch, a front desk that can't double-book, a phone page for stylists, and WhatsApp booking for customers.

**Live demo:** https://salon-sage-delta.vercel.app (fictional demo data only)
**Demo sign-in:** on the sign-in page, tap a demo tile (Owner, General manager, Branch manager, Receptionist or Stylist) to fill in the email, then type the demo password. The password is **sent separately with the submission**; it is never written in documents.
**Demo week:** sample bookings for **14–20 Dec 2026** at all 5 branches (added 14 Dec), so the calendar shows an ordinary week. Sign in as **Owner** to see every branch; use the branch picker and the day arrows.
**Demo video (5 min, narrated):** https://drive.google.com/drive/folders/1ZvcdQAUG7AScV0dW3DFeb2UPPqNKurOW?usp=sharing
**Code:** private GitHub repository `jabirrrr/salon`; app in `salon-app/`
**Release:** update of 13 Dec 2026, commit `fcd5ed3`, live (first demo release: 9 Dec, `c6e38ca`). Release notes: [`day-10/docs/RELEASE-NOTES.md`](day-10/docs/RELEASE-NOTES.md)
**Built by:** Mohamed Jabir (developer, Webverse Arena internship), with an AI coding assistant. Founder/mentor: Razeen.


> **Where things are:** the app is in `salon-app/`. Day-by-day deliverables are in `day-01/` … `day-10/`; the release notes, final handoff and demo are in `day-10/docs/`. The `day-08/`–`day-10/` folders and most of `project-docs/` are working files that are not committed to git yet.

---

## What it does

| Who | What they can do |
|---|---|
| **Owner** | Everything at every branch. Edits services, prices, staff, shifts, opening hours, closures, Google review links and branch map points. Dashboard and staff performance for the whole salon. Turns WhatsApp chat access on or off per person. |
| **General manager** | Runs a group of branches (demo: 3) like the owner, for those branches only |
| **Branch manager** | Runs their own branch: bookings, staff at the branch, shifts, closures, dashboard, chats |
| **Receptionist** | Day view, new bookings and walk-ins, move or cancel, mark completed or no-show, customers, payments, Needs action |
| **Stylist** | "My schedule" on the phone: own bookings, breaks, style notes, style photos (with the customer's consent), complete own booking |
| **Customer (WhatsApp)** | Says "hi" to the salon's WhatsApp number and books by tapping buttons: name, Man / Woman / Other, area (location pin, branch, or typed place), service with price, preferred stylist, free time, confirm. Also: My bookings, Request a change (staff take over), after-visit rating and Google review link, a **Pay ₹N** button for the bill. |

**Rules the system enforces (not just the screens):**
- No double booking for a stylist or a customer. The database itself refuses overlaps.
- No bookings outside opening hours, on closures, during breaks or absences.
- No moving or cancelling after the start time; a minimum notice and a booking window apply.
- Each salon sees only its own data. Staff see only their branches, and stylists see only their own customers.

**Also included:**
- **Payments after the visit:** a Razorpay payment link (desk screen, big QR for the customer, or the WhatsApp button), or the desk marks cash / card / UPI. Razorpay **test mode** only.
- **Remove customer:** erases a customer's details on request, while past visits and payments still count.
- **WhatsApp chats:** staff can read chats, take over from the bot, reply and hand back.
- **WhatsApp demo phone:** a pretend phone inside the app, answered by the real bot, with nothing sent.
- **Notifications** with sounds, a dashboard, a weekly summary, and staff performance charts.

## How it's built

| Part | Technology |
|---|---|
| Screens | React 18 + React Router 7 + Vite + Tailwind CSS (`salon-app/client/`) |
| Server | Node.js + Express (`salon-app/src/`), zod 4 for input checks, sessions in PostgreSQL |
| Database | PostgreSQL (Neon, Singapore): `salon_demo` (live), `salon_dev` (laptop), `salon_test*` (tests). 21 migrations in `salon-app/src/db/migrations/` |
| Hosting | Vercel (screens + server as one project); deploys automatically from `main` |
| WhatsApp | Meta WhatsApp Cloud API (webhook + Graph API). Kapso as an optional second door |
| Payments | Razorpay Payment Links + signed webhook (test mode) |
| Maps | Google geocoding for typed places (optional) |

## Run it on a laptop

Needs Node.js (developed on v26) and a PostgreSQL database URL.

1. **Install** (in PowerShell):
   ```powershell
   cd "salon-app"; npm install; cd client; npm install
   ```
2. **Settings:** create `salon-app/.env` (see the table below). Never commit it; it's ignored by git.
3. **Database:** `npm run migrate`, then `npm run seed` (fictional demo data, laptop database only). The scripts refuse any database that isn't `salon_dev`, `salon_test*` or, with `--confirm-demo`, `salon_demo`.
4. **Start:** server `npm run dev` (port 3000) in one terminal, screens `cd client; npm run dev` (port 5173) in another. Open http://localhost:5173.
5. **Sign in:** pick a demo tile (owner, general manager, branch manager, receptionist, stylist) and type the demo password. On the laptop it's in `src/db/seed.js`; online it is different and is shared privately by the developer.

The laptop uses a **fixed demo clock** (Sunday 29 Nov 2026, 18:00 IST) so the demo week always looks the same. The live site uses the real clock.

## Settings (`salon-app/.env` on the laptop, Vercel → Environment Variables online)

| Setting | Needed for | Secret |
|---|---|---|
| `DATABASE_URL` | Everything | Yes |
| `TEST_DATABASE_URL` | Running the tests | Yes |
| `SESSION_SECRET` | Sign-in sessions | Yes |
| `APP_ORIGIN` | The site's own address (security check on every change) | No |
| `APP_CLOCK` | Laptop only: the fixed demo clock (not set online) | No |
| `META_ACCESS_TOKEN`, `META_APP_SECRET`, `META_VERIFY_TOKEN` | WhatsApp | Yes |
| `META_PHONE_NUMBER_ID` | Which WhatsApp number this site uses | No |
| `WHATSAPP_ALLOWED_SENDERS` | Numbers the bot may answer (Razeen-approved) | Personal data |
| `WHATSAPP_OPEN_TO_ALL` | `yes` = answer everyone (**Razeen's written OK first**; off now) | No |
| `WHATSAPP_PROVIDER`, `KAPSO_*` | Optional Kapso door (empty = Meta) | Keys yes |
| `META_WABA_ID` | WhatsApp message templates (from 10 Dec, laptop): the number's WhatsApp Business Account ID | No |
| `CRON_SECRET` | Daily appointment reminders on Vercel (from 10 Dec) | Yes |
| `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET` | Online payments (test keys) | Yes |
| `PAYMENTS_LIVE` | `yes` allows live Razorpay keys (**Razeen's written OK first**; off) | No |
| `PHOTO_STORAGE` | `db` online (photos in the database), empty on the laptop, `off` = no uploads | No |
| `GOOGLE_MAPS_API_KEY` | Typed places on WhatsApp (optional) | Yes |

## Tests

| Command (in `salon-app/`) | What it runs | Last result |
|---|---|---|
| `npm run test:fast` | All server tests, in 4 groups on separate test databases | **293 / 293** on `fcd5ed3` (13 Dec, 525 s); also 293 / 293 on `c6e38ca` (9 Dec), and the developer's own run on 10 Dec |
| `npm test` | The same tests, one after another (slow) | — |
| `cd client; npm run check` | 75 checks of the screens' rules | 75 / 75 on `fcd5ed3` (13 Dec) |
| `cd client; npx vite build` | Production build of the screens | OK (13 Dec) |
| `npm audit` (in `salon-app` and `salon-app/client`) | Known security warnings in the libraries used | **0 vulnerabilities** (13 Dec) |

**Saved test logs:** [`day-10/docs/evidence/`](day-10/docs/evidence/) (list and results: [`day-10/docs/evidence/README.md`](day-10/docs/evidence/README.md)); per-test security and booking logs from Day 9 and 13 Dec: `day-09/docs/qa/evidence/`.

Tests use their own databases (`salon_test*`) and reset them, so they never touch `salon_dev` or `salon_demo`. They take about 20–25 minutes because the test databases are on Neon in Singapore.

## Deploying
- **Code:** push to `main` → Vercel builds and deploys automatically. Check the deploy is green before telling anyone.
- **Database changes:** a new migration must be applied to `salon_demo` **before** pushing code that needs it: prove the database, then `node src/db/migrate.js --confirm-demo` with the live database URL.
- **Settings:** change them in Vercel, then redeploy.
- More detail: `project-docs/deploy-vercel.md`, and the handoff in [`day-10/docs/handover/day-10-final-handoff.md`](day-10/docs/handover/day-10-final-handoff.md).

## Where to read more

| Topic | File |
|---|---|
| **Ship / no-ship recommendation** for the founder | `day-10/docs/handover/day-10-final-handoff.md` section 1a; message to send: `day-10/docs/handover/message-to-razeen-ship-recommendation.md` |
| Final handoff (accounts, open decisions, risks, next steps) | `day-10/docs/handover/day-10-final-handoff.md` |
| What's in this release | `day-10/docs/RELEASE-NOTES.md` |
| Demo video (5 min 05 s, narrated) and its script | `day-10/docs/demo/day-10-demo-narrated.mp4` (online: the Google Drive link at the top), `day-10/docs/demo/day-10-demo-script.md` |
| **Test logs** (saved output of every test run, with results) | `day-10/docs/evidence/` and its list `day-10/docs/evidence/README.md` |
| Daily report (Day 10), incl. what was sent back and fixed | `day-10/docs/daily-reports/day-10.md` |
| One-page summary for non-technical readers | `day-10/Day-10 report.pdf` |
| Complete report (everything above in one file) | `day-10/docs/day-10-complete-report.md` |
| Product requirements (PRD) | `day-03/docs/prd/salon-mvp-prd-v1.md` |
| Architecture, API, database | `day-04/docs/architecture/` |
| Decisions | `project-docs/decisions.md` |
| WhatsApp setup A–Z, and the AI helper playbook | `project-docs/meta-whatsapp-a-z-guide.md`, `project-docs/meta-whatsapp-agent-playbook.md` |
| Payments setup | `project-docs/razorpay-setup.md` |
| Going live with real customers | `project-docs/go-live-real-customers-checklist.md` |
| QA and security (Day 9): test matrix, security review, defect register, test logs | `day-09/docs/qa/` (logs in `day-09/docs/qa/evidence/`) |

## Important limits
- **Fictional data only.** No real customers, and sample photos only. The live site uses the real clock, so its sample week (14–20 Dec 2026) will be in the past after 20 Dec; add a new week before showing it later.
- **WhatsApp:** the bot answers only approved numbers. The live site uses Meta's **test number**. The production number (+1 555-870-0006) waits for Meta to approve its display name.
- **Payments:** Razorpay test mode only, so no real money moves.
- **Free hosting:** Vercel's free plan is "personal, non-commercial". Using it for a business is Razeen's decision (H-1).
