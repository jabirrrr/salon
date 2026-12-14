# Salon Desk welcome page · device audit

**Date:** 14 Dec 2026.
**Page:** http://localhost:4500 (laptop only, not deployed).
**How it was run:**
- `node tools/device-audit.cjs` loads the page in headless Edge (Chromium) at each device's screen size, pixel density and touch setting.
- At each device it checks every scene at its key scroll position.
- scroll-craft's own `shoot.mjs` checks contrast and dead scroll at 320, 375, 412, 768, 1024 and 1440 wide.

## Result: all 8 devices pass

| Device | Screen | Layout checks | Page weight | Errors |
|---|---|---|---|---|
| Small Android | 320 × 640 | ✅ pass | 1.8 MB | 0 |
| Android Standard | 360 × 800 | ✅ pass | 1.8 MB | 0 |
| iPhone SE | 375 × 667 | ✅ pass | 1.8 MB | 0 |
| iPhone 15 | 393 × 852 | ✅ pass | 1.8 MB | 0 |
| Android Large | 412 × 915 | ✅ pass | 1.8 MB | 0 |
| iPhone Pro Max | 440 × 956 | ✅ pass | 1.8 MB | 0 |
| iPad Mini | 768 × 1024 | ✅ pass | 1.9 MB | 0 |
| iPad Pro | 1024 × 1366 | ✅ pass | 1.9 MB | 0 |

**On every device:**
- Every button and link is at least 44 px.
- No text is smaller than 12 px.
- No photo is too small for the screen.
- No broken links, failed requests or script errors.
- Every line of text clears 4.5:1 contrast at its worst frame.
- No dead scroll.
- **Accessibility basics pass:**
  - page language is set;
  - one h1, and no skipped heading levels;
  - every image has a description;
  - every link and button has a name;
  - the slider has a label;
  - there is a main landmark.

**Re-run after the loading screen was added (14 Dec):** all 8 devices still pass.
- On every device the mirror fits on screen, sits in the middle and the loader covers the screen.
- The loader goes away by itself, and the page then passes every check below.
- scroll-craft's contrast and dead-scroll check passes with `?noloader`.

## What each check looks at

| Scene | Checked |
|---|---|
| Loading screen | The mirror fits on screen and is centred; the loader covers the screen and removes itself within 8 s |
| Top bar | Nothing spills out of the glass pill or overlaps, and Sign in shows on every device |
| Every control | The centre of each button, link and slider is actually clickable (nothing invisible on top) |
| 3D scissors | The 3D never covers the close heading, slider or button (also checked at 1920, 1366, 1280 and 1024 wide) |
| Whole page | No sideways scrolling; every pinned scene exactly fills the screen |
| First screen | Headline, description and Book a demo fully on screen and not overlapping; top-bar logo and button don't collide |
| Saturday | Text on screen; no paper scrap off the edge or over the text |
| Calendar | Heading and calendar fit; no card cuts its text; the double booking ends "Moved to … 4:45 PM" |
| WhatsApp | Last message inside the chat window and fully shown; sample note on screen |
| Roles | The last card (Stylist) fully arrives, with nothing cut on either side |
| Payment | The "Pay ₹600" bubble stays inside its photo; heading fits |
| Night close (end of page) | Heading, slider and button fully shown and on screen; no overlap with the footer |

## Problems the audit found, all fixed

1. **Roles rail, on all six phones:** the rail slid too far, so the Stylist card ended half off the left edge with its caption cut. An extra 8% of travel was tiny on desktop but about a quarter-screen on phones. The extra travel was removed.
2. **Saturday scraps, on the 320 phone and both iPads:** two scraps ran off the right edge, and on the iPad Mini two covered the text.
   - Scraps are narrower on small phones and pulled in from the edge on wide screens.
   - On upright tablets the layout matches phones: scraps across the top, text at the bottom.
3. **Finger-sized targets:** both "Sign in" links (33×18 and 43×24), the top-bar "Book a demo" (40 tall), the logo link (28 tall) and the branch slider (32 tall) were under 44 px. All are now 44 px or more and look the same.
4. **Small print:** the footer (11.2 px), card details, calendar caption and bill bubble (11.8 px) are now 12 px.
5. **Contrast on the iPhone SE:** the night-close heading measured 4.25:1. On short phones the text sits higher, over the lit mirrors. The shade behind it is darker on phones and now clears 4.5:1.

## Not covered
- **Real Safari:** the iPhone and iPad sizes were tested in Chromium, not Apple's own browser engine. A real iPhone or iPad is still worth a look.
- **Real devices:** only Mohamed's iQOO 13 (Android) was checked in person, and it passed.
- **Sideways (landscape) phones and tablets** were not in the preset list.
- **Speed:** no load-time measurement on a slow mobile network. The page weighs about 1.8 MB on phones, mostly photos; it is fine on Wi-Fi and 4G/5G.

## Evidence
- **Screenshots:** `lab/audit/<device>/1-hero.png` … `7-close.png`, plus one strip per device (`lab/audit/sheet-<device>.jpg`).
- **Overview:** `lab/audit/all-devices-first-screen.jpg` and `all-devices-calendar.jpg`.
- **Raw results:** `lab/audit/results.json`.
- **Contrast and dead-scroll sheets:** `lab/audit/shoot-320`, `shoot-375`, `shoot-768`, `shoot-1024`, `lab/mobile` and `lab/shots`.

**To re-run:** start the `salon-welcome` server, then run `node tools/device-audit.cjs` in this folder.
