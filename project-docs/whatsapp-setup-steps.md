# WhatsApp: set-up steps for the developer (plain words)

You do every click and type every secret yourself. Nobody (and no AI) needs to see a token or secret: they go **only into your `.env` file**, never into chat, screenshots, documents or code.

**Before you start:** the server code is built and tested offline (it never needed Meta). Part A is what you do on your laptop; Part B is what you do in Meta's console. The test number only talks to people registered in Meta's API Setup. Safety rules: [whatsapp-safety.md](whatsapp-safety.md).

## Part A: your laptop
### A1. Fill in `.env` (names only here; the values are yours)
Open `salon-app\.env` in a text editor and add these five lines (`.env.example` shows them):

| Name | Where the value comes from |
|---|---|
| `META_VERIFY_TOKEN` | You invent it: any long random text. You will type the **same** text in Meta (step B3). |
| `META_APP_SECRET` | Meta app dashboard → **App settings → Basic → App secret** (click Show). |
| `META_ACCESS_TOKEN` | **WhatsApp → API Setup → Generate access token**. A temporary token expires in about a day: generate a new one when messages stop being sent. |
| `META_PHONE_NUMBER_ID` | **WhatsApp → API Setup**: "Phone number ID" of the **test** number (about 15 digits; it is not a phone number). |
| `WHATSAPP_ALLOWED_SENDERS` | Phone numbers (country code, `+` first, comma between) of the people **on Meta's recipient list who agreed**. Leave EMPTY until Razeen's written list (decision APP-15) exists: with an empty list the bot answers nobody. |

### A2. Create the new database tables and link the salon
```powershell
cd salon-app
npm run migrate
node src/db/link-whatsapp.js demo
```
The second command reads `META_PHONE_NUMBER_ID` from `.env` and links it to the demo salon (it prints only the salon name). Run it again after every re-seed (the seed empties the salon table).

### A3. Start the server
```powershell
npm run dev
```
It listens on port 3000. If a setting from A1 is missing, the log says `door is OFF: missing setting(s) ...` (names only) and the webhook answers 503.

### A4. Make the laptop reachable (free, temporary tunnel)
Meta must reach your laptop from the internet. You install one of these yourself:
- **cloudflared** (Cloudflare quick tunnel, no account needed): `cloudflared tunnel --url http://localhost:3000`
- or **ngrok** (free account needed): `ngrok http 3000`

The tool prints an address like `https://something-random.trycloudflare.com` (ngrok: `https://....ngrok-free.app`). Copy it. It changes every time you restart the tunnel; then redo B2. Close the tunnel when you stop testing.

## Part B: Meta's console (developers.facebook.com → your app `salon-mvp-test`)
1. Left menu **WhatsApp → Configuration** (Meta may call it "Webhooks").
2. **Callback URL** = tunnel address + `/api/whatsapp/webhook`, for example `https://something-random.trycloudflare.com/api/whatsapp/webhook`.
3. **Verify token** = exactly the text you put in `META_VERIFY_TOKEN`. Click **Verify and save**. Meta calls your server; the server and the tunnel must be running. Success = Meta saves it.
4. In **Webhook fields**, find **messages** and click **Subscribe**. (Status updates arrive too; the server ignores them.)
5. **API Setup**: the phone numbers that may chat must be in the **To** recipient list (Meta checks each by code).

## The one-hour test: does Meta answer strangers?
Purpose: confirm that a phone that is **not** on Meta's recipient list cannot get a reply from the test number.
1. Keep `WHATSAPP_ALLOWED_SENDERS` as it is.
2. From a phone that is **not** on Meta's recipient list (and not on our allow list), send "Hi" to the Meta test number (its number is shown in API Setup).
3. Look at the server log. Expected: either nothing arrives (Meta did not deliver) **or** `[whatsapp] sender not allowed`, and **no reply** reaches the stranger.
4. Write down in `project-docs/meta-whatsapp-setup.md`: the date, "stranger got no reply: yes/no", and which of the two it was. If a stranger *did* get a reply: stop, empty `WHATSAPP_ALLOWED_SENDERS`, and tell the mentor.
5. Then test with a person who is on both lists: send "Hi" from their phone. Expect: "Welcome to Demo Salon Co.! What's your name?", then a name, then the menu (1 Book, 2 My bookings, 3 Help).

## If something fails
| Symptom | Likely cause |
|---|---|
| Meta: "couldn't validate callback URL or verify token" | Server not running, tunnel closed or changed (redo step 2), or the verify token differs from `.env` (restart the server after editing `.env`). |
| Server log: `wrong signature` | `META_APP_SECRET` in `.env` is not the one from App settings → Basic (or you did not restart). |
| Messages arrive, no reply, log says `no salon is linked` | Run `node src/db/link-whatsapp.js demo` again (A2). |
| `sender not allowed` for your own phone | Your number is not in `WHATSAPP_ALLOWED_SENDERS` (use `+`, country code, no spaces inside the number). |
| Log: `send failed 401` | The temporary access token expired: generate a new one (A1), restart. |
| `send failed 400` | Recipient not on Meta's recipient list, or Meta's 24-hour reply window is closed (send "hi" from the phone first). |
