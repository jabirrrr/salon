# Salon Desk welcome page · scroll-craft report

**Live:** https://salon-desk-welcome.vercel.app. It is its own Vercel project, `salon-desk-welcome`, deployed 14 Dec 2026 from the laptop with `npx vercel deploy --prod` in this folder. `.vercelignore` keeps the reports, prompts and tools offline.
**Not automatic:** the live page does not update from GitHub. Re-run that command after changes.
**Local URL:** http://localhost:4500 (server `salon-welcome` in `.claude/launch.json`).
**Brief:** partly interviewed and partly self-authored under explicit creative delegation (see `BRIEF.md`).
**Date:** 14 Dec 2026.

## What it is
A public welcome page, shown before sign-in, for salon owners with several branches. It has one action: **Book a demo**, which opens an email.
It has 7 scenes over about 11.9 screen-heights. Real HTML text sits over generated photos, and nothing salon-specific is baked into an image.

## Grammar: filmic one-shot, built from distinct scenes
The page is one argument for a buyer: "my messy Saturday", then "one calm calendar", then book a demo. Why the other grammars lost:

| Grammar | Why it lost |
|---|---|
| Chaptered editorial | It bans the pinned sections Mohamed asked for |
| Live surface | It bans cinematic photography and moving type |
| Continuous world | Mohamed chose separate scenes |
| Typographic poster | It bans photography |
| Gallery | It suits "pick an option", not an argument |
| Split stage | It bans a full-bleed layered hero |
| Rhythmic cutlist | It bans pinning |

## Signature move: the double booking that bounces
The Saturday scraps fly into a live HTML calendar. One booking (Kiran, 4:00 PM with Arjun) aims at a slot that is already taken. It is refused ("Arjun is already booked at 4:00 PM") and lands at the next free time, 4:45 PM.
This is not an animation trick. `page.js` checks overlaps on a 15-minute grid, in the same spirit as the database rule that refuses overlapping bookings.

## Fingerprint gate
The registry was empty, so this first build had nothing to clear. Its row has been added to `../../FINGERPRINTS.md`.

## Journey, feeling curve and score

| # | Beat | Intended feeling | Device | Span (screens) |
|---|---|---|---|---|
| 1 | Recognition | Pride | Layered photo hero: far plate, headline between planes, stylist cut-out, near tray. GSAP scrub + pointer depth | 2.2 |
| 2 | Tension | Unease | `pin` + staggered lines; paper and chat scraps pile up | 1.4 |
| 3 | **Peak: Turn** | Relief, then awe | Signature move (pinned GSAP timeline) | **2.6** (largest) |
| 4 | Substance | Delight | `pin` + iris reveal; heading words rise in, the photo zooms out and drifts, a sample WhatsApp chat fills in with a typing bubble before each bot reply | 2.0 |
| 5 | Range | Confidence | `pan` rail of five role cards | 1.6 |
| 6 | Trust | Calm (authored quiet) | `flow` + `in`: paid on WhatsApp ("Pay ₹600" bubble) or by QR at the desk, plus four true facts | about 1 |
| 7 | Close | Warm resolve | `pin` + hold. As it scrolls in, the lights come on: the photo brightens and settles, the heading rises word by word, the branch bars grow, the button arrives. Then it holds: branch picker (1–30), Book a demo email | 1.1 |

**Peak sentence:** "It's the site where a messy Saturday flies into one calm calendar, and the double booking just bounces off."

## Feel check: intended against felt
Matches in 7 of 7 scenes. Two soft spots, left as they are:
- **Saturday** feels uneasy, but softer than planned: the photo is dimmed and the scraps look tidy.
- **Payment** is a little busier than "short and still", because it now shows two payment photos (Mohamed asked for both WhatsApp and QR).

The brief described the chat "inside a phone"; the page shows it as a WhatsApp panel beside the photo. The feeling (delight) still lands.

## What was generated
**18 photos:**
- 8 hero layers (desktop and phone);
- 10 scenes (Saturday desk, WhatsApp at home, 5 roles, 2 payment, night close desktop and phone).

**How they were made:** Mohamed made them by hand in Google Flow with Nano Banana 3, from `prompts/GEMINI-PROMPTS.md`. The Gemini API key is on the free tier, which allows 0 image requests, and billing was declined, so `tools/gemini-image.mjs` was not used.

