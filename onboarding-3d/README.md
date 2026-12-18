# onboarding-3d — Salon Desk onboarding in a 3D salon

A standalone prototype. Nothing here touches `salon-app/`. The plan is in
`C:\Users\moham\.claude\plans\pasted-content-id-567f-phase-2-zany-lake.md`, and it has three gates:
**A, the look** (approved: Walnut & cognac, with textures) → **B, the flow** (built, below) → C, devices and polish.
Each gate waits for Mohamed's OK.

## Open it

```
npm install
npm run dev            # → http://localhost:5200            the onboarding
                       # → http://localhost:5200/?lookdev   the look-dev room (Gate A)
```

## The onboarding (Gate B)

The five scenes of the storyboard, with the real forms (copied unchanged from `cinematic-onboarding/`, 26 rule checks):

| Scene | Camera | What happens |
|---|---|---|
| Welcome | outside the doors → under the arch | **you scroll** (wheel, trackpad, touch, Space, Page Down, arrows) and the camera walks in; the title fades at 10–30 %, the button appears at 85 %; Skip jumps to the end |
| Front desk | M1 3.2 s | form docked right; Continue lights the ring pendant and the desk glow (1.3 s) |
| Team | M2 3.6 s | form docked left; Continue lights the mirror halos one by one (1.8 s) |
| Menu | M3 4.0 s (looks down the room, then turns onto the wall) | form docked right; Continue lights the niches (1.6 s) |
| Ready | M4 4.0 s, crane up and back | the whole salon opens: coves, sun, every zone (1.7 s); then the bridge to the dashboard |

- **Back** really moves the camera back (1.6 s) and keeps the lights that are on.
- **Reduced motion:** no scroll track, no moves; each change is a cut under a 0.3 s ivory fade.
- **Rendering on demand:** 0 frames at rest; it draws only during scrolls, moves, light ramps and the slight pointer drift.
- **3D or still pictures** (`src/stage/env.js`): still pictures when there's no WebGL, data saver, a 2g/3g connection,
  a low-power device, or the 3D failed (lost graphics context or a crash). The pictures are rendered from the same salon
  (`npm run render-stills` → `public/stills/`, 20 WebP, 529 KB) and play with the light wipes and push-and-settle
  moves from the film prototype. Nothing of the 3D is downloaded in that mode.
- **Phones:** the salon is a band on top (55 % on the welcome and the finale, 40 % on the forms) with the form as a sheet
  below; while typing, the band shrinks to a strip.

Address switches: `?fresh` (forget the saved draft) · `?sample` (fill every form) · `?scene=0…4` ·
`?mode=3d|stills` · `?motion=reduce`. The prototype button (bottom left) does the same, live.
**The Claude app's browser pane reports a 3G connection, so it picks still pictures: use `?mode=3d` there.**
Its WebGL is also throttled (as low as 4–6 fps, even for the look-dev page), so judge the motion in Chrome or Edge.

### Checks

| Command | What it checks |
|---|---|
| `npm run check` | the 26 form rules |
| `npm run flow-check` (dev server running) | the whole flow in headless Edge on the laptop GPU, with real scrolls and clicks: 20 checks, timings, frames, screenshots in `lab/flow/` |

Last run (2026-12-15, laptop RTX 4060): **18/18 passed**.

| Step | Plan | Measured |
|---|---|---|
| M1 | 3.2 s | 3.216 s (about 120 fps) |
| Desk lights | 1.3 s | 1.305 s |
| M2 | 3.6 s | 3.611 s |
| Back | 1.6 s | 1.611 s |
| Halos | 1.8 s | 1.808 s |
| M3 | 4.0 s | 4.013 s |
| M4 | 4.0 s | 4.006 s |
| Finale | 1.7 s | 1.705 s |
| Reduced-motion cut | about 0.3 s | 0.315 s |

Also checked: 0 frames at rest, the empty form's errors, no 3D download in picture mode, the phone band (325 px) and
typing strip (97 px), and no page errors.

Bundles (gzipped):
- the forms load first: 72 KB;
- the 3D salon is fetched after: 286 KB, plus `salon.glb` at 855 KB;
- while it loads, the matching still stands in.

## Realism pass (Checkpoint 1: real materials and light)

Mohamed asked for the salon to "feel like a real salon". What changed:

