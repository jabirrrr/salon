# Meta WhatsApp Cloud API: free test number setup (developer guide)

Decision D10-R2. Source: Meta's get-started guide, https://developers.facebook.com/docs/whatsapp/cloud-api/get-started/ (read 2026-11-20). Meta changes its screens often; if a button name differs, take a screenshot and ask.

**Rules:**
- You create every account and click every button yourself.
- **Never paste the access token** into chat, a document, a screenshot or code. Later it goes only into `.env`.
- Test messages go only to team members who agreed (you, Razeen, …). Never to customers.

## Part 1: Accounts
1. Sign in to Facebook (or a managed Meta account) in your browser.
2. Open https://developers.facebook.com/ and register as a developer if asked ("follow the prompts").
3. Keep a phone with WhatsApp nearby: it will receive the test message.

## Part 2: Create the app
1. Open the **App Dashboard**: https://developers.facebook.com/apps and click **Create App**.
2. App name: something like `salon-mvp-test`. Use your email.
3. Use case: choose **Connect with customers through WhatsApp**, then **Next**.
4. Business portfolio: choose an existing one or create a new one (use a test or business name, not a customer's).
5. Review the requirements, **Next**, then **Create app**.
6. You land on **Customize use case > Connect on WhatsApp > Quickstart**.

## Part 3: Test number and first message
1. Click **Start using the API**. This opens **API Setup**.
2. Connect a messaging account: pick one from the dropdown or click **Create a WhatsApp Business account**.
3. Click **Generate access token**. Again: **don't copy it anywhere except later into `.env`**.
4. **From:** choose the **test phone number** in the dropdown.
5. **To:** add your own WhatsApp number. Meta may send you a code to confirm it. Other sources say test numbers are limited to 5 recipients; the get-started page doesn't state the limit.
6. Click **Send message**. You should get a "hello world" style message on WhatsApp.
7. **Reply to it** from your phone. This opens Meta's 24-hour window for free replies, which the booking bot will use.

## Part 4: Write down (outside chat, safely)
On the API Setup page you'll see a **Phone number ID** and a **WhatsApp Business Account ID** (Meta may call it the Messaging account ID). They are not passwords, but keep them for `.env` later. The **temporary access token expires quickly**; a permanent one (a "system user" token) is set up later in Business Settings.

## Part 5: Later, at Milestone 6 (going online)
Webhooks (how customer messages reach our server) are set up under **Configuration** in the app's left menu. They need our app online (Vercel). Nothing to do now.

## Status
| Step | Done by developer? |
|---|---|
| Part 1 Accounts | ☑ (2026-11-20) |
| Part 2 App created | ☑ `salon-mvp-test` (2026-11-20, screenshot shown in chat) |
| Part 3a Test number claimed (Meta: "Claim a WhatsApp test number — Completed") | ☑ (2026-11-20, screenshot shown in chat) |
| Part 3b Token generated, own number added as recipient, test message received on the developer's phone | ☑ (2026-11-20, reported in chat) |
| Part 3c Reply "hi" sent from the phone; shows grey double tick (delivered, not read: nothing is listening yet) | ☑ (2026-11-20, reported in chat) |
| Part 5 Webhooks + permanent token | Later, Milestone 6 |

Note: Meta's page now calls this **Basic setup > Step 1. Try it out**. "Step 2. Production setup" and "Step 3. Business verification" are for going live with a real number and are **not** done now.
