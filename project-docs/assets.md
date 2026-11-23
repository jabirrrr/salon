# Asset requirements

Protocol §6: assets that the developer or Razeen must provide are **not** to be invented. Where the AI assistant already put in a placeholder, it is listed here as **not approved**.

| Asset | Why needed | Format / spec | Where used | Milestone | Blocking? | Status |
|---|---|---|---|---|---|---|
| **Product name** | Header, sign-in page, browser tab | Text | All screens | M1 (now), M3+ | No (placeholder works) | ✅ **"Salon Desk"** — kept by the developer **for now** on 2026-11-23 (A-NAME); replace when a real name is chosen |
| **Logo** | Header, sign-in, favicon | SVG (preferred) or PNG ≥ 512×512, transparent; square version for the favicon | Sidebar, sign-in, tab icon | M1 / M7 | No | ✅ Sparkle icon in a gradient square — kept by the developer **for now** (A-NAME); a real logo file can replace it later |
| **Font** | Visual style of the reference | Font family + licence; self-hosted files (WOFF2) if kept | All screens | M1 | No | ✅ **"Outfit"** from Google Fonts — kept by the developer on 2026-11-23 (A-FONT). Privacy note in `integration.md`; revisit before real customers |
| **Icon set** | Navigation and buttons | Library | All screens | M1 | No | ✅ `lucide-react` — kept by the developer on 2026-11-23 (A-ICONS) |
| UI design reference | Visual direction (protocol §7 gate) | Image / link | M1 | M1 | Was blocking — **provided** | ✅ Dribbble shot provided by the developer on 2026-11-20 (inspiration only; its images and text are never copied) |
| Seed data | Tests, demo | As PRD §30 + decision S-1 | Database, prototype | M2 | — | ✅ Specified in the PRD (fictional); S-1 rows pending Razeen (F10) |
| **Sample style-note image** | PRD §30.5: Karthik's note has "one sample image" | A non-person sample illustration (PNG/JPG), our own or licence-free | Notes and photos (Tier E) | M7 | No (Should) | ❌ Not created; must be provided or approved (never a photo of a real person) |
| **Branch phone numbers** | PRD W-31 reply: "please call {branch} on {branch_phone}" | Fake numbers in the +91 90000 00xxx range, one per branch | WhatsApp "Change or cancel" reply, branch details | M6 | No | ✅ Fake numbers +91-90000-00101–106 (North, Central, South, East, West, X-Main), added to the prototype seed on 2026-11-23 (C-PHONE); the real seed (M2) uses the same |
| Branch addresses and map links | Slot suggestions show address and map | Fictional, `https://maps.example/<branch>` | Search results, WhatsApp | M5/M6 | — | ✅ Specified in PRD §30.2 (+ East/West in S-1) |
| **Privacy notice + consent wording** for real WhatsApp | PRD §13: required before any real customer is messaged | Short text, approved by Razeen | WhatsApp first message, documentation | M6 (only for real customers) | Blocks real customers, not the test number | ❌ Not written; Razeen |
| Credentials: PostgreSQL password, Meta access token, app secret, verify token, Neon and Vercel logins | Run the app and the integrations | — | `.env` and Vercel settings only | M2, M6 | Yes, for those milestones | Developer holds them; **never** written in documents, chat or code |
| Day 10 demo script | Final demo | PRD §32 | M7 | M7 | — | ✅ In the PRD |