- **Photo-scanned materials** (CC0, from ambientCG and Poly Haven; no attribution needed):

  | Surface | Scan |
  |---|---|
  | Desk, ledges, tables, product wall, floor slabs | Travertine009 |
  | Walls and ceiling | PaintedPlaster017 |
  | All the wood | `black_walnut_veneer_02` |
  | Chairs | `brown_leather` |
  | Lounge chairs and stools | `curly_teddy_natural` (bouclé) |
  | Brushed brass | Metal012 |

  - `bash tools/fetch-materials.sh` downloads them into `materials-src/` (gitignored, 22 MB).
  - `node tools/process-materials.cjs` makes `public/materials/`: colour detail, normal map and ORM per scan, as
    WebP. That's 1.57 MB for desktop and 412 KB for phones.
  - The shader (`src/world/finishes.js`) projects them from three sides with triplanar normal mapping, so the model
    needs no texture coordinates.
- **Colours fixed:** the model's colours were sRGB values read as linear, which made everything pale and flat.
- **Real light** (`src/world/SalonScene.jsx`):
  - the sun casts soft shadows through the arched window, so the mullions show on the floor (drawn once, not per
    frame);
  - a daylight panel fills the window (`WindowLight.jsx`, desktop only, its own download);
  - the backwash pendants are spotlights;
  - the fill light is lower, so the sunlight reads.
- **The camera** (`src/world/Post.jsx` → `PostChain.jsx`, desktop only, its own download):
  - soft occlusion (N8AO);
  - glow on the lit fittings (bloom above white);
  - Neutral tone mapping (AgX greyed the colours, ACES pushed them orange; compare with `?lookdev&tm=agx` or
    `?lookdev&tm=aces`);
  - vignette, faint grain, SMAA.
- **Reflections** (`src/world/reflections.js`): mirrors, brass and ceramics reflect the salon itself. A 360° picture is
  taken from the station row at load, and again after each light change.
- **Softer edges:** Sculta `bevel()` on the desk top, ledges, product wall, cabinets, trolley, bed base and plinths.

**Measured (2026-12-15, laptop RTX 4060):**
- `npm run flow-check`: **20/20**, about 111–119 fps during moves, 0 frames at rest. The 2 new checks: the post chain is
  on for desktop and off for phones.
- Draw calls and triangles:
  - an ordinary frame: up to 97 draw calls and 49k triangles;
  - the frame that retakes the room reflections (once per light change): up to 200 draw calls and 296k triangles.
- Downloads (gzipped):
  - forms: 72 KB;
  - 3D salon: 288 KB (phones stop here, plus 412 KB of materials);
  - desktop extras after the salon shows: post chain 161 KB and window light 101 KB, plus 1.57 MB of materials;
  - `salon.glb`: 900 KB.
- Picture fallback: re-rendered from the new look, 20 WebP, 903 KB in all.

Before/after: `lab/realism/before-after.html` (the before pictures are in `lab/lookdev-before/`).
Props: Checkpoint 2, below.

## Props (Checkpoint 2: the salon comes to life)

- **CC0 models** (Poly Haven):

  | Prop | Where |
  |---|---|
  | Fern (`fern_02`) | in a tall travertine planter inside the arch |
  | Calathea | in a ceramic bowl by the first station |
  | Anthurium | in a travertine planter by the basins |
  | Small potted plant | on the desk |
  | Brass vase | in the vestibule |
  | Ceramic vase | on the lounge table |
  | Two hanging picture frames | with our own art drawn in code: arches, a low sun, a botanical line |
  | Throw cushions | made plain cognac and sand instead of their zigzag print |

  - `bash tools/fetch-props.sh` downloads them (13 MB, into gitignored `props-src/`).
  - `node tools/process-props.mjs` keeps the chosen plant from each specimen set, sits each prop on its base, sizes
    textures per prop as WebP, compresses geometry with meshopt and writes `public/models/props.glb` (1.46 MB) and
    `props-512.glb` (846 KB, phones).
- **Built in code:**
  - in `models/salon.mjs`: the three planters with soil, a matte-black hair dryer, a round brush and a comb on the
    trolley, and rolled towels (terry from the bouclé scan) on the bed;
  - in `src/world/Props.jsx`: Salon Desk bottles, in three styles with wrapped labels, on every station ledge and the
    manicure table.
- **Measured** (flow check 20/20, about 98–119 fps during moves):
  - up to 124 draw calls and 127k triangles per frame;
  - downloads: desktop about 4.0 MB of models, props and materials; phones 2.24 MB.