**Processing:**
- I cut out the hero layers from green backgrounds with ffmpeg and added contact shadows.
- Gemini's visible sparkle marks were left in place; only the one on removed green was dropped.
- The QR code was blurred further so it can't be scanned.
- All photos were exported as WebP: 2.2 MB in total, against 124 MB of originals.

## What was verified (screenshots in `lab/`)
**scroll-craft harness** (`shoot.mjs`, headless Edge): desktop 1440×900, phone 390×844 and reduced motion.
- No dead scroll.
- Every line reaches full opacity.
- All text clears 4.5:1 contrast at its worst frame.

**Defects the harness found, all fixed and re-shot:**
1. The WhatsApp chat and Saturday lines faded out early, and three chat bubbles never fully appeared. I had misread the engine's cue syntax; they now come in and hold.
2. In reduced motion, the hero showed its end state (headline faded, no button), because the GSAP timeline autoplayed. It is now paused on the opening frame.
3. There was a blank frame when the WhatsApp scene arrived, and the close's small print showed before its button.
4. On phones, "Now picture your Saturday." sat over the bright mirror bulbs. It is now on the dark floor.

**Found on a real phone (Mohamed's iQOO 13), fixed in the page's own CSS and JS (the engine is untouched):**
- **Browser bars:** the phone's browser hides its top and bottom bars when you scroll, and its `vh` means the *small* screen. Every pinned scene left an empty strip at the bottom, with content cut off above it. The page also ended before the night close could settle into place, so its heading, picker and button never appeared.
  - The stages now follow the live screen height (`dvh`), and act lengths use the full screen (`lvh`).
- **WhatsApp chat:** it didn't fit. It is now a chat window that slides older messages up so the newest stays in view.
- **Calendar:** it now takes whatever height is left on phones. On very short phones the sentence under its heading is hidden.
- **Close:** on phones its copy and footer sit in normal flow, so they can't overlap.
- **Calendar cards:** they cut their second line through the middle on phones. Each card now sizes its own text with container queries:
  - the name stays on one line;
  - the service and time line shows only when it fits, and ends with an ellipsis;
  - very short bookings show as a plain bar.
  - The "10 AM" label has room above it, and Arun's sample beard trim is 30 minutes (was 20) so its name fits.
- **Checked headless** at 412×736 and 412×865 (the iQOO with its bars showing and hidden), 390×844 and 360×640. Every stage fills the screen, the last chat message is visible, the calendar fits, and the close shows its heading, picker and button at the very end of the page.

**8-device audit (14 Dec):** all pass after 5 fixes. See `DEVICE-AUDIT.md`.

**Later changes, re-checked on all 8 devices and with the harness:**
- The WhatsApp heading became "Customers book themselves on WhatsApp, any time."
- The WhatsApp scene gained scroll motion and a typing bubble, and is now 2.0 screens long.
- The close gained its "lights come on" entrance. Keyboard focus inside the close scrolls it into view.
- **Loading screen, "the mirror lights up":** a gold salon mirror whose 12 bulbs follow real loading (the 3 first-screen photos and the font). It then opens like a circle into the hero, and the headline, description, button and top bar settle.
  - **Timing:** at least 1.5 s; a normal visit is done in about 3 s.
  - **Skipping:** a click, tap or key skips it.
  - **Slow connections:** the bulbs light slowly from the start, and it fades out by about 5 s.
  - **Reduced motion, no JavaScript and tests:** reduced motion gets a short fade; without JavaScript it never shows; `?noloader` skips it for the test tools.
  - **Checked:** frames on desktop and phone, cached and slow-network timing, skip by click and Escape, reduced motion and no-JS. The loader is also checked on all 8 devices.
- **Glassmorphism:** the top bar is a floating frosted-glass pill, and the three "Book a demo" buttons are blue glass with a sheen and a light rim.
  - **Layout:** the bar fits inside the existing bar height, so no layout moved.
  - **Contrast:** checked by sampling the real pixels behind each text on desktop, phone and iPad, in 4 scroll positions. The bar text is about 15:1, and the buttons are at least 4.97:1.
  - **Fallbacks:** the bar and buttons go solid where glass isn't supported or the visitor asks for reduced transparency.
- **3D, motion graphics and more parallax (14 Dec):**
  - **3D scissors, modelled in Sculta:** `tools/scissors.sculta` builds steel blades, gold arms, rings and pivot, a lock of gold hair and 5 snipped bits. All 11 parts are watertight (`WT=ok NM=0`) and the model is 121 KB (`assets/scissors.glb`).
    - **On the page:** three.js shows the model live in the night close, with real reflections. It turns into view as the scene arrives, the blades snip shut and the bits fall, and it tilts toward the mouse.
    - **Loading:** the 3D is one bundle (`scissors3d.js`, built from `tools/scissors3d.src.js` with esbuild): 613 KB minified, about 154 KB compressed. It is fetched only near the close, and it draws only while on screen.
    - **Fallbacks:** without WebGL a still render shows (`assets/scissors-still.webp`, made by `tools/render-still.cjs`) and three.js is not even downloaded. Reduced motion gets a single frame.
  - **Code-drawn motion graphics:** "One app, every role" in the roles intro (lines draw from the app to 5 roles, with data pulses), and "Counted once" in the payment section (the duplicate payment bounces off as "already counted").
  - **Parallax:**
    - **Saturday:** the photo settles, and the paper notes float at 5 depths.
    - **Roles:** each card photo slides inside its frame.
    - **Payment:** the two photos move at different speeds, and the bill bubble pops in.
  - **Checks:**
    - the 8-device audit, with a new check that the 3D never covers the close text, slider or button;
    - 3D frames on desktop, phone and iPad, plus no-WebGL and reduced motion;
    - the first load is unchanged at about 1.2 MB, with no 3D;
    - scroll-craft, keyboard and the loader all pass.
- **Clear-glass top bar and hover pop:**
  - **Bar:** the top bar became clear frosted glass, a white frost over a faint dark base, with a bright rim. The buttons stay blue glass.
  - **Pop:** all three "Book a demo" buttons pop on hover and keyboard focus (lift 3 px, grow 6%, deeper shadow, springy). This uses CSS `translate`/`scale`, so the close button's follow-the-mouse drift still works.
  - **Sign in:** it lifts and underlines on hover, and now shows on phones. On the narrowest phones (≤340 px) the bar shows only the scissors logo, without the words.
  - **Contrast:** at least 4.69:1 overall, and at least 11.4:1 for the bar text at 1280/1440/1920/768/393/320 widths.
  - **Fixed along the way:** the invisible "Now picture your Saturday." line was covering the first-screen "Book a demo" on desktop, so clicks missed the button. It now ignores the mouse.
  - **New audit checks:** every button and link must be clickable, and the bar content must fit the pill.
- **Demo logo, "line snip":** line-drawn scissors cutting a gold lock of hair. It appears in the top bar, the loader mirror and the tab icon, with an iPhone home-screen icon too. Files and colours are in `brand/` (see `brand/README.md`); `tools/export-logo.cjs` re-exports the PNGs.

**Built-in browser:** every scene on desktop 1440 and phone 390/360. The hero headline passes behind the stylist, the peak refuses and moves the booking, and the payment bubble stays readable.

**Keyboard:** 7 focus stops in reading order, each visible with a 2 px ring. The branch picker works with arrow keys and updates the email subject ("demo for 6 branches").

**No app files changed:** `git status` shows only the new `scrollcraft/` folder. Outside it, only the git-ignored root `.env` (`GEMINI_API_KEY` line) and `.claude/launch.json` changed.

## Not verified / still open
- **Real phones:** Mohamed checked it on his iQOO 13 (Android) over Wi-Fi after the fixes above and confirmed it looks good. No iPhone was tested. The Wi-Fi server (`salon-welcome-lan`, port 4501) was stopped afterwards.
- **Safari and Firefox:** only Edge and Chromium were tested.
- **The demo email address** is still the placeholder `demo@example.com` (`DEMO_EMAIL` in `page.js`), including on the live site.
- **The salon app site:** the page is not on `salon-sage-delta.vercel.app`. Moving it there would change the live app's build settings, so it needs Razeen's OK.
- **Committed** on 14 Dec. `originals/`, `lab/` and `node_modules/` stay out of git (see `.gitignore`).
