# Putting the salon app online (Vercel + Neon, D15)

*Written 2026-11-25. Follows PRD §39.10. Fictional data only. The bot stays limited to team numbers (W-LIVE is OFF).*

> ⚠️ **H-1 is still open:** Vercel's free plan is for "personal, non-commercial" use. Razeen has not yet said this is OK for a company project (`message-to-razeen-whatsapp-live.md`, item 4). Deploying a private demo is easy to undo (delete the project), but tell Razeen.

## Already done (by the AI assistant, 2026-11-25)
| Step | Result |
|---|---|
| Code ready for Vercel | `salon-app/api/index.js` (the Express app as a Vercel function), `salon-app/vercel.json` (build the screens, send `/api/*` to the function, region Singapore `sin1`) |
| Health check | `GET /api/health` → `{"ok":true}` when the server can reach the database |
| Photos online | `PHOTO_STORAGE=off`: upload answers "Style photos aren't available in the online demo yet." (Vercel has no lasting disk; needs object storage later) |
| Online database | `salon_demo` created in the same Neon project (Singapore); migrations 001–007 + fictional seed loaded (2 salons, 28 appointments, 13 staff accounts); demo salon linked to the Kapso number |
| Vercel settings | `salon-app/.env.vercel` (**git-ignored, private**): every setting Vercel needs, with a NEW session secret and the **pooled** `salon_demo` link (checked: connects) |

## Your steps

### 1. New passwords for the online staff accounts (SEC-15) — before anyone gets the link
The seed password is written in the code, so it must not work online. In PowerShell, in `salon-app`:
```powershell
$env:DATABASE_URL = '<the DEMO_DIRECT_DATABASE_URL value from .env.vercel, without the leading "# DEMO_DIRECT_DATABASE_URL=">'
$env:NEW_DEMO_PASSWORD = '<a password you choose, 12+ characters>'
node src/db/set-demo-password.js --confirm-demo
```
Expected: `New password set for 13 demo accounts on salon_demo.` Then **close that PowerShell window** (it holds the password).

### 2. Create the Vercel project
1. Go to **vercel.com**, sign in **with GitHub** (account `jabirrrr`).
2. **Add New… → Project → Import** `jabirrrr/salon` (allow Vercel to see that repository).
3. **Root Directory:** `salon-app` (important: the repository root holds the day folders too).
4. **Framework Preset:** Other. Leave build settings as they are (`vercel.json` sets them).
5. **Environment Variables:** open `salon-app/.env.vercel`, copy the lines from `NODE_ENV=` down to `WHATSAPP_OPEN_TO_ALL=`, and paste them into the first Key box (Vercel splits a pasted .env). Do **not** paste the `# DEMO_DIRECT…` line.
6. **Deploy.** Wait for "Congratulations". Copy the address, e.g. `https://salon-xyz.vercel.app`.

### 3. Tell the app its own address
In Vercel: **Settings → Environment Variables → `APP_ORIGIN`** = your address (no slash at the end). Then **Deployments → … → Redeploy**. (Without this, sign-in works but every save says "unknown origin".)

### 4. Check it works (send the AI the results)
- Open `https://<your address>/api/health` → should show `{"ok":true}`.
- Open `https://<your address>/`, sign in as the owner with your new password, open the calendar.

### 5. Point Kapso at the online app (the AI can do this one)
Tell the AI your address; it runs `kapso whatsapp webhooks update` so Kapso sends messages to `https://<your address>/api/whatsapp/kapso-webhook`. After that **the laptop no longer receives WhatsApp messages**; the online app does, even with the laptop off. Then send **Hi** to the Kapso Sandbox.

## Clock (2026-11-26)
The online site runs on the **real current time** (India, Asia/Kolkata). `APP_CLOCK` was removed from Vercel at the developer's request ("use real time"); the laptop keeps its fixed demo clock (Sun 29 Nov 18:00) for tests. The fictional seed week is 23–29 Nov 2026, so earlier demo bookings now count as past and may show under Needs action.

## Known limits of the online demo
- WhatsApp answers team numbers only (W-LIVE off) and comes from Kapso's shared sandbox number.
- Style photos: off online.
- Per-number cap and bad-signature limits are kept in memory, so each Vercel instance counts separately (fine for a demo).
- First request after a quiet period can take a few seconds (Neon and the function waking up).

| Problem | Likely cause | Fix |
|---|---|---|
| Build fails | A package only installed locally, or capital letters in a file name (Vercel runs Linux) | Read the first red line in the build log |
| `500` on every API call | A setting missing in Vercel | Compare with `.env.vercel` |
| Saves fail with "unknown origin" | `APP_ORIGIN` not set to the exact address | Step 3 |
| Signed out after each click | `NODE_ENV` not `production` | Check the setting, redeploy |
| WhatsApp: Kapso shows 401 | `NODEJS_HELPERS` not `0`, or webhook secret differs | Check both settings |