Before/after: `lab/realism/props-before-after.html` (the Checkpoint 1 pictures are in `lab/lookdev-cp1/`).

## Realism pass 2 (Checkpoint A: detail, window, toggle)

- **Hours toggle fixed:** `.switch` was an inline span, so its track collapsed and only the knob showed. It is now
  `inline-block`, which fixes every switch in the forms.
- **Window:**
  - lower light: panel 4 → 2.4, the window Lightformer 4 → 2.5, sky glow about halved, sun 9 → 7.5;
  - a real view: `tools/fetch-window.sh` makes `public/textures/window-view.webp` (37 KB, a soft-focus garden from
    Poly Haven's CC0 "garden_nook").
- **Detail:**
  - 2K travertine and walnut on desktop. Walnut's relief stays at 1K. Desktop materials come to 2.96 MB; phones are
    unchanged at 412 KB.
  - Every scan is read at three scales: its own, a finer turned one for crisp grain and no visible repeats, and a large
    one for tone drift.
  - The floor is laid as 1.2 × 0.6 m slabs, each its own cut and tone, with 7 mm grooved joints, anti-aliased.
  - Added in `models/salon.mjs`: walnut skirting, a travertine window sill, and 8 recessed downlights (zone
    "open"). `salon.glb` is now 1,047 KB.
- **Measured:**
  - an ordinary frame: 110 draw calls and 91k triangles;
  - the reflection-retake frame (once per light change): up to 259 draw calls and 503k triangles;
  - flow-check 20/20, 92 fps during moves.
- **Comparison:** `lab/realism/checkpoint-a.html`.

## People (Checkpoint P1: the character sheet)

Mohamed asked for people built with Sculta, in a Roblox-like blocky style. This replaces the Mixamo plan, so nothing
needs downloading. The style is our own blocky toy figure: no game characters, faces or branding.

- **The cast:** 13 people, listed in `src/world/peopleKit.js` with the shared body kit and colours.
  - **Staff, in one uniform** (espresso tunic, black trousers, cognac split-leg apron, brass badge): the receptionist,
    two stylists and the nail technician.
  - **Leaders, in their own outfits:**
    - the manager: camel trouser suit, cream blouse, gold pendant, tablet;
    - the owner: charcoal double-breasted suit, cognac pocket square, glasses.
  - **Seven clients,** all dressed differently.
  - Five skin tones, three heights and two builds, 13 hair pieces and original faces. Hair never moves.
- **Built in Sculta:** `models/people.mjs` writes the script (one part per piece, `<person>__<bone>__<piece>`).
  - `npm run models` builds about 400 watertight pieces in about 2 s, plus the studio lineup `lab/people/lineup.png`.
  - `tools/process-people.mjs` merges each person into one mesh carrying colour, roughness/metalness (`_PBR`) and
    bone (`_BONE`) per vertex, then meshopt-compresses it.
  - `public/models/people.glb` is **479 KB** for 13 people (51k triangles, about 4k each). That is over the 300 KB aim:
    the file is shape data now, since merging removed about 400 KB of per-mesh overhead.
- **In the page:** `src/world/People.jsx` makes each person a `SkinnedMesh` on 15 bones, so each person is one draw call.
  - `src/world/peopleMotion.js` poses them procedurally: standing, walking, seated (chair, stool, lounge, backwash),
    typing, consulting, filing, holding a cup upright.
  - Soft blob shadows; the sun's shadow map stays frozen.
- **Look-dev:**
  - `?lookdev&people=salon|staff|clients` (off by default), `&pt=3` freezes the motion;
  - `node tools/render-people.cjs` writes `lab/people/character-sheet.html`;
  - measured: up to 131 draw calls and 149k triangles with everyone in view.
- **One gotcha:** the file is quantised (KHR_mesh_quantization), and the loader undoes that with the node's transform.
  People.jsx converts positions back to float metres before skinning; without that the bodies sink into the floor.
## People at work (Checkpoint P2)

- **In the real onboarding:** `World.jsx` lazy-loads `People.jsx` after the first frame. People fade in over 0.8 s,
  and the flow never waits for them. The chunk is 6 KB gzipped, plus `people.glb`.
- **The people clock:** the canvas still draws on demand. With people moving, a ticker asks for 30 frames a second
  (24 on phones). It stops:
  - when the tab is hidden;
  - with reduced motion (people hold a natural pose);
  - on phones while a field has focus.

  Camera moves run at full rate.
- **Walkers:** `src/world/routes.js` draws closed Catmull-Rom loops walked at an even pace with smooth starts and stops.
  They pause to talk, browse or look around, and the walk blends into standing.
  - the manager paces out and back from the desk;
  - one client walks the left aisle and the product wall;
  - one walks the back of the room.
- **Route check:** `node tools/check-paths.mjs` checks each walker:
  - at least 1.5 m from every resting camera, and never within 3 m straight in front of a lens (this caught walkers
    crossing the product-wall view);
  - 0.8 m from the camera moves;
  - clear of the furniture and seated people;
  - never closer than 0.7 m to another walker over ten minutes.
- **Reflections:** the room picture leaves the walkers and the people's shadows out, so mirrors don't freeze anyone
  mid-stride (`userData.noReflect`).
- **Look-dev:**
  - shows people by default (`&people=off` hides them); `&pt=` freezes them;
  - `node tools/record-walkers.cjs` renders the 10 s clips frame by frame (`lab/people/walkers*.mp4`);
  - the still pictures are re-rendered with people;
  - the comparison page is `lab/people/checkpoint-p2.html`.
- **Measured** (ordinary frame, all lights on, 1440 × 900, this laptop):

  | View | Draw calls | Triangles | Frame rate |
  |---|---|---|---|
  | C1 | 131 | 149k | 139 fps |
  | C3 | 115 | 118k | — |
  | C5 | 114 | 130k | — |

  - People cost about two draw calls each, because the ambient-occlusion pass draws them too. C1 with everyone in view
    is over the 125 aim but under the 150 cap.
  - flow-check is 24/24: the people present, ≤ 31 fps at rest, 0 with reduced motion, 24 fps on phones and 0 while
    typing.

## The 3D landing page (LP1)

Mohamed: "i want this one as landing page i mistaken it was onboarding page". The 3D salon now also sells Salon Desk,
as a **new, separate page**: the live welcome page (salon-desk-welcome.vercel.app) stays. **The onboarding here is
unchanged** ("decide later"), and flow-check stays at 32/32.

- **Where:** `landing.html` and `src/landing/`, reusing the 3D salon (`src/world/`).
  - Dev: http://localhost:5200/landing.html.
  - `npm run build:landing` builds `dist-landing/` (its page renamed to `index.html`).
  - Shared files changed only by opt-in props: `SalonScene` gets `nicheProducts` and `propPlaces`; `Props` gets
    `place`.
- **The story** (`src/landing/story.js`): seven acts over an 800vh scroll, all driven by the scroll and reversible:
  1. the hero, outside the doors;
  2. the walk in;
  3. the desk: the laptop opens, the day view fills, and a 4:00 PM booking with Arjun is refused and lands at 4:45 PM;
  4. the team, on an iPad;
  5. WhatsApp booking and Pay;
  6. the menu: each row puts a product in the next niche, up to 36;
  7. the open salon with **Book a demo**.

  The captions are real page text from the product facts only, and every screen is fictional sample data, labelled.
- **How it works:**
  - `LandingRig.jsx`: camera keys eased by the scroll, drawing on demand, 0 fps when still;
  - `Devices.jsx`: the laptop and iPad from `devices.glb`. The lid follows the scroll; the iPad rides on the camera;
    the screens are real markup in drei `<Html transform>`;
  - `src/world/NicheProducts.jsx`: instanced bottles and jars popping in;
  - `screens/`: `DayView` and `TabletScreen` (team, WhatsApp, menu).
    Every card is shown whole: a booking card is never shorter than one line of text (`tall()` in `bookings.js`), chat
    messages leave the top whole, and the menu shows its 12 services in two columns. landing-check looks for cut-off cards;
  - the iPad's corners: body, black border and screen share one centre (`TABLET` in `src/world/deviceKit.js`; change it
    there, then rebuild `devices.glb` with the step in `tools/build-models.sh`). The border is drawn with the page, so
    the mirrors' glow cannot tint it.
  - the floor and mirrors reflect the arched window itself. The daylight panel in the window is a plain rectangle and its
    shine was mirrored as one, so the landing page turns that shine off and keeps its soft light (`windowShine={false}`,
    `src/world/WindowLight.jsx`); the onboarding still has it. The loading picture is the page's own
    (`public/stills/landing*.webp`): retake it with `node tools/render-landing-still.cjs` when the entrance changes.
- **Light: warm evening** (Mohamed's pick of four, sheets in `lab/landing/moods/`): the entrance stays in daylight;
  stepping inside, the daylight dims to about half and turns warmer while the lamps come up stronger, so the coves,
  mirror halos and niches carry the picture (`MOODS` in `src/landing/LandingWorld.jsx`, SalonScene's opt-in `mood`
  prop, Post's opt-in `bloom`; the onboarding keeps `MOOD_DAY`). The arched shelf alcove's and the niches' backs only faintly glow;
  a small warm bulb hangs at its crown and lights the shelves; the 12 product-wall niches likewise, each with its own
  bulb and soft light pools on its back, floor and sides (`src/landing/ShelfLights.jsx`). In development,
  `landing.html?mood=day|soft|night` shows the other candidates.
- **Type:** headlines in **Fraunces** (Mohamed's pick of six, full-page mocks in `lab/landing/fonts/`), self-hosted as
  `@fontsource-variable/fraunces` with optical sizing; the onboarding keeps Cormorant Garamond. In development,
  `landing.html?font=cormorant|instrument|playfair|outfit|jakarta` previews the other candidates (Google Fonts, dev
  only, never in the build).
- **Parallax (gentle):** the camera slides up to 8 cm each way after the mouse while looking at the same point, so near
  things move more than far ones (`LandingRig.jsx`); captions, the closing words and the cards drift a few pixels the
  other way. Buttons, the branch slider and the top bar stay still. Captions rise slowly through their act, title first.
  Phones get the scroll part only; reduced motion gets none. `landing.html?fx=off` (development) compares without.
- **Bookings fly in** (`BookingSlips.jsx`, data in `bookings.js`): 13 glass slips, one per booking on the laptop's day
  view (three are WhatsApp chat bubbles), hang in the salon from p 0.162, follow the camera to the desk and land in
  their own slots exactly as each booking appears (p 0.33–0.375). They are page elements placed from 3D points every
  frame. Phones show 7, without live blur. All are Anna Nagar bookings: the laptop shows one branch's day. Clip and
  frames in `lab/landing/fx/`.
- **The logo loader** (`opening.js`; its markup and styles are in `landing.html`, so it is there before any code): the
  chair draws itself on the page's cream, and "Salon Desk" under it is the progress bar (Mohamed's pick of four moving
  mocks: line, chair that fills, ring, name): pale at first, it fills dark from left to right with the salon's real
  progress (`setLoad` in `LandingWorld.jsx`: code, files, surfaces, first picture). Once the live salon is drawn, the
  chair and the name glide into the top bar while the cream clears. The still picture never shows. A reload starts with
  the logo in place. No scrolling until it opens; with reduced motion it only fades. After 10 s (14 s if all the files
  are in) the page opens on its still picture and the 3D joins later; with no 3D it opens on the picture at once. The
  fill and the glide move by transform and opacity only, so they stay smooth while the salon is being built. Clip:
  `lab/landing/loader/name-loader.mp4`.
- **3D or picture** is decided once, when the page opens (`useEnv({ once: true })`, `src/stage/env.js`). The browser's
  "3g" is a guess from response times and can appear on a fast line or mid-visit; it counts only with a measured speed
  under 0.7 Mbps. The onboarding still asks on every render and takes any "3g" at its word.
- **3D card icons:** a calendar, name badges, a plain chat bubble and a price tag in cream ceramic and brass
  (`models/icons.mjs` → Sculta → `tools/render-icons.cjs` → `public/icons3d/*.webp`, 48 frames each, 348 KB for all
  four, fetched after the salon is up). They sway 32° each way, only while the close is on screen.
- **Loading:** `Prepare` in `LandingWorld.jsx` links every shader in the background before the first frame. Before it,
  the page froze for over 5 s while the driver linked them one by one. It waits for the window's daylight panel, a
  download of its own: arriving later, it made every surface link again (a 6 s freeze at about 10 Mbps). Built page, this
  laptop: live 3D after 5.1–5.8 s on a first visit in a fresh browser, 1.3–1.4 s on a reload, 10.4 s at about 10 Mbps.
- **Top bar:** one floating pane of clear frosted glass (the blurred salon behind it, a fine white rim); only
  Book a demo has colour. It shows at the start and through the walk in, hides as the camera heads for the laptop
  (p 0.2–0.235), and comes back with the close (p 0.93–0.965).
- **The close:** the whole salon blurs behind "Your salon, open." (`.lp-veil`, p 0.915–0.96). One centred screen
  between the bar and the footer holds the words, four clear-glass recap cards (Bookings, Team, WhatsApp, Menu;
  `RECAP` in `story.js`), the branch picker ("How many branches do you run?", 1–30, as on the welcome page) and
  Book a demo. Its email carries the count; the top bar's does too once the slider has moved. A footer gives
  "Salon Desk · built by Webverse Arena", "The salon and its data are fictional samples." and Sign in. It fades in
  in steps and fits 1920 × 1080 down to 1280 × 650 and phones (short screens drop the card lines). Pictures in
  `lab/landing/glass/` and `lab/landing/close/`. Browsers without frosted glass, and visitors who ask for
  less transparency, get a solid ivory bar, caption cards and a cream veil instead.
- **Book a demo** opens an email: `mailto:demo@example.com`, the same placeholder as the current page, until
  Mohamed gives the real address.
- **Checked:** `node tools/landing-check.cjs` gives 9/9:
  - the lid open at the desk and closed at the end;
  - the iPad only for the team, WhatsApp and the menu;
  - the shelves 0 → 36 and back to 0;
  - 0 fps when still, scrubbing at 97 fps;
  - the mailto;
  - every caption in the page;
  - no errors.

  Screenshots: `lab/landing/` and `checkpoint-lp1.html`. The landing's 3D chunk is 200 KB gzipped.
- **LP2, next:** phones, reduced motion with still pictures, the no-WebGL fallback, meta and an Open Graph image,
  then Wi-Fi tests. Publishing to a new Vercel project happens only on Mohamed's say-so.

## The reference pass (Checkpoint L1: the look)

Mohamed sent a brief, "Cinematic 3D luxury salon environment", and a reference photo: a long salon with a row of
arched backlit mirrors. His answers:
- upgrade this prototype (`salon-app/` stays untouched);
- remove the people;
- the reveals follow the steps;
- keep the window;
- the salon's own name on the reception sign;
- the photo's composition in a warm Mediterranean palette (no black chairs, olive walls or dark interiors).

**What changed:**
- **The palette:** a new default scheme, `mediterranean`.
  - Walls #F3EFE6, ceiling #FAF8F3, a sandstone desk, caramel leather #A96F4F, champagne #C5A46D.
  - A light warm-white floor; walnut kept sparing.
  - The ceiling has its own material now.
- **The stations, after the photo** (`models/salon.mjs`):
  - six tall arched mirrors with warm LED halos;
  - one floating stone counter, open underneath, with cream drawer units and the labelled bottles;
  - brass globe sconces between the mirrors;
  - new caramel barber chairs: a rounded high back, arms, a brass pedestal, a round base plate and a footrest;
  - the trolley at the end of the row, and a tall plant there.
- **The room:**
  - a champagne track-light rail with a spot head over each chair (three real spotlights light the chairs in pairs);
  - a lit arched shelf alcove above the basins;
  - the window and garden stay.
- **The glossy floor:** low roughness, with reflections box-projected onto the room (`boxProjectEnv` in
  `finishes.js`, with the capture point from `reflections.js`), so the halos and window land in the right place. It
  costs nothing per frame.
- **The salon's name** (`src/world/NameSign.jsx`): drei `<Text>` in Cormorant Garamond (`public/fonts`). It follows
  the name typed in step 1, glows with the desk lights, and look-dev has `&name=`. It loads as its own 44 KB chunk after the salon, so the 3D chunk stays at 292 KB gzipped.
- **People:** removed from the onboarding, look-dev and the model build, and `people.glb` is deleted. The source
  (`models/people.mjs`, `src/world/People.jsx`, `peopleKit.js`, `peopleMotion.js`, `routes.js`, the tools) stays,
  off. At rest the canvas draws 0 frames again.
- **The Sculta source is kept:** `models/salon.sculta` (generated by `models/salon.mjs`; 114 parts, all WT=ok and NM=0).
  `salon.glb` is 1,310 KB.
- **Measured** (ordinary frame, all lights, 1440 × 900, laptop GPU, headless):

  | View | Draw calls | Triangles | Frame rate |
  |---|---|---|---|
  | C1 | 141 | 177k | 84 fps |
  | C2 | 116 | 139k | 110 fps |
  | C3 | 115 | 122k | 114 fps |
  | C4 | 101 | 117k | 118 fps |
  | C5 | 114 | 140k | 114 fps |

  - M1 runs at 116 fps; flow-check 32/32.
- **Not used, on purpose:** GSAP and framer-motion (`CameraRig` already does eased, scroll-aware moves), and six GLBs
  or Draco (one meshopt file). The structure stays in `src/world/`.
- **Comparison:** `lab/reference/checkpoint-l1.html` (the reference beside ours, before and after, close-ups).
- **Next (L2, after Mohamed's OK):**
  - the 2.5 s entrance on load;
  - the camera reveals re-framed for each step;
  - a slow orbit at Ready.

## Gate C (devices)

- **The read-out:** `?hud` shows it in any build (`src/stage/DeviceHud.jsx`, `hud.js`, and `FrameMeter` in
  `World.jsx`). It gives the tier (computer or phone, 3D or still pictures, reduced motion), the graphics chip, the
  canvas size, and the frame rate of every camera move and of every scene once it has settled at rest.
- **Measured on this laptop** (headless Edge, RTX 4060, production build): every move 144 fps; at rest 29 fps on a
  computer and 24 fps on a phone-sized screen.
- **On the Wi-Fi:** the `onboarding-3d-lan` server serves the production build at port 5201 (`npm run build`, then
  `vite preview --host`). Mohamed's steps are in `DEVICE-TEST.md`. Results are recorded only from his screenshots.
- **Mohamed's phone (iQOO 13, Chrome, his screenshot, 2026-12-15):** phone tier, 3D, Adreno, canvas 490×375 (×1.25).
  - Every move ran at 58–60 fps ("smooth"); at rest, 20 fps.
  - His feedback: the bottom of the screen is blank during moves, so phones get a journey card (below).
- **Mohamed's laptop (his screenshot, Chrome, 2026-12-15):** RTX 4060 Laptop GPU, 1912 × 994, computer tier, 3D.
  - Every camera move ran at 143–144 fps ("smooth").
  - The at-rest readings (12–44 fps) are the pointer drift following his mouse, which is by design.
  - **Gate C's frame-rate checks pass on both his devices.**
- **Journey card (phones):** on a phone the 3D is only the top band, so during camera moves the rest of the screen was
  blank (Mohamed's screenshot). `src/ui/JourneyCard.jsx` fills it during every move, Back moves and the finale's
  opening:
  - the step ahead and where you're walking;
  - a bar that fills with the move (the camera's duration and easing);
  - the three steps: ✓ with what was set up, ● next, ○ still to come;
  - a tip.

  It doesn't show on computers or with reduced motion. The copy is in `scenes.js` (`journey`); the summaries are shared
  with the finale (`src/onboarding/summary.js`). flow-check has 7 checks for it (31/31); screenshots
  `lab/flow/13…17-phone-journey-*.jpg`.
- **Found while preparing:**
  - people stood behind the big titles. A stronger ivory glow was tried first; Mohamed found it a "white splash", so
    the titles now sit on **soft focus**: `.scrim-hero` and `.scrim-center` blur what is behind the words
    (`backdrop-filter`, softened contrast, a faint warm tint), feathered by a radial mask with no edge. The title has a
    close ivory halo. Browsers without `backdrop-filter` get a light ivory glow. Scrolling in under it still runs at
    142–143 fps here;
  - the two clients' routes moved off the middle of the Ready view. `tools/check-paths.mjs` now also fails a walker that
    stops behind the Ready title, or passes behind it more than 15 % of the time.

## The look-dev room (Gate A)

The look-dev page shows these controls:
- the six storyboard views (the camera glides between them);
- the four light zones, which warm up the way they will when each setup step is finished;
- the sun;
- a live counter for frame rate, draw calls and triangles.

Drag to look around. The address switches make a view repeatable, for example
`?view=c2&lights=desk,stations&sun=0.5&ui=0`.

- `view` is `c0`…`c5`.
- `lights` is any of `desk`, `stations`, `products`, `open`.
- `ui=0` hides the panel.
- `quality=low` uses the phone shadow pass.

On a phone on the same Wi-Fi, run `npm run dev -- --host` and open the "Network" address it prints.

## Textures and colour schemes (added after the look was approved)

- **Textures** (`src/world/textures.js`, `src/world/finishes.js`):
  - Every main material has a seamless texture made in code: limewash plaster, travertine (soft banding and pores),
    oak and walnut grain, leather grain, bouclé loops, brushed metal, stone paving, speckled ceramic.
  - Each texture brings a light/dark pattern, a soft relief and a little variation in shine.
  - The model has no texture coordinates, so each texture is projected from three sides by a small shader patch
    (triplanar mapping).
  - All of them take about 0.35 s to make at load, on the main thread. At Gate B this moves to a worker or to
    prebuilt files.
- **Colour schemes** (`src/world/schemes.js`): **Walnut & cognac — Mohamed's pick (2026-12-15), the default everywhere**
  (`DEFAULT_SCHEME`). Champagne (the original look), Sage & brass and Blush & clay stay on the look-dev page for comparison.
  - A scheme recolours materials by name. The product wall gets its own copy of the stone material at load (`niche`),
    so it can be painted on its own.
- **On the page:** the look-dev panel switches schemes and turns the textures on and off. In the address, use
  `?scheme=walnut` and `&tex=0`.
- **Stills:** `npm run stills` now also renders every scheme in four views and a before/after of the desk (35 stills).

## Rebuild

| What | Command | Output |
|---|---|---|
| The salon model (Sculta, from `models/salon.mjs`) | `npm run models` | `public/models/salon.glb` plus studio previews in `lab/` |
| Stills of every view, lights off and on, plus close-ups (the dev server must be running) | `npm run stills` | `lab/lookdev/*.jpg` and `lab/lookdev/contact-sheet.html` |

## Measured (2026-12-15)

| | Budget (plan §7) | Now |
|---|---|---|
| `salon.glb` | ≤ 1.5 MB | 855 KB, 47.7k triangles |
| Draw calls (any view) | ≤ 150 | ≤ 31 with textures (pieces sharing a material are merged at load) |
| Triangles drawn | ≤ 250k | ≤ 46.9k |
| Frame rate in the browser pane with textures (visible, laptop GPU) | 60 fps desktop | 143–144 fps |
| JS (look-dev page, one chunk) | 3D chunk ≈ 290 KB gzipped | 341 KB gzipped *including* React; it is split into a lazy 3D chunk at Gate B |
| Frame rate on a phone | ≥ 30 fps mid Android | **iQOO 13 (Adreno), 2026-12-15, from Mohamed's screenshot:** every camera move 58–60 fps (smooth); at rest 20 fps (the 24 fps people clock on a 60 Hz screen lands on every third frame) |

## Decisions made during look-dev (changes from the plan)

- **Left/right:** three.js's +X is your *left* when you face into the salon. The model is mirrored once at load, and
  every position in the plan goes through `toWorld()` (`src/world/cameras.js`), so the plan's numbers stay as written.
- **Cameras moved** so nothing is cropped:
  - C2 Front desk: now at (0.9, 1.6, 2.9), looking at (−1.8, 1.6, 5.9), 30 mm, which brings the ring pendant into
    the shot;
  - C3 Stations: now at (0.6, 1.55, 5.4), looking at (3.6, 1.25, 10.0);
  - C4 Product wall: now at (1.0, 1.45, 9.6), looking at (−3.4, 1.5, 12.2), 32 mm.
  - Narrow screens widen the lens (`fitFov`).
- **No chair headrests:** a ball on a stem read as a person's head, and there are no people in this salon.
- **Floor:** travertine slabs (1.2 × 0.6 m, laid offset), drawn in code; no image download.
- **Shadows:**
  - It is one soft, blurred top-down contact shadow for every device, made once at load.
  - drei's AccumulativeShadows came out flat with this scene, so it isn't used.
  - Contact shadows must sit at the world origin, because drei blurs them with a plane fixed there. The salon is
    therefore lowered 5 mm (see `FloorShadows`).
- **Light arc:**
  - With every zone off, the room starts a little dim and cool: morning, before opening.
  - Each finished step brings the room's fill and the zone's fittings up together.
  - The zone lamps sit high and away from walls and mirrors, so they leave no hotspots or bright dots.

## Known weak spots

- The bouclé lounge chairs are lumpy up close. They only appear at the edge of one storyboard view.
- The mirrors reflect the light studio as a plain grey-beige.
- With every light on, the room is very light and airy. If it should feel richer, the levers are the
  `warmth`/`environmentIntensity` lines in `src/world/SalonScene.jsx` and `ON_EMISSIVE` in `src/world/zones.js`.
